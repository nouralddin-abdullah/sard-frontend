#!/usr/bin/env node
// SEO crawl check for www.sardnovels.com: fetches a list of URLs as Googlebot and as Chrome (GET only, one request at
// a time), follows redirects by hand, and records what a crawler sees on each page. With --compare it reports what
// regressed against an earlier run (a baseline). No dependencies: Node 22+. See README.md next to this file.
//
//   node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --out result.json
//   node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --compare scripts/seo-check/baseline-2026-12-13.json
//   node scripts/seo-check/check.mjs --current result.json --compare scripts/seo-check/baseline-2026-12-13.json

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

// Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY is set at startup, so behind a proxy run again with it.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const child = spawnSync(
    process.execPath,
    ['--disable-warning=UNDICI-EHPA', ...process.execArgv, ...process.argv.slice(1)],
    { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } },
  );
  process.exit(child.status ?? 2);
}

const USER_AGENTS = {
  googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};
const ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
const SITE_HOSTS = new Set(['www.sardnovels.com', 'sardnovels.com']);
const MAX_HOPS = 10;
const TIMEOUT_MS = 30000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK_DROP = 0.2; // internal links dropping by more than this share is a regression
const HEADERS_KEPT = ['content-type', 'x-rendered-by', 'x-robots-tag', 'link', 'cache-control', 'x-sard-partial', 'cf-cache-status'];

// ─── Command line ───

function parseArgs(argv) {
  const args = { base: 'https://www.sardnovels.com', delay: 300, ua: Object.keys(USER_AGENTS) };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) usage(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--out') args.out = value();
    else if (a === '--compare') args.compare = value();
    else if (a === '--current') args.current = value();
    else if (a === '--report') args.report = value();
    else if (a === '--base') args.base = value().replace(/\/+$/, '');
    else if (a === '--delay') args.delay = Number(value());
    else if (a === '--ua') args.ua = value().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '-h' || a === '--help') usage();
    else if (a.startsWith('--')) usage(`unknown option ${a}`);
    else rest.push(a);
  }
  args.urlFile = rest[0];
  if (!args.urlFile && !args.current) usage('give a URL list file, or --current with --compare');
  if (args.current && !args.compare) usage('--current needs --compare');
  if (!Number.isFinite(args.delay) || args.delay < 0) usage('--delay must be a number of milliseconds');
  for (const ua of args.ua) if (!USER_AGENTS[ua]) usage(`unknown --ua ${ua} (use ${Object.keys(USER_AGENTS).join(', ')})`);
  return args;
}

function usage(error) {
  if (error) console.error(`error: ${error}\n`);
  console.error(`Usage:
  node check.mjs <urls.txt> [--out result.json] [--compare baseline.json] [--report report.json]
                 [--base https://www.sardnovels.com] [--delay 300] [--ua googlebot,chrome]
  node check.mjs --current result.json --compare baseline.json [--report report.json]

The URL list has one URL or site path per line; "#" starts a comment (kept as the entry's note).
Exit code: 0 = done (and no regressions when comparing), 1 = regressions found, 2 = usage or I/O error.`);
  process.exit(2);
}

