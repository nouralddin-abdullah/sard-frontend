// IndexNow for Sard: what changed in the sitemap since the last run, and the requests that tell the search engines.
// Pure helpers (no network, no files); submit.mjs runs them. Why and how: docs/seo/indexnow.md.

export const SITE = 'https://www.sardnovels.com';
export const HOST = 'www.sardnovels.com';
export const SITEMAP_URL = `${SITE}/sitemap.xml`;

// Public by design: the engines check that https://www.sardnovels.com/<key>.txt holds it (public/<key>.txt), which
// proves the submitter controls the site. Rotate by adding a new file and changing this (keep the old file a while).
export const KEY = '1f34d58021d047e0b78cca4c843db9c3';
export const KEY_LOCATION = `${SITE}/${KEY}.txt`;

// One endpoint is enough: an engine shares every submission with the others (Bing, Yandex, Naver, Seznam, Yep, ...).
// Google doesn't take part; it reads the sitemap.
export const ENDPOINT = 'https://api.indexnow.org/indexnow';
export const MAX_URLS_PER_POST = 10_000;
export const USER_AGENT = 'SardIndexNow/1.0 (+https://github.com/nouralddin-abdullah/sard-frontend)';

// The documented answers (https://www.indexnow.org/documentation); 200 and 202 mean received.
export const STATUS_MEANING = {
  200: 'received',
  202: 'received; the key is still being checked',
  400: 'invalid format',
  403: 'key not valid (key file not found, or it does not hold the key)',
  422: 'a URL is not on the host, or the key does not match the protocol',
  429: 'too many requests (potential spam)',
};
export const accepted = (status) => status === 200 || status === 202;

const XML_ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const unescapeXml = (text) => text.replace(/&(lt|gt|quot|apos|amp);/g, (_, name) => XML_ENTITIES[name]);
const tag = (block, name) => {
  const match = new RegExp(`<${name}>([^<]*)</${name}>`).exec(block);
  return match ? unescapeXml(match[1].trim()) : null;
};

/**
 * A sitemap's pages as Map<url, lastmod or null>, or { parts } for a sitemap index (the worker splits past 50,000
 * URLs). `<loc>` inside `<image:image>` is `<image:loc>`, so only the page's own address is read.
 */
export function parseSitemap(xml) {
  if (/<sitemapindex[\s>]/.test(xml)) {
    const parts = [...xml.matchAll(/<sitemap>([\s\S]*?)<\/sitemap>/g)].map((m) => tag(m[1], 'loc')).filter(Boolean);
    if (parts.length === 0) {
      throw new Error('sitemap index without parts');
    }
    return { parts };
  }
  if (!/<urlset[\s>]/.test(xml)) {
    throw new Error(`not a sitemap: ${JSON.stringify(xml.slice(0, 80))}`);
  }
  const urls = new Map();
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = tag(m[1], 'loc');
    if (loc) {
      urls.set(loc, tag(m[1], 'lastmod'));
    }
  }
  if (urls.size === 0) {
    throw new Error('sitemap without URLs');
  }
  return { urls };
}

/** Pages that are new or whose lastmod moved (added, changed), and pages that left the sitemap (removed). */
export function diffSitemaps(previous, current) {
  const added = [];
  const changed = [];
  const removed = [];
  for (const [url, lastmod] of current) {
    if (!previous.has(url)) {
      added.push(url);
    } else if (previous.get(url) !== lastmod) {
      changed.push(url);
    }
  }
  for (const url of previous.keys()) {
    if (!current.has(url)) {
      removed.push(url);
    }
  }
  return { added, changed, removed };
}

// What a normal hour can't do. New pages are never suspicious on their own (a writer can post a whole novel at once),
// but half the site at once means the saved copy was wrong. Many pages leaving or many dates moving together means a
// sitemap built from missing data or a change in how dates are written; IndexNow asks not to resend unchanged pages.
export const LIMITS = {
  removed: { min: 50, share: 0.05 },
  changed: { min: 200, share: 0.1 },
  added: { min: 500, share: 0.5 },
};

/** Why this change is too large to send without a person looking (null when it is an ordinary change). */
export function unusualChange({ added, changed, removed }, previousSize, currentSize) {
  const over = (count, { min, share }, size) => count > Math.max(min, Math.ceil(size * share));
  const reasons = [];
  if (over(removed.length, LIMITS.removed, previousSize)) {
    reasons.push(`${removed.length} of ${previousSize} pages left the sitemap`);
  }
  if (over(changed.length, LIMITS.changed, previousSize)) {
    reasons.push(`${changed.length} of ${previousSize} pages changed lastmod`);
  }
  if (over(added.length, LIMITS.added, currentSize)) {
    reasons.push(`${added.length} of ${currentSize} pages are new`);
  }
  return reasons.length ? reasons.join('; ') : null;
}

/** The JSON bodies to POST, at most MAX_URLS_PER_POST URLs each. */
export function submissionBodies(urls, size = MAX_URLS_PER_POST) {
  const bodies = [];
  for (let i = 0; i < urls.length; i += size) {
    bodies.push({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: urls.slice(i, i + size) });
  }
  return bodies;
}

/** The URLs to send: every page added, changed or removed (a removed page now answers 404 or 301, which the engines
 * want to hear about too), each once and all on this host. */
export function urlsToSend({ added, changed, removed }) {
  const urls = [...new Set([...added, ...changed, ...removed])];
  const foreign = urls.find((url) => !url.startsWith(`${SITE}/`));
  if (foreign) {
    throw new Error(`not on ${HOST}: ${foreign}`);
  }
  return urls;
}

/** The saved copy: { savedAt, urls: { url: lastmod } } <-> Map. */
export const toState = (urls, savedAt) => ({ savedAt, urls: Object.fromEntries(urls) });
export const fromState = (state) => {
  if (!state || typeof state.urls !== 'object' || state.urls === null) {
    throw new Error('saved sitemap is not in the expected shape');
  }
  return new Map(Object.entries(state.urls));
};