/** Entries of a URL list file: { url, note }. Paths are resolved against base. */
function readUrlList(file, base) {
  const entries = [];
  for (const [n, raw] of fs.readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const hash = line.search(/\s#/);
    const target = (hash >= 0 ? line.slice(0, hash) : line).trim().split(/\s+/)[0];
    const note = hash >= 0 ? line.slice(hash).replace(/^\s*#\s*/, '') : undefined;
    let url;
    try {
      url = new URL(target, `${base}/`).toString();
    } catch {
      console.error(`${file}:${n + 1}: not a URL or path: ${target}`);
      process.exit(2);
    }
    entries.push({ url, note });
  }
  return entries;
}

// ─── Fetching ───

let lastRequestAt = 0;
async function politePause(delay) {
  const wait = lastRequestAt + delay - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
}

/** GETs url as the given user agent, following redirects one hop at a time. */
async function fetchWithHops(startUrl, userAgent, delay) {
  const hops = [];
  let url = startUrl;
  const started = Date.now();
  for (let i = 0; i <= MAX_HOPS; i++) {
    await politePause(delay);
    let res;
    try {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': userAgent, Accept: ACCEPT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      return { hops, finalUrl: url, error: describeError(error), elapsedMs: Date.now() - started };
    }
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      const next = new URL(location, url).toString();
      hops.push({ url, status: res.status, location });
      if (next === url || hops.some((h) => h.url === next)) {
        return { hops, finalUrl: next, error: 'redirect loop', elapsedMs: Date.now() - started };
      }
      url = next;
      continue;
    }
    const body = Buffer.from(await res.arrayBuffer());
    return { hops, finalUrl: url, res, body, elapsedMs: Date.now() - started };
  }
  return { hops, finalUrl: url, error: `more than ${MAX_HOPS} redirects`, elapsedMs: Date.now() - started };
}

function describeError(error) {
  const cause = error?.cause ? ` (${error.cause.code || error.cause.message || error.cause})` : '';
  return `${error?.name || 'Error'}: ${error?.message || error}${cause}`;
}

/** One URL as one user agent: the redirect hops, and what the final response holds. */
async function inspect(url, uaKey, delay) {
  const fetched = await fetchWithHops(url, USER_AGENTS[uaKey], delay);
  const result = {
    fetchedAt: new Date().toISOString(),
    elapsedMs: fetched.elapsedMs,
    hops: fetched.hops,
    finalUrl: fetched.finalUrl,
  };
  if (fetched.error) {
    result.error = fetched.error;
    return result;
  }
  const { res, body } = fetched;
  result.status = res.status;
  result.headers = Object.fromEntries(HEADERS_KEPT.filter((h) => res.headers.has(h)).map((h) => [h, res.headers.get(h)]));
  result.bytes = body.length;
  const type = (res.headers.get('content-type') || '').toLowerCase();
  const text = () => body.toString('utf8');
  if (type.includes('html')) {
    result.kind = 'html';
    result.html = extractHtml(text(), fetched.finalUrl);
  } else if (type.includes('xml')) {
    result.kind = 'xml';
    result.xml = extractXml(text());
  } else if (type.startsWith('text/plain') && new URL(fetched.finalUrl).pathname === '/robots.txt') {
    result.kind = 'robots';
    result.robotsTxt = extractRobots(text());
  } else if (type.startsWith('image/')) {
    result.kind = 'image';
  } else {
    result.kind = type.split(';')[0] || 'unknown';
  }
  return result;
}

// ─── HTML ───

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const squash = (s) => decodeEntities(String(s).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Attributes of a start tag (names lower-cased, values decoded). */
function attributes(tag) {
  const attrs = {};
  const inner = tag.replace(/^<[a-z0-9]+/i, '').replace(/\/?>$/, '');
  for (const m of inner.matchAll(/([^\s=/>"']+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g)) {
    const name = m[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** A URL's shape: "/novel/{slug}/chapter/{uuid}", "/genre/{slug}?page=", ... */
function pathPattern(u) {
  const segs = u.pathname.split('/').filter(Boolean).map(safeDecode);
  const named = { novel: '{slug}', genre: '{slug}', profile: '{username}', 'reading-list': '{id}' };
  const out = segs.map((s, i) => {
    if (UUID.test(s)) return '{uuid}';
    if (i === 1 && named[segs[0]]) return named[segs[0]];
    if (i === 2 && segs[0] === 'help' && segs[1] === 'article') return '{id}';
    if (i === 3 && segs[0] === 'profile' && segs[2] === 'list') return '{id}';
    if (i === 3 && segs[0] === 'api' && segs[1] === 'og') return '{slug}';
    return s;
  });
  let p = `/${out.join('/')}`;
  if (out.length && u.pathname.endsWith('/')) p += '/';
  const keys = [...new Set(u.searchParams.keys())].sort();
  if (keys.length) p += `?${keys.map((k) => `${k}=`).join('&')}`;
  return p;
}

function extractHtml(source, pageUrl) {
  const out = {};
  // JSON-LD before scripts are removed.
  const jsonLdTypes = new Set();
  let jsonLdBlocks = 0;
  let jsonLdErrors = 0;
  for (const m of source.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    jsonLdBlocks++;
    try {
      const data = JSON.parse(m[1]);
      for (const item of [data].flat()) {
        for (const node of item?.['@graph'] ? [item, ...item['@graph']] : [item]) {
          for (const t of [node?.['@type']].flat().filter(Boolean)) jsonLdTypes.add(String(t));
        }
      }
    } catch {
      jsonLdErrors++;
    }
  }
  const markup = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '');

  const htmlTag = markup.match(/<html\b[^>]*>/i);
  if (htmlTag) {
    const a = attributes(htmlTag[0]);
    out.lang = a.lang ?? null;
    out.dir = a.dir ?? null;
  }

  const titles = [...markup.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => squash(m[1]));
  out.title = titles[0] ?? null;
  if (titles.length > 1) out.titleCount = titles.length;

  const metas = {};
  const metaCounts = {};
  for (const m of markup.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    const key = (a.name || a.property || '').toLowerCase();
    if (!key || a.content === undefined) continue;
    metaCounts[key] = (metaCounts[key] || 0) + 1;
    if (!(key in metas)) metas[key] = a.content;
  }
  out.description = metas.description ?? null;
  out.robots = metas.robots ?? null;
  if (metas.googlebot) out.googlebot = metas.googlebot;
  out.og = {
    title: metas['og:title'] ?? null,
    description: metas['og:description'] ?? null,
    image: metas['og:image'] ?? null,
    url: metas['og:url'] ?? null,
    type: metas['og:type'] ?? null,
  };
  out.twitterCard = metas['twitter:card'] ?? null;
  const duplicated = Object.fromEntries(
    ['description', 'robots', 'og:title', 'og:description', 'og:image', 'og:url'].filter((k) => metaCounts[k] > 1).map((k) => [k, metaCounts[k]]),
  );
  if (Object.keys(duplicated).length) out.duplicateMeta = duplicated;

  const canonicals = [];
  const hreflang = [];
  for (const m of markup.matchAll(/<link\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    const rel = (a.rel || '').toLowerCase().split(/\s+/);
    if (rel.includes('canonical')) canonicals.push(a.href ?? '');
    if (rel.includes('alternate') && a.hreflang) hreflang.push({ hreflang: a.hreflang, href: a.href ?? '' });
  }
  out.canonical = canonicals[0] ?? null;
  if (canonicals.length > 1) out.canonicalCount = canonicals.length;
  out.hreflang = hreflang;

  out.jsonLdTypes = [...jsonLdTypes].sort();
  out.jsonLdBlocks = jsonLdBlocks;
  if (jsonLdErrors) out.jsonLdErrors = jsonLdErrors;

  out.h1 = [...markup.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => squash(m[1]));

  let internal = 0;
  let external = 0;
  const patterns = {};
  for (const m of markup.matchAll(/<a\b[^>]*>/gi)) {
    const href = attributes(m[0]).href;
    if (!href || /^(#|javascript:|mailto:|tel:)/i.test(href.trim())) continue;
    let u;
    try {
      u = new URL(href.trim(), pageUrl);
    } catch {
      continue;
    }
    // The page's own host counts as the site too (a run against a local worker or a preview resolves "/..." there).
    if (!/^https?:$/.test(u.protocol) || !(SITE_HOSTS.has(u.host) || u.host === new URL(pageUrl).host)) {
      external++;
      continue;
    }
    internal++;
    const p = pathPattern(u);
    patterns[p] = (patterns[p] || 0) + 1;
  }
  out.internalLinks = internal;
  out.externalLinks = external;
  out.internalLinkPatterns = Object.fromEntries(Object.entries(patterns).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));

  const body = markup.match(/<body\b[^>]*>([\s\S]*)<\/body>/i);
  out.textChars = squash(body ? body[1] : markup).length;
  return out;
}

// ─── Sitemaps and robots.txt ───

function extractXml(source) {
  const locs = [...source.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) => decodeEntities(m[1]));
  const patterns = {};
  let offHost = 0;
  for (const loc of locs) {
    try {
      const u = new URL(loc);
      if (u.origin !== 'https://www.sardnovels.com') offHost++;
      const p = pathPattern(u);
      patterns[p] = (patterns[p] || 0) + 1;
    } catch {
      patterns['(invalid)'] = (patterns['(invalid)'] || 0) + 1;
    }
  }
  return {
    root: (source.match(/<(urlset|sitemapindex)\b/i) || [])[1] ?? null,
    urls: (source.match(/<url>/gi) || []).length,
    sitemaps: (source.match(/<sitemap>/gi) || []).length,
    withLastmod: (source.match(/<lastmod>/gi) || []).length,
    notOnCanonicalOrigin: offHost,
    locPatterns: Object.fromEntries(Object.entries(patterns).sort((a, b) => b[1] - a[1])),
    sampleLocs: locs.slice(0, 5),
  };
}

function extractRobots(source) {
  const groups = [];
  let group = null;
  let lastWasAgent = false;
  const sitemaps = [];
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const field = m[1].toLowerCase();
    const value = m[2].trim();
    if (field === 'sitemap') {
      sitemaps.push(value);
    } else if (field === 'user-agent') {
      if (!group || !lastWasAgent) groups.push((group = { userAgents: [], rules: [] }));
      group.userAgents.push(value);
      lastWasAgent = true;
      continue;
    } else if (group) {
      group.rules.push(`${m[1]}: ${value}`);
    }
    lastWasAgent = false;
  }
  return { sitemaps, groups };
}

// ─── Comparing ───

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function compareFetch(b, c, add) {
  if (!c) return add('change', 'not checked in the current run');
  if (c.error && !b.error) return add('regression', `request fails now: ${c.error}`);
  if (b.error && !c.error) add('info', `request failed in the baseline (${b.error}), works now`);
  if (b.error || c.error) return;

  if (b.status !== c.status) add('regression', `status ${b.status} -> ${c.status}`);
  if (c.hops.length > b.hops.length) {
    add('regression', `new redirect hop(s): ${b.hops.length} -> ${c.hops.length} (${c.hops.map((h) => `${h.status} ${h.location}`).join(' | ')})`);
  } else if (c.hops.length < b.hops.length) {
    add('info', `fewer redirect hops: ${b.hops.length} -> ${c.hops.length}`);
  }
  const statuses = (f) => f.hops.map((h) => h.status).join(',');
  if (c.hops.length === b.hops.length && statuses(b) !== statuses(c)) add('regression', `redirect status ${statuses(b)} -> ${statuses(c)}`);
  if (b.finalUrl !== c.finalUrl) add('regression', `final URL ${b.finalUrl} -> ${c.finalUrl}`);
  if (b.headers?.['x-robots-tag'] !== c.headers?.['x-robots-tag']) {
    add('regression', `X-Robots-Tag ${b.headers?.['x-robots-tag'] ?? '(none)'} -> ${c.headers?.['x-robots-tag'] ?? '(none)'}`);
  }
  if (b.headers?.link !== c.headers?.link) {
    add('change', `Link header ${b.headers?.link ?? '(none)'} -> ${c.headers?.link ?? '(none)'}`);
  }
  if (b.headers?.['x-rendered-by'] !== c.headers?.['x-rendered-by']) {
    add('change', `X-Rendered-By ${b.headers?.['x-rendered-by'] ?? '(none)'} -> ${c.headers?.['x-rendered-by'] ?? '(none)'}`);
  }
  if (c.headers?.['x-sard-partial']) add('change', 'page made without all of its data (X-Sard-Partial) in the current run');
  if (b.kind !== c.kind) add('regression', `content kind ${b.kind} -> ${c.kind}`);

  if (b.html && c.html) {
    const bh = b.html;
    const ch = c.html;
    for (const field of ['title', 'canonical', 'description', 'robots']) {
      if (!same(bh[field], ch[field])) add('regression', `${field} changed: ${JSON.stringify(bh[field])} -> ${JSON.stringify(ch[field])}`);
    }
    if ((ch.canonicalCount || 1) > (bh.canonicalCount || 1)) add('regression', `${ch.canonicalCount} canonical tags`);
    if (ch.duplicateMeta && !same(bh.duplicateMeta, ch.duplicateMeta)) add('regression', `duplicate meta tags: ${JSON.stringify(ch.duplicateMeta)}`);
    const lost = bh.jsonLdTypes.filter((t) => !ch.jsonLdTypes.includes(t));
    if (lost.length) add('regression', `JSON-LD types lost: ${lost.join(', ')}`);
    const gained = ch.jsonLdTypes.filter((t) => !bh.jsonLdTypes.includes(t));
    if (gained.length) add('info', `JSON-LD types added: ${gained.join(', ')}`);
    if (ch.jsonLdErrors && !bh.jsonLdErrors) add('regression', `${ch.jsonLdErrors} JSON-LD block(s) no longer parse`);
    if (bh.internalLinks > 0 && ch.internalLinks < bh.internalLinks * (1 - LINK_DROP)) {
      add('regression', `internal links ${bh.internalLinks} -> ${ch.internalLinks} (down more than ${LINK_DROP * 100}%)`);
    }
    const lostPatterns = Object.keys(bh.internalLinkPatterns).filter((p) => !(p in ch.internalLinkPatterns));
    if (lostPatterns.length) add('change', `internal link patterns no longer linked: ${lostPatterns.join(', ')}`);
    for (const field of ['title', 'description', 'image', 'url', 'type']) {
      if (!same(bh.og[field], ch.og[field])) add('change', `og:${field} changed: ${JSON.stringify(bh.og[field])} -> ${JSON.stringify(ch.og[field])}`);
    }
    if (!same(bh.twitterCard, ch.twitterCard)) add('change', `twitter:card ${bh.twitterCard} -> ${ch.twitterCard}`);
    if (!same(bh.h1, ch.h1)) add('change', `h1 changed: ${JSON.stringify(bh.h1)} -> ${JSON.stringify(ch.h1)}`);
    if (!same(bh.hreflang, ch.hreflang)) add('change', 'hreflang changed');
    if (!same(bh.lang, ch.lang) || !same(bh.dir, ch.dir)) add('change', `html lang/dir ${bh.lang}/${bh.dir} -> ${ch.lang}/${ch.dir}`);
    if (bh.textChars > 0 && ch.textChars < bh.textChars * 0.5) add('change', `visible text ${bh.textChars} -> ${ch.textChars} characters`);
  }

  if (b.xml && c.xml) {
    if (b.xml.root !== c.xml.root) add('regression', `sitemap root <${b.xml.root}> -> <${c.xml.root}>`);
    if (c.xml.urls < b.xml.urls * 0.9) add('regression', `sitemap URLs ${b.xml.urls} -> ${c.xml.urls}`);
    const lost = Object.keys(b.xml.locPatterns).filter((p) => !(p in c.xml.locPatterns));
    if (lost.length) add('regression', `sitemap URL patterns gone: ${lost.join(', ')}`);
    if (c.xml.notOnCanonicalOrigin > b.xml.notOnCanonicalOrigin) add('regression', `${c.xml.notOnCanonicalOrigin} sitemap URLs off https://www.sardnovels.com`);
  }

  if (b.robotsTxt && c.robotsTxt) {
    if (!same(b.robotsTxt.sitemaps, c.robotsTxt.sitemaps)) add('regression', `robots.txt sitemaps ${JSON.stringify(b.robotsTxt.sitemaps)} -> ${JSON.stringify(c.robotsTxt.sitemaps)}`);
    if (!same(b.robotsTxt.groups, c.robotsTxt.groups)) add('regression', 'robots.txt rules changed');
  }
}

/**
 * A run made with another --base (a local worker, a preview) compared as if it had been made against the baseline's:
 * its URLs and final URLs on that base are moved to the baseline's base. Absolute URLs elsewhere stay as they are.
 */
function rebased(run, base) {
  if (!run.base || !base || run.base === base) return run;
  const move = (u) => (typeof u === 'string' && u.startsWith(`${run.base}/`) ? `${base}${u.slice(run.base.length)}` : u);
  return {
    ...run,
    base,
    results: run.results.map((r) => ({
      ...r,
      url: move(r.url),
      fetches: Object.fromEntries(Object.entries(r.fetches).map(([ua, f]) => [ua, { ...f, finalUrl: move(f.finalUrl) }])),
    })),
  };
}

function compareRuns(baseline, currentRun) {
  const findings = [];
  const current = rebased(currentRun, baseline.base);
  const currentByUrl = new Map(current.results.map((r) => [r.url, r]));
  for (const b of baseline.results) {
    const c = currentByUrl.get(b.url);
    for (const ua of Object.keys(b.fetches)) {
      if (c && !(ua in c.fetches)) continue; // the current run skipped this user agent (--ua)
      compareFetch(b.fetches[ua], c?.fetches[ua], (level, message) => findings.push({ level, url: b.url, ua, message }));
    }
  }
  const baselineUrls = new Set(baseline.results.map((r) => r.url));
  for (const c of current.results) {
    if (!baselineUrls.has(c.url)) findings.push({ level: 'info', url: c.url, ua: '-', message: 'not in the baseline' });
  }
  return findings;
}

function printFindings(findings, baselineFile) {
  const order = { regression: 0, change: 1, info: 2 };
  const counts = { regression: 0, change: 0, info: 0 };
  for (const f of findings) counts[f.level]++;
  console.log(`\nCompared with ${baselineFile}: ${counts.regression} regression(s), ${counts.change} change(s), ${counts.info} note(s).`);
  // One block per URL, the URLs with regressions first.
  const worst = new Map();
  for (const f of findings) worst.set(f.url, Math.min(worst.get(f.url) ?? 9, order[f.level]));
  const sorted = [...findings].sort(
    (a, b) => worst.get(a.url) - worst.get(b.url) || a.url.localeCompare(b.url) || order[a.level] - order[b.level],
  );
  let lastUrl = null;
  for (const f of sorted) {
    if (f.url !== lastUrl) console.log(`\n${safeDecode(f.url)}`);
    lastUrl = f.url;
    console.log(`  ${f.level.toUpperCase().padEnd(10)} [${f.ua}] ${f.message}`);
  }
}

// ─── Main ───

function summaryLine(uaKey, r) {
  const hops = r.hops.map((h) => `${h.status}->`).join('');
  const status = r.error ? `ERROR ${r.error}` : `${hops}${r.status}`;
  const what = r.html ? `${r.html.title ?? '(no title)'} | links ${r.html.internalLinks}` : r.xml ? `${r.xml.urls} urls, ${r.xml.sitemaps} sitemaps` : r.kind ?? '';
  return `  ${uaKey.padEnd(9)} ${status.padEnd(14)} ${what}`;
}

async function crawl(args) {
  const entries = readUrlList(args.urlFile, args.base);
  const run = {
    tool: 'sard-frontend scripts/seo-check/check.mjs',
    startedAt: new Date().toISOString(),
    base: args.base,
    delayMs: args.delay,
    userAgents: Object.fromEntries(args.ua.map((k) => [k, USER_AGENTS[k]])),
    results: [],
  };
  for (const [i, entry] of entries.entries()) {
    console.error(`[${i + 1}/${entries.length}] ${safeDecode(entry.url)}`);
    const fetches = {};
    for (const ua of args.ua) {
      fetches[ua] = await inspect(entry.url, ua, args.delay);
      console.error(summaryLine(ua, fetches[ua]));
    }
    run.results.push({ url: entry.url, ...(entry.note ? { note: entry.note } : {}), fetches });
  }
  run.finishedAt = new Date().toISOString();
  return run;
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const current = args.current ? readJson(args.current) : await crawl(args);
  if (args.out) {
    fs.writeFileSync(args.out, `${JSON.stringify(current, null, 2)}\n`);
    console.error(`\nWrote ${args.out}`);
  } else if (!args.compare) {
    process.stdout.write(`${JSON.stringify(current, null, 2)}\n`);
  }
  if (!args.compare) return 0;

  const findings = compareRuns(readJson(args.compare), current);
  printFindings(findings, args.compare);
  if (args.report) fs.writeFileSync(args.report, `${JSON.stringify({ baseline: args.compare, comparedAt: new Date().toISOString(), findings }, null, 2)}\n`);
  return findings.some((f) => f.level === 'regression') ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error);
    process.exit(2);
  },
);
