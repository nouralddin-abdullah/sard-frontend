// Cloudflare Worker for www.sardnovels.com:
//   /sitemap.xml                              -> every public page (a sitemap index of /sitemap-N.xml past 50,000 URLs)
//   /api/og/novel/:slug                       -> the novel's share image (og.jpg made by the API with its cover)
//   /cdn/covers/novel-covers/…/{width}.webp   -> a novel's standard cover from the bucket, edge-cached (for the web app)
//   Search engines and link-preview bots get server-rendered HTML of the public pages; everyone else gets the React app:
//   /                                         -> Home; /home permanently redirects here
//   /about                                    -> the landing page; /about/ permanently redirects here
//   /genre/:slug[?page=N]                     -> a genre's novels
//   /profile/:username                        -> a member's profile (and novels, for authors); 301 from an old name
//   /novel/:slug, /novel/:slug/chapter/:id    -> a novel and its chapters
//   /novel/:novelId/wikipedia[/:entityId]     -> the novel's wiki (موسوعة الرواية) and its entries
//   /privacy, /terms, /guidelines             -> the legal pages: the owner's texts in src/content/legal, in full
//   /android                                  -> the Android app's production page, from src/content/android-beta-page.js
//   /delete-account                           -> what deleting an account does, the app's texts (src/locale/ar)
// A page address with a trailing slash (/genre/fantasy/, /novel/:slug/, /android/, ...) permanently redirects to the
// address without it, for everyone, in one hop (http included). http:// on www permanently redirects to https:// for
// everyone, before anything else is answered (after the legacy and trailing-slash redirects, which already point at
// https). A novel, chapter, profile, genre or wiki that doesn't exist is a 404.
// Crawler HTML and the sitemap are cached for an hour, share images for a week. Anything made without all of its data
// (an API call failed) is cached for five minutes only, so a hiccup isn't served as the real page for long.
// Page titles and descriptions, genre names and the wiki thin-page rule come from the web app's own modules (src/utils),
// so the app and the crawler pages always agree. The legal pages' HTML is made from the same text files the app shows,
// before bundling (build-legal-pages.mjs, run by wrangler).

import { translateGenre } from '../src/utils/translate-genre.js';
import { GENRES } from '../src/utils/genreSections.js';
import { hasRealWikiName, isIndexableWikiEntity, isIndexableWikiListEntry } from '../src/utils/wiki-pages.js';
import { LEGAL_PAGES, legalPageAt } from '../src/utils/legal-pages.js';
import { ANDROID_BETA_NAME, ANDROID_BETA_PATH, ANDROID_PLAY_URL, isAndroidBetaPath } from '../src/utils/android-beta.js';
import { ANDROID_BETA_PAGE } from '../src/content/android-beta-page.js';
import { ABOUT_PATH, HOME_PATH, canonicalRedirectTarget } from '../src/utils/site-routes.js';
import { chapterDate } from '../src/utils/chapter-date.js';
import { toUtcIso } from '../src/utils/date.js';
import { proxiedCoverUrl } from '../src/utils/cover-image.js';
import TRANSLATION from '../src/locale/ar/translation.json' with { type: 'json' };
import LEGAL_HTML from './dist/legal-pages.js';
import { chapterListsNeeded, duplicateDecisions, titleGroups } from './near-duplicates.js';
import {
  SITE_URL as SITE,
  SITE_NAME,
  SITE_TITLE,
  DEFAULT_SHARE_IMAGE,
  LANDING_DESCRIPTION,
  ABOUT_HEADING,
  DELETE_ACCOUNT_NAME,
  HOME_TITLE,
  HOME_DESCRIPTION,
  genrePageTitle,
  genrePageDescription,
  genrePageIntro,
  genreNewestHeading,
  genreCompleteHeading,
  genreMostReadSentence,
  titleSaysComplete,
  profileTitle,
  websiteJsonLd,
  organizationJsonLd,
  aboutPageJsonLd,
  ABOUT_PAGE_NAME,
  displayNovelTitle,
  isCompleteNovel,
  novelTitle,
  novelDescription,
  novelDownloadFaq,
  chapterTexts,
  chapterDescription,
  isThinChapter,
  chapterPageTitle,
  chapterJsonLd,
  breadcrumbListJsonLd,
  htmlToText,
  truncate,
  toIso,
  httpUrl,
  genreCollectionJsonLd,
  genreBreadcrumbJsonLd,
  profileDescription,
  profilePageJsonLd,
  isIndexableProfile,
  novelRating,
  novelBookJsonLd,
  novelBreadcrumbJsonLd,
  namedWikiEntries,
  wikiPageTitle,
  wikiPageDescription,
  wikiJsonLd,
  wikiEntryName,
  wikiEntryTitle,
  wikiEntryDescription,
  wikiEntryJsonLd,
} from '../src/utils/seo.js';

// Search engines, Search Console's live test, link-preview bots, and the AI search and answer engines that cite and
// link their sources (ChatGPT search, Claude, Perplexity, DuckDuckGo's DuckAssist), which don't run JavaScript either.
// AI training crawlers (GPTBot, ClaudeBot, ...) are not here: robots.txt and Cloudflare keep them out. Nor are PetalBot
// and Baiduspider: the live robots.txt (Cloudflare's managed block, and public/robots.txt) tells them to keep out, so a
// page for them would only be made for a crawler that ignores it (docs/seo/indexing-decisions.md).
const CRAWLER = /googlebot|google-inspectiontool|googleother|storebot-google|bingbot|bingpreview|yandex|duckduckbot|applebot|twitterbot|facebookexternalhit|linkedinbot|embedly|quora link preview|showyoubot|outbrain|pinterest|slackbot|vkshare|whatsapp|telegrambot|discordbot|w3c_validator|oai-searchbot|chatgpt-user|claude-searchbot|claude-user|perplexitybot|perplexity-user|duckassistbot/i;

// Identifies us to the API so these requests don't count as reader views.
const API_HEADERS = { 'User-Agent': 'SardSeoWorker/1.0 (+https://www.sardnovels.com)', Accept: 'application/json' };
const API_TIMEOUT_MS = 20000;

const HTML_CACHE_SECONDS = 3600;
const SITEMAP_CACHE_SECONDS = 3600;
const OG_CACHE_SECONDS = 604800;
const PARTIAL_CACHE_SECONDS = 300;
// Set on a response made without all of its data; withCache keeps it for PARTIAL_CACHE_SECONDS at most.
const PARTIAL = 'X-Sard-Partial';

const SITEMAP_MAX_URLS = 50000;
const GENRE_PAGE_SIZE = 20; // as on the web app's genre page
const HOME_LIST_SIZE = 12;
const NOVEL_LIST_PAGE_SIZE = 1000; // the API's maximum for GET /api/novel
const WIKI_LIST_SIZE = 100;
const PROFILE_NOVELS = 50;
const AUTHOR_NOVEL_LINKS = 24; // «روايات أخرى نشرها …» on a novel page: every other novel of the account, up to this
const SIMILAR_NOVEL_LINKS = 6; // «روايات مشابهة»
const CHAPTER_NOVEL_LINKS = 3; // each of the two on a chapter page
// Every novel with chapters should be linked from at least this many other novels' pages where novels of its genres
// exist: a novel the usual picks leave below it is added to the «روايات مشابهة» of a few pages of its genres, at most
// EXTRA_SIMILAR_LINKS more on any one page.
const MIN_NOVEL_INBOUND = 3;
const EXTRA_SIMILAR_LINKS = 2;
const NEWEST_GENRE_LINKS = 6; // «أحدث روايات …» on a genre page
const COMPLETE_GENRE_LINKS = 8; // «روايات … مكتملة على سرد» on a genre page's first page
const MOST_READ_NAMES = 3; // the novels the genre page's «أكثر روايات … قراءةً» sentence names
const COVER_LIST_PAGE_SIZE = 100; // the API's maximum for GET /api/genre/{slug}/novels
const COVER_LIST_PAGES = 3; // per genre: 300 novels before a genre's oldest novels go without a cover in the list
const DUPLICATE_CHAPTER_LISTS = 8; // chapter lists read to compare near-duplicate novels, at most, per novel list
// Novel covers in lists (home, genre pages): a 2:3 thumbnail, the API's smallest standard width.
const COVER_THUMBNAIL = { width: 160, height: 240, file: 320 };

// Every public novel (novelCatalog) is kept at the edge under this address of the site's own host, which no route
// or page uses. Version it when the stored shape changes.
const CATALOG_CACHE_KEY = `${SITE}/__seo-worker/novel-catalog-v3.json`;
const CATALOG_CACHE_SECONDS = 3600;
// The novels' covers (novelCovers), kept apart: only the genre pages and the sitemap need them, and reading them costs
// one call per genre, which the novel and chapter pages shouldn't pay for.
const COVERS_CACHE_KEY = `${SITE}/__seo-worker/novel-covers-v1.json`;

// Share images are 1200x630 JPEGs. Novels without a cover in the standard format (not converted yet, or no cover)
// get the site's branded default (the web app's public/og-default.jpg), as do the other pages.
const DEFAULT_IMAGE = { url: DEFAULT_SHARE_IMAGE, type: 'image/jpeg', width: 1200, height: 630, alt: SITE_TITLE };

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SITE_HOST = new URL(SITE).host;
const DELETE_ACCOUNT_PATH = '/delete-account'; // as in src/utils/routes.jsx; Google Play lists this URL

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const redirectTarget = canonicalRedirectTarget(url);
    if (redirectTarget) {
      return permanentRedirect(redirectTarget);
    }

    const isCrawler = CRAWLER.test(request.headers.get('user-agent') || '');
    const slashless = withoutTrailingSlash(url);
    if (slashless) {
      return isCrawler && request.method === 'GET' ? trailingSlashRedirect(slashless, env, ctx) : permanentRedirect(slashless);
    }

    // People got this redirect from Pages when the worker passed them on; crawlers were answered over http (200).
    // Only on the site's own host. wrangler dev gives the worker that host with its local scheme (http): run it with
    // --upstream-protocol https (DEPLOYMENT.md).
    if (url.protocol === 'http:' && url.host === SITE_HOST) {
      return permanentRedirect(`${SITE}${url.pathname}${url.search}`);
    }

    if (url.pathname.startsWith(COVER_PATH)) {
      return serveCover(request, url, ctx);
    }

    const sitemap = url.pathname.match(/^\/sitemap(?:-([1-9][0-9]*))?\.xml$/);
    if (sitemap) {
      return withCache(url, ctx, SITEMAP_CACHE_SECONDS, () => renderSitemap(env, ctx, sitemap[1]));
    }

    const og = url.pathname.match(/^\/api\/og\/novel\/([^/]+)$/);
    if (og) {
      return withCache(url, ctx, OG_CACHE_SECONDS, () => renderOgImage(og[1], env, ctx));
    }

    const render = isCrawler && request.method === 'GET' ? crawlerPage(url, env, ctx) : null;
    if (!render) {
      return fetch(request);
    }

    try {
      const response = await withCache(url, ctx, HTML_CACHE_SECONDS, render);
      return response ?? fetch(request);
    } catch (error) {
      console.error('Crawler render failed, serving the app instead:', error);
      return fetch(request);
    }
  },
};

// The pages with a path parameter that the worker renders (crawlerPage), by their address without a trailing slash.
const GENRE_PAGE = /^\/genre\/([^/]+)$/;
const PROFILE_PAGE = /^\/profile\/([^/]+)$/;
const WIKI_PAGE = /^\/novel\/([^/]+)\/wikipedia$/;
const WIKI_ENTRY_PAGE = /^\/novel\/([^/]+)\/wikipedia\/([^/]+)$/;
const CHAPTER_PAGE = /^\/novel\/([^/]+)\/chapter\/([^/]+)$/;
const NOVEL_PAGE = /^\/novel\/([^/]+)$/;
const PARAMETER_PAGES = [GENRE_PAGE, PROFILE_PAGE, WIKI_PAGE, WIKI_ENTRY_PAGE, CHAPTER_PAGE, NOVEL_PAGE];

/** A fixed page's own address (the legal pages, /android, /delete-account), for its path with or without the slash. */
function fixedPagePath(path) {
  if (isAndroidBetaPath(path)) return ANDROID_BETA_PATH;
  if (path === DELETE_ACCOUNT_PATH || path === `${DELETE_ACCOUNT_PATH}/`) return DELETE_ACCOUNT_PATH;
  return legalPageAt(path)?.path ?? null;
}

/**
 * The address without its trailing slash(es) when a page the worker renders was asked for with one (/genre/fantasy/,
 * /novel/:slug/, /novel/:slug/chapter/:id/, /profile/:name/, the wikis, /android/, the legal pages, /delete-account/),
 * query kept, on the canonical https host; null for any other address. /home/ and /about/ are legacy redirects
 * (src/utils/site-routes.js), handled before this. Paths of app pages (/novel/:slug/leaderboard/, ...) are left alone.
 */
function withoutTrailingSlash(url) {
  const path = url.pathname;
  if (path === HOME_PATH || !path.endsWith('/')) {
    return null;
  }
  const bare = path.replace(/\/+$/, '');
  const target = fixedPagePath(bare) ?? (PARAMETER_PAGES.some((page) => page.test(bare)) ? bare : null);
  return target ? `${SITE}${target}${url.search}` : null;
}

/**
 * A crawler's answer at a page address with a trailing slash: one hop to where the page really is. The page without the
 * slash is made (and cached, for the crawler's next request) first: when it is itself a 301 (a renamed novel's old slug,
 * a member's old user name), that 301 is the answer, straight to the current address; when it is a 404, the 404.
 * Otherwise, and when the API fails, a 301 to the address without the slash.
 */
async function trailingSlashRedirect(target, env, ctx) {
  const url = new URL(target);
  const render = crawlerPage(url, env, ctx);
  try {
    const response = render ? await withCache(url, ctx, HTML_CACHE_SECONDS, render) : null;
    if (response?.status === 301 || response?.status === 404) {
      return response;
    }
  } catch (error) {
    console.error('Crawler render failed behind a trailing slash:', error);
  }
  return permanentRedirect(target);
}

/**
 * The renderer for a public page, or null for everything else (the app serves it as usual). Addresses with a trailing
 * slash never get here (withoutTrailingSlash).
 */
function crawlerPage(url, env, ctx) {
  const path = url.pathname;
  let m;
  if (path === HOME_PATH) return () => renderHome(env);
  if (path === ABOUT_PATH) return () => renderLanding(env);
  const legal = legalPageAt(path);
  if (legal) return () => renderLegal(legal);
  if (isAndroidBetaPath(path)) return () => renderAndroidBeta();
  if (path === DELETE_ACCOUNT_PATH) return () => renderDeleteAccount();
  if ((m = path.match(GENRE_PAGE))) return () => renderGenre(m[1], url.searchParams, env, ctx);
  if ((m = path.match(PROFILE_PAGE))) return () => renderProfile(m[1], env);
  if ((m = path.match(WIKI_PAGE))) return () => renderWiki(m[1], env);
  if ((m = path.match(WIKI_ENTRY_PAGE))) return () => renderWikiEntry(m[1], m[2], env);
  // Chapter ids are GUIDs; anything else can't be a chapter.
  if ((m = path.match(CHAPTER_PAGE))) {
    const [, slug, chapterId] = m;
    return GUID.test(chapterId) ? () => renderChapter(slug, chapterId, url, env, ctx) : () => notFound();
  }
  if ((m = path.match(NOVEL_PAGE))) return () => renderNovel(m[1], url, env, ctx);
  return null;
}

/** The API answers 400 for a slug or user name it can't parse and 404 for one it doesn't know: either way, no page. */
const isMissing = (status) => status === 400 || status === 404;

// ─── Caching ───

/** Serves from the edge cache, otherwise renders; only 200s are cached. A null render means "use the app". */
async function withCache(url, ctx, seconds, render) {
  const cache = caches.default;
  const key = new Request(url.toString(), { method: 'GET' });

  const hit = await cache.match(key);
  if (hit) {
    return hit;
  }

  const response = await render();
  if (response && response.status === 200) {
    const ttl = response.headers.has(PARTIAL) ? Math.min(seconds, PARTIAL_CACHE_SECONDS) : seconds;
    response.headers.set('Cache-Control', `public, max-age=${ttl}`);
    ctx.waitUntil(cache.put(key, response.clone()));
  }
  return response;
}

function api(env, path) {
  return fetch(`${env.API_URL}${path}`, { headers: API_HEADERS, signal: AbortSignal.timeout(API_TIMEOUT_MS) });
}

/** GET an API path as JSON: { status, data }. status is 0 and data null when the call failed outright. */
async function getJson(env, path) {
  try {
    const res = await api(env, path);
    return { status: res.status, data: res.ok ? await res.json() : null };
  } catch (error) {
    console.error(`API ${path} failed:`, error);
    return { status: 0, data: null };
  }
}

/** Public (not draft, not deleted) novels by lower-cased id, or null when the list can't be read. */
async function publicNovels(env) {
  const path = (page) => `/api/novel?pageNumber=${page}&pageSize=${NOVEL_LIST_PAGE_SIZE}`;
  const first = await getJson(env, path(1));
  if (!first.data) {
    return null;
  }
  const pages = Math.min(first.data.totalPages || 1, 10);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => getJson(env, path(i + 2))));
  if (rest.some((r) => !r.data)) {
    return null;
  }
  const items = [first, ...rest].flatMap((r) => r.data.items || []);
  return new Map(items.map((n) => [String(n.id).toLowerCase(), n]));
}

/**
 * Every public novel, for renamed slugs, the links between novels, the genre pages' newest novels, near-duplicates and
 * the sitemap: { novels: [{ id, slug, title, created, author, genres, chapters, since }], duplicates, complete,
 * duplicatesComplete }. From /api/novel (every public novel: id, slug, title, when it was created) and /api/seo/sitemap
 * (those with published chapters: the author's user name, genre slugs, the chapters and when each came out; `since` is
 * the first, when the novel came out), and duplicates from duplicateDecisions (near-duplicates.js). Kept small (no
 * chapter ids) and at the edge for an hour, so a page costs no extra API call; five minutes when part of it couldn't be
 * read. complete: the sitemap data was read (chapters, authors, genres). null when /api/novel can't be read.
 */
async function novelCatalog(env, ctx) {
  const cache = caches.default;
  const key = new Request(CATALOG_CACHE_KEY);
  const hit = await cache.match(key);
  if (hit) {
    return hit.json();
  }

  const [list, seo] = await Promise.all([publicNovels(env), getJson(env, '/api/seo/sitemap')]);
  if (!list) {
    return null;
  }
  const withChapters = Array.isArray(seo.data) ? seo.data : [];
  const entry = (id, slug, extra) => ({
    id,
    slug,
    title: list.get(id)?.title ?? '',
    created: list.get(id)?.createdAt ?? null,
    author: '',
    genres: [],
    chapters: 0,
    since: null,
    ...extra,
  });
  const seen = new Set();
  const novels = [];
  for (const n of withChapters) {
    const id = String(n.id || '').toLowerCase();
    if (!id || !list.has(id) || seen.has(id)) continue;
    seen.add(id);
    const chapters = n.chapters || [];
    novels.push(entry(id, list.get(id).slug || n.slug, {
      author: n.authorUserName || '',
      genres: Array.isArray(n.genres) ? n.genres : [],
      chapters: chapters.length,
      since: toIso(earliest(chapters.map((c) => c.lastModified))) ?? null,
    }));
  }
  for (const [id, n] of list) {
    if (!seen.has(id) && n.slug) novels.push(entry(id, n.slug));
  }

  const duplicates = await nearDuplicates(env, novels);
  const catalog = {
    novels,
    duplicates: duplicates.decisions,
    complete: Array.isArray(seo.data),
    duplicatesComplete: duplicates.complete,
  };
  const seconds = catalog.complete && catalog.duplicatesComplete ? CATALOG_CACHE_SECONDS : PARTIAL_CACHE_SECONDS;
  ctx.waitUntil(cache.put(key, Response.json(catalog, { headers: { 'Cache-Control': `public, max-age=${seconds}` } })));
  return catalog;
}

/**
 * Every public novel's cover, for the genre pages' newest novels and the sitemap's image entries: { covers: { [novel id]:
 * cover URL as stored }, complete }. From every genre's novel list (newest first, COVER_LIST_PAGES pages of
 * COVER_LIST_PAGE_SIZE at most per genre): /api/novel and /api/seo/sitemap carry no covers, and every public novel is in
 * a genre list (all 156 on 2026-12-13). Kept at the edge for an hour, five minutes when a list couldn't be read (or was
 * cut short).
 */
async function novelCovers(env, ctx) {
  const cache = caches.default;
  const key = new Request(COVERS_CACHE_KEY);
  const hit = await cache.match(key);
  if (hit) {
    return hit.json();
  }
  const read = await readCovers(env, GENRES.map((g) => g.slug));
  const result = { covers: Object.fromEntries(read.urls), complete: read.complete };
  const seconds = result.complete ? CATALOG_CACHE_SECONDS : PARTIAL_CACHE_SECONDS;
  ctx.waitUntil(cache.put(key, Response.json(result, { headers: { 'Cache-Control': `public, max-age=${seconds}` } })));
  return result;
}

/** Cover URLs by novel id from the genres' novel lists (novelCovers); complete is false when a list failed. */
async function readCovers(env, genreSlugs) {
  const path = (slug, page) =>
    `/api/genre/${encodeURIComponent(slug)}/novels?PageNumber=${page}&PageSize=${COVER_LIST_PAGE_SIZE}&Sorting=newest`;
  const urls = new Map();
  let complete = true;
  const add = (res) => {
    for (const n of res.data?.items || []) {
      if (n?.id && n.coverImageUrl) urls.set(String(n.id).toLowerCase(), n.coverImageUrl);
    }
  };
  await Promise.all(genreSlugs.map(async (slug) => {
    const first = await getJson(env, path(slug, 1));
    if (!first.data) {
      // A genre the API doesn't know (404) has no novels to show; anything else is a failure.
      complete &&= first.status === 404;
      return;
    }
    add(first);
    const pages = first.data.totalPages || 1;
    complete &&= pages <= COVER_LIST_PAGES;
    const rest = await Promise.all(
      Array.from({ length: Math.min(pages, COVER_LIST_PAGES) - 1 }, (_, i) => getJson(env, path(slug, i + 2))),
    );
    for (const res of rest) {
      complete &&= Boolean(res.data);
      add(res);
    }
  }));
  return { urls, complete };
}

/**
 * Near-duplicate novels (near-duplicates.js): the copies to noindex, and to point at the kept novel when they have its
 * chapters, from the chapter lists of the few novels that need comparing (DUPLICATE_CHAPTER_LISTS at most). complete is
 * false when a list couldn't be read: that copy is then judged by its chapter count alone until the next try.
 */
async function nearDuplicates(env, novels) {
  const groups = titleGroups(novels);
  const needed = chapterListsNeeded(groups);
  const lists = await Promise.all(
    needed.slice(0, DUPLICATE_CHAPTER_LISTS).map(async (id) => [id, await getJson(env, `/api/novel/${id}/chapter`)]),
  );
  const chapterLists = new Map(lists.filter(([, res]) => Array.isArray(res.data)).map(([id, res]) => [id, res.data]));
  return {
    decisions: duplicateDecisions(groups, chapterLists),
    complete: needed.length <= DUPLICATE_CHAPTER_LISTS && chapterLists.size === Math.min(needed.length, DUPLICATE_CHAPTER_LISTS),
  };
}

/** The near-duplicate decision for a novel (near-duplicates.js) and the kept novel it points at, or null. */
function duplicateOf(catalog, novelId) {
  const decision = catalog?.duplicates?.[String(novelId).toLowerCase()];
  const kept = decision && catalog.novels.find((n) => n.id === decision.keep);
  return kept ? { ...decision, kept } : null;
}

/** True when the catalog misses something a page took from it (it is then cached for five minutes only). */
const catalogPartial = (catalog) => !catalog?.complete || !catalog.duplicatesComplete;

const MISSING = { missing: true };

/**
 * The current novel behind a slug the API doesn't know: a renamed novel. A rename gives the novel a new slug and the
 * API forgets the old one, but a slug's first five characters are its id's and never change (`<5 hex>-<title>`). The
 * catalog only finds the id (exactly one public novel with that prefix); the novel itself comes fresh from the API by
 * id, so a catalog an hour old can't lead to a slug that was just replaced.
 * { novel } when found; MISSING when there is no such novel (no or several matches, a draft, the API's own slug: the
 * caller's 404); null when the API failed (no catalog, or the call by id failed with no answer, a 5xx or another
 * status that isn't 400/404), so the caller can fall back rather than answer a 404 for a novel that exists.
 */
async function novelForOldSlug(rawSlug, env, ctx) {
  const requested = safeDecode(rawSlug).trim();
  const prefix = requested.slice(0, 6).toLowerCase();
  if (!/^[0-9a-f]{5}-$/.test(prefix)) {
    return MISSING;
  }
  const catalog = await novelCatalog(env, ctx);
  if (!catalog) {
    return null;
  }
  const matches = catalog.novels.filter((n) => n.slug.slice(0, 6).toLowerCase() === prefix);
  if (matches.length !== 1) {
    return MISSING;
  }
  const [match] = matches;
  const current = await getJson(env, `/api/novel/by-id/${match.id}`);
  if (!current.data) {
    return isMissing(current.status) ? MISSING : null;
  }
  const novel = current.data;
  if (!novel.slug || novel.isDraft || String(novel.id).toLowerCase() !== match.id || novel.slug === requested) {
    return MISSING;
  }
  return { novel };
}

/**
 * A renamed novel's old address (novelForOldSlug): one 301 to its current page (the same chapter's, for a chapter,
 * checked with the API), query kept. No such novel or chapter: 404. The API failing on the way: null, so the request
 * goes to the app (as when the API fails for any page) instead of telling crawlers a real page is gone.
 */
async function renamedNovel(rawSlug, chapterId, url, env, ctx) {
  const found = await novelForOldSlug(rawSlug, env, ctx);
  if (!found) {
    return null;
  }
  if (found.missing) {
    return notFound();
  }
  const { novel } = found;
  let target = `${SITE}${novelPath(novel.slug)}`;
  if (chapterId) {
    const id = chapterId.toLowerCase();
    const chapter = await getJson(env, `/api/novel/${String(novel.id).toLowerCase()}/chapter/${id}`);
    if (!chapter.data) {
      return isMissing(chapter.status) ? notFound() : null;
    }
    target += `/chapter/${id}`;
  }
  return permanentRedirect(`${target}${url.search}`);
}

/** 32-bit FNV-1a: a stable pseudo-random order, so each novel page links a different handful of similar novels. */
function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (const ch of String(text)) {
    hash ^= ch.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** The catalog's novels another page may link: with published chapters and a title, never a near-duplicate copy. */
function linkableNovels(catalog) {
  return (catalog?.novels || []).filter((n) => n.chapters > 0 && n.title.trim() && !catalog.duplicates?.[n.id]);
}

/**
 * The usual links of a novel page ({ id, author, genres }: the novel's id, account and genre slugs, main genre first):
 * the account's other novels in the catalog's order, and the similar ones that share its genres, the main genre first,
 * in an order seeded by the novel's id, so the links spread over the whole genre instead of all pointing at the same
 * few novels, and stay put between renders.
 */
function usualLinks(linkable, { id, author, genres }) {
  const others = linkable.filter((n) => n.id !== id);
  const account = String(author || '').toLowerCase();
  const byAuthor = account ? others.filter((n) => n.author.toLowerCase() === account) : [];
  const order = (a, b) => fnv1a(`${id}:${a.id}`) - fnv1a(`${id}:${b.id}`);
  const candidates = others.filter((n) => !byAuthor.includes(n));
  const sameMain = candidates.filter((n) => genres[0] && n.genres.includes(genres[0])).sort(order);
  const sameOther = candidates.filter((n) => !sameMain.includes(n) && n.genres.some((g) => genres.includes(g))).sort(order);
  return {
    byAuthor: byAuthor.slice(0, AUTHOR_NOVEL_LINKS),
    similar: [...sameMain, ...sameOther].slice(0, SIMILAR_NOVEL_LINKS),
  };
}

/**
 * The extra «روايات مشابهة» links that bring every linkable novel to MIN_NOVEL_INBOUND links from other novels' pages
 * (Map: page's novel id -> the novels it adds), where novels of its genres exist. Counted over every novel page's usual
 * links (from the catalog). The least-linked novels choose first, each from the pages of its genres (its main genre
 * first) that add the fewest extras so far, in an order seeded by the pair, never more than EXTRA_SIMILAR_LINKS on a
 * page. Deterministic for a catalog, so a page shows the same links on every render.
 */
function extraSimilarLinks(catalog) {
  const linkable = linkableNovels(catalog);
  const usual = new Map(linkable.map((n) => [n.id, usualLinks(linkable, n)]));
  const inbound = new Map(linkable.map((n) => [n.id, new Set()]));
  for (const [id, links] of usual) {
    for (const target of [...links.byAuthor, ...links.similar]) inbound.get(target.id).add(id);
  }
  const extras = new Map();
  const needy = linkable
    .filter((n) => inbound.get(n.id).size < MIN_NOVEL_INBOUND && n.genres.length)
    .sort((a, b) => inbound.get(a.id).size - inbound.get(b.id).size || (a.id < b.id ? -1 : 1));
  for (const target of needy) {
    const linked = inbound.get(target.id);
    const donors = linkable
      .filter((n) => n.id !== target.id && !linked.has(n.id) && n.genres.some((g) => target.genres.includes(g)))
      .filter((n) => (extras.get(n.id)?.length ?? 0) < EXTRA_SIMILAR_LINKS)
      .sort((a, b) =>
        (extras.get(a.id)?.length ?? 0) - (extras.get(b.id)?.length ?? 0) ||
        Number(!a.genres.includes(target.genres[0])) - Number(!b.genres.includes(target.genres[0])) ||
        fnv1a(`${target.id}:${a.id}`) - fnv1a(`${target.id}:${b.id}`));
    for (const donor of donors.slice(0, MIN_NOVEL_INBOUND - linked.size)) {
      extras.set(donor.id, [...(extras.get(donor.id) || []), target]);
      linked.add(donor.id);
    }
  }
  return extras;
}

/**
 * Links from a novel page (and its chapters) to other novels with published chapters: every other novel the same
 * account published (up to AUTHOR_NOVEL_LINKS; the account is often an uploader, so the page says «نشرها», not
 * «الكاتب»), and the similar ones (usualLinks), plus the novels this page adds so that none is left with fewer than
 * MIN_NOVEL_INBOUND links (extraSimilarLinks). novel: the API's.
 */
function relatedNovels(catalog, novel) {
  const id = String(novel.id).toLowerCase();
  const genres = (novel.genresList || []).map((g) => g?.slug).filter(Boolean);
  const { byAuthor, similar } = usualLinks(linkableNovels(catalog), { id, author: novel.author?.userName, genres });
  const shown = new Set([...byAuthor, ...similar].map((n) => n.id));
  const extra = (extraSimilarLinks(catalog).get(id) || []).filter((n) => !shown.has(n.id));
  return { byAuthor, similar: [...similar, ...extra] };
}

/** A list of links to novels under its heading (their displayed titles); '' for an empty list. */
function novelLinksSection(heading, novels) {
  return novels.length
    ? `<section>
      <h2>${escapeHtml(heading)}</h2>
      <ul>
${novels.map((n) => `        <li><a href="${novelPath(n.slug)}">${escapeHtml(displayNovelTitle(n.title))}</a></li>`).join('\n')}
      </ul>
    </section>`
    : '';
}

/** «روايات أخرى نشرها {account}»: the heading of a page's links to the same account's other novels. */
const authorNovelsHeading = (novel) =>
  `روايات أخرى نشرها ${(novel.author?.displayName || '').trim() || novel.author?.userName || ''}`.trim();

// ─── Landing and home pages ───

async function renderLanding(env) {
  const [trending, newest, genres] = await Promise.all([
    getJson(env, `/api/rankings/site-wide/Trending?PageSize=${HOME_LIST_SIZE}&PageNumber=1`),
    getJson(env, `/api/rankings/site-wide/NewArrivals?PageSize=${HOME_LIST_SIZE}&PageNumber=1`),
    getJson(env, '/api/genre'),
  ]);
  if (!trending.data && !newest.data) {
    return null;
  }

  const genreList = genresOrDefault(genres.data);
  return html({
    title: SITE_TITLE,
    description: LANDING_DESCRIPTION,
    url: `${SITE}${ABOUT_PATH}`,
    jsonLd: [aboutPageJsonLd()],
    partial: !trending.data || !newest.data || !genres.data,
    body: `
  ${siteHeader()}
  <main>
    <h1>${escapeHtml(ABOUT_HEADING)}</h1>
    <p>سرد منصة عربية لقراءة الروايات وكتابتها. يكتب فيها كتّاب عرب رواياتهم الأصلية في الفانتازيا والرومانسية والغموض والأكشن والخيال العلمي والرعب والمغامرة، وينشرونها فصلاً بعد فصل، ويتابعها القرّاء ويقيّمونها ويناقشونها في التعليقات.</p>
    <p>ولكل رواية موسوعة يبني فيها كاتبها عالمها: شخصياتها وأماكنها وفصائلها وأسرارها. ابدأ من <a href="/">الصفحة الرئيسية</a> أو اختر نوعك المفضل.</p>
    ${novelSection('الروايات الأكثر رواجاً', trending.data?.items)}
    ${novelSection('أحدث الروايات', newest.data?.items)}
    ${genreSection(genreList)}
  </main>`,
  });
}

async function renderHome(env) {
  const [trending, newest, allTime, genres] = await Promise.all([
    getJson(env, `/api/rankings/site-wide/Trending?PageSize=${HOME_LIST_SIZE}&PageNumber=1`),
    getJson(env, `/api/rankings/site-wide/NewArrivals?PageSize=${HOME_LIST_SIZE}&PageNumber=1`),
    getJson(env, `/api/rankings/site-wide/AllTime?PageSize=${HOME_LIST_SIZE}&PageNumber=1`),
    getJson(env, '/api/genre'),
  ]);
  if (!trending.data && !newest.data) {
    return null;
  }

  return html({
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: `${SITE}${HOME_PATH}`,
    jsonLd: [websiteJsonLd(), organizationJsonLd()],
    partial: !trending.data || !newest.data || !allTime.data || !genres.data,
    body: `
  ${siteHeader()}
  <main>
    <h1>اكتشف الروايات العربية على سرد</h1>
    <p>${escapeHtml(HOME_DESCRIPTION)}</p>
    ${novelSection('الأكثر رواجاً هذا الأسبوع', trending.data?.items)}
    ${novelSection('وصل حديثاً', newest.data?.items)}
    ${novelSection('الأكثر قراءة', allTime.data?.items)}
    ${genreSection(genresOrDefault(genres.data))}
  </main>`,
  });
}

function novelSection(heading, novels) {
  if (!novels?.length) {
    return '';
  }
  return `<section>
      <h2>${escapeHtml(heading)}</h2>
      <ol>
${novels.map(novelListItem).join('\n')}
      </ol>
    </section>`;
}

/** A novel in a list: its cover and title in one link, genres and the start of the summary. */
function novelListItem(novel) {
  const genres = (novel.genresList || [])
    .filter((g) => g?.slug)
    .map((g) => `<a href="${genrePath(g.slug)}">${escapeHtml(translateGenre(g.name))}</a>`)
    .join('، ');
  const summary = truncate(novel.summary, 200);
  return `        <li><a href="${novelPath(novel.slug)}">${coverThumbnail(novel.coverImageUrl, novel.title)}${escapeHtml(novel.title)}</a>${genres ? ` - ${genres}` : ''}${summary ? `<p>${escapeHtml(summary)}</p>` : ''}</li>`;
}

/**
 * A novel's cover in a list, as an <img> with its size and the alt «غلاف رواية {title}» (the displayed title, so never
 * «رواية رواية»); '' without a cover. A standard cover shows its 320 px file (smaller than the one the novel page shows),
 * a legacy cover its only file.
 */
function coverThumbnail(url, title) {
  const src = siteCoverUrl(coverThumbnailUrl(url));
  if (!src) return '';
  const alt = `غلاف رواية ${displayNovelTitle(title)}`;
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="${COVER_THUMBNAIL.width}" height="${COVER_THUMBNAIL.height}" loading="lazy">`;
}

function genreSection(genres, current) {
  return `<section>
      <h2>تصفح حسب النوع</h2>
      <ul>
${genres
  .filter((g) => g.slug !== current)
  .map((g) => `        <li><a href="${genrePath(g.slug)}">روايات ${escapeHtml(translateGenre(g.name))}</a>${g.description ? `<p>${escapeHtml(g.description)}</p>` : ''}</li>`)
  .join('\n')}
      </ul>
    </section>`;
}

function genresOrDefault(apiGenres) {
  return Array.isArray(apiGenres) && apiGenres.length ? apiGenres : GENRES;
}

// ─── Legal pages ───

/** The privacy policy, the terms of use or the community guidelines: the whole text, as the app shows it. */
function renderLegal(page) {
  const url = `${SITE}${page.path}`;
  return html({
    title: page.title,
    description: page.description,
    url,
    jsonLd: [breadcrumbs([{ name: page.name, url }])],
    body: `
  ${siteHeader([{ name: page.name }])}
  <main>
    <article>
${LEGAL_HTML[page.key]}
    </article>
  </main>`,
  });
}

// ─── The Android app ───

/** The Android app's production page: the texts and pictures the app's page shows (src/content/android-beta-page.js). */
function renderAndroidBeta() {
  const page = ANDROID_BETA_PAGE;
  const { hero, features, gallery, download, faq } = page;
  const url = `${SITE}${page.path}`;
  const picture = (image, alt, lazy) =>
    `<img src="${escapeHtml(image.src)}" width="${image.width}" height="${image.height}" alt="${escapeHtml(alt)}"${lazy ? ' loading="lazy"' : ''}>`;
  const list = (items) => items.map((item) => `        <li>${escapeHtml(item.text)}</li>`).join('\n');

  return html({
    title: page.title,
    description: page.description,
    url,
    image: page.shareImage,
    // No SoftwareApplication: without a real rating Search Console reports it as an invalid app item.
    jsonLd: [breadcrumbs([{ name: page.name, url }])],
    body: `
  ${siteHeader([{ name: page.name }])}
  <main>
    <article>
      <h1>${escapeHtml(hero.title)}</h1>
      <p>${escapeHtml(hero.text)}</p>
      <p><a href="${escapeHtml(ANDROID_PLAY_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(hero.cta)}</a></p>
      <p>${picture(hero.image, hero.image.alt, false)}</p>
      <section>
        <h2>${escapeHtml(features.heading)}</h2>
        <ul>
${list(features.items)}
        </ul>
      </section>
      <section>
        <h2>${escapeHtml(gallery.heading)}</h2>
${gallery.shots.map((shot) => `        <figure>${picture(shot, gallery.alt(shot), true)}<figcaption>${escapeHtml(shot.caption)}</figcaption></figure>`).join('\n')}
      </section>
      <section id="${download.id}">
        <h2>${escapeHtml(download.heading)}</h2>
        <p>${escapeHtml(download.text)}</p>
        <p><a href="${escapeHtml(ANDROID_PLAY_URL)}" target="_blank" rel="noopener noreferrer">${escapeHtml(download.cta)}</a></p>
      </section>
      <section>
        <h2>${escapeHtml(faq.heading)}</h2>
${faq.items.map((item) => `        <h3>${escapeHtml(item.question)}</h3>\n        <p>${escapeHtml(item.answer)}</p>`).join('\n')}
      </section>
    </article>
  </main>`,
  });
}

// ─── Account deletion ───

/** What deleting an account does, in the texts the app's /delete-account page shows (deleteAccount in src/locale/ar). */
function renderDeleteAccount() {
  const t = TRANSLATION.deleteAccount;
  const url = `${SITE}${DELETE_ACCOUNT_PATH}`;
  const section = ({ title, items }) => `<section>
        <h2>${escapeHtml(title)}</h2>
        <ul>
${items.map((item) => `          <li>${escapeHtml(item)}</li>`).join('\n')}
        </ul>
      </section>`;

  return html({
    title: t.metaTitle,
    description: t.metaDescription,
    url,
    jsonLd: [breadcrumbs([{ name: DELETE_ACCOUNT_NAME, url }])],
    body: `
  ${siteHeader([{ name: DELETE_ACCOUNT_NAME }])}
  <main>
    <article>
      <h1>${escapeHtml(t.title)}</h1>
      <p>${escapeHtml(t.intro)}</p>
      ${section(t.deleted)}
      ${section(t.anonymized)}
      ${section(t.lost)}
      <section>
        <h2>${escapeHtml(t.signedOut.title)}</h2>
        <p>${escapeHtml(t.signedOut.text)}</p>
        <p><a href="/login" rel="nofollow">${escapeHtml(t.signedOut.signIn)}</a></p>
      </section>
      <p>${withMailLinks(t.support)}</p>
    </article>
  </main>`,
  });
}

/** Text with <mail>address</mail> marks (as react-i18next's Trans reads them) -> escaped HTML with mailto links. */
function withMailLinks(text) {
  return String(text || '')
    .split(/<mail>(.*?)<\/mail>/)
    .map((part, i) => (i % 2 ? `<a href="mailto:${escapeHtml(part)}">${escapeHtml(part)}</a>` : escapeHtml(part)))
    .join('');
}

// ─── Genre page ───

async function renderGenre(rawSlug, params, env, ctx) {
  const slug = safeDecode(rawSlug);
  if (!slug || !/^[a-z0-9-]{1,64}$/.test(slug)) {
    return notFound();
  }

  // As on the web app: ?page=N (N > 1) is its own page; other filters are views of the genre's first page.
  const pageParam = params.get('page');
  const page = /^[1-9][0-9]{0,3}$/.test(pageParam || '') ? Number(pageParam) : 1;
  const sorting = params.get('sorting');
  const isDefaultView = (!sorting || sorting === 'popular') && !params.has('completed');

  const [novelsRes, genresRes, catalog, covers, completeRes] = await Promise.all([
    getJson(env, `/api/genre/${encodeURIComponent(slug)}/novels?PageNumber=${page}&PageSize=${GENRE_PAGE_SIZE}&Sorting=popular`),
    getJson(env, '/api/genre'),
    novelCatalog(env, ctx),
    novelCovers(env, ctx),
    // The genre's most-read complete novels (by status; the first page only shows them).
    page === 1
      ? getJson(env, `/api/genre/${encodeURIComponent(slug)}/novels?PageNumber=1&PageSize=${COMPLETE_GENRE_LINKS}&Sorting=popular&IsCompleted=true`)
      : null,
  ]);
  if (novelsRes.status === 404) {
    return notFound();
  }
  if (!novelsRes.data) {
    return null;
  }

  const { items = [], totalItemsCount = 0, totalPages = 0 } = novelsRes.data;
  if (page > Math.max(1, totalPages)) {
    return notFound();
  }

  const genres = genresOrDefault(genresRes.data);
  const genre = genres.find((g) => g.slug === slug) || GENRES.find((g) => g.slug === slug) || { name: slug, slug };
  const label = translateGenre(genre.name);
  const pageUrl = (n) => `${SITE}${genrePath(slug)}${n > 1 ? `?page=${n}` : ''}`;
  const url = isDefaultView ? pageUrl(page) : pageUrl(1);
  const title = genrePageTitle(label, page);
  const description = genrePageDescription(label, page, totalPages);
  const offset = (page - 1) * GENRE_PAGE_SIZE;
  const newest = newestInGenre(catalog, slug, items);
  const complete = page === 1 ? completeInGenre(catalog, completeRes?.data?.items, items) : [];
  const mostRead = page === 1 ? mostReadInGenre(catalog, items) : [];
  const mostReadSentence = mostRead.length >= 2
    ? genreMostReadSentence(label, mostRead.map((n) => displayNovelTitle(n.title)))
    : null;

  // The same CollectionPage and trail the app's genre page writes (src/utils/seo.js).
  const collection = genreCollectionJsonLd({ label, url, description, totalItems: totalItemsCount, offset, novels: items });

  const pager = totalPages > 1
    ? `<nav aria-label="الصفحات">
      ${page > 1 ? `<a rel="prev" href="${pageUrl(page - 1).slice(SITE.length)}">الصفحة السابقة</a>` : ''}
      ${Array.from({ length: totalPages }, (_, i) => i + 1)
        .map((n) => (n === page ? `<span aria-current="page">${n}</span>` : `<a href="${pageUrl(n).slice(SITE.length)}">${n}</a>`))
        .join(' ')}
      ${page < totalPages ? `<a rel="next" href="${pageUrl(page + 1).slice(SITE.length)}">الصفحة التالية</a>` : ''}
    </nav>`
    : '';

  return html({
    title,
    description,
    url,
    // A genre without novels yet has nothing to show; its page returns once one is published.
    robots: totalItemsCount > 0 ? undefined : 'noindex, follow',
    jsonLd: [collection, genreBreadcrumbJsonLd(label, slug)],
    head: [
      page > 1 && isDefaultView ? `<link rel="prev" href="${pageUrl(page - 1)}">` : '',
      page < totalPages && isDefaultView ? `<link rel="next" href="${pageUrl(page + 1)}">` : '',
    ].join(''),
    partial: !genresRes.data || catalogPartial(catalog) || !covers.complete || (page === 1 && !completeRes?.data),
    body: `
  ${siteHeader([{ name: `روايات ${label}` }])}
  <main>
    <h1>روايات ${escapeHtml(label)}${page > 1 ? ` - صفحة ${page}` : ''}</h1>
    ${genre.description ? `<p>${escapeHtml(genre.description)}</p>` : ''}
    ${genrePageIntro(label) ? `<p>${escapeHtml(genrePageIntro(label))}</p>` : ''}
    ${mostReadSentence ? `<p>${escapeHtml(mostReadSentence.lead)}${mostRead
    .map((n, i) => `${escapeHtml(mostReadSentence.open)}<a href="${novelPath(n.slug)}">${escapeHtml(displayNovelTitle(n.title))}</a>${escapeHtml(mostReadSentence.close)}${i < mostRead.length - 1 ? escapeHtml(mostReadSentence.joiner) : ''}`)
    .join('')}${escapeHtml(mostReadSentence.end)}</p>` : ''}
    ${complete.length ? `<section>
      <h2>${escapeHtml(genreCompleteHeading(label))}</h2>
      <ul>
${complete.map((n) => `        <li><a href="${novelPath(n.slug)}">${coverThumbnail(n.coverImageUrl, n.title)}${escapeHtml(n.title)}</a></li>`).join('\n')}
      </ul>
    </section>` : ''}
    ${newest.length ? `<section>
      <h2>${escapeHtml(genreNewestHeading(label))}</h2>
      <ul>
${newest.map((n) => `        <li><a href="${novelPath(n.slug)}">${coverThumbnail(covers.covers[n.id], n.title)}${escapeHtml(n.title)}</a></li>`).join('\n')}
      </ul>
    </section>` : ''}
    <p>${totalItemsCount} رواية في هذا النوع.</p>
    ${items.length ? `<ol start="${offset + 1}">\n${items.map(novelListItem).join('\n')}\n    </ol>` : '<p>لا توجد روايات منشورة في هذا النوع بعد.</p>'}
    ${pager}
    ${genreSection(genres, slug)}
  </main>`,
  });
}

/** True when the catalog lets a page link the novel: it has published chapters and isn't a near-duplicate copy. */
function linkableInCatalog(catalog, id) {
  if (!catalog?.complete) return true; // without the sitemap data the chapter counts are unknown: trust the API's list
  const entry = catalog.novels.find((n) => n.id === String(id).toLowerCase());
  return Boolean(entry && entry.chapters > 0 && !catalog.duplicates?.[entry.id]);
}

/**
 * The genre's complete novels for its first page (COMPLETE_GENRE_LINKS), most-read first: those whose status says
 * complete (the API's list with IsCompleted=true) and those of this page that say «مكتملة» only in their title
 * (titleSaysComplete; the status filter misses them), with published chapters, never a near-duplicate copy.
 * completeItems: the API's complete list (or undefined when it failed); listed: this page's novels (most-read first).
 */
function completeInGenre(catalog, completeItems, listed) {
  const views = (n) => Number(n.totalViews) || 0;
  const seen = new Set();
  return [...(completeItems || []), ...listed.filter((n) => titleSaysComplete(n.title))]
    .filter((n) => {
      const id = String(n.id).toLowerCase();
      if (seen.has(id) || !String(n.title || '').trim() || !linkableInCatalog(catalog, id)) return false;
      seen.add(id);
      return true;
    })
    .sort((a, b) => views(b) - views(a))
    .slice(0, COMPLETE_GENRE_LINKS);
}

/** The genre's most-read novels with published chapters (MOST_READ_NAMES): the first of its list, read at least once. */
function mostReadInGenre(catalog, listed) {
  return listed
    .filter((n) => Number(n.totalViews) > 0 && String(n.title || '').trim() && linkableInCatalog(catalog, n.id))
    .slice(0, MOST_READ_NAMES);
}

/**
 * The genre's newest novels (NEWEST_GENRE_LINKS) that this page doesn't list already, from the catalog: novels with a
 * published chapter (the others are noindex), newest first by when their first chapter came out (then when they were
 * created), never a near-duplicate copy. Most genre pages list the most-read novels first, so a new novel would
 * otherwise sit on a late page.
 */
function newestInGenre(catalog, slug, listed) {
  const shown = new Set(listed.map((n) => String(n.id).toLowerCase()));
  const when = (n) => Date.parse(n.since || toIso(n.created) || '') || 0;
  return (catalog?.novels || [])
    .filter((n) => n.chapters > 0 && n.genres.includes(slug) && n.title.trim() && !catalog.duplicates?.[n.id])
    .sort((a, b) => when(b) - when(a) || (Date.parse(toIso(b.created) || '') || 0) - (Date.parse(toIso(a.created) || '') || 0))
    .slice(0, NEWEST_GENRE_LINKS)
    .filter((n) => !shown.has(n.id));
}

// ─── Profile page ───

async function renderProfile(rawUserName, env) {
  const userName = safeDecode(rawUserName);
  if (!userName || userName.length > 256) {
    return notFound();
  }

  const profileRes = await getJson(env, `/api/User/${encodeURIComponent(userName)}`);
  if (isMissing(profileRes.status)) {
    return notFound();
  }
  if (!profileRes.data) {
    return null;
  }
  const user = profileRes.data;
  // An old user name (a renamed member, or an email address that was replaced by a handle): the API answers with the
  // member's profile under their current name. Search engines move to that address for good.
  if (user.userName && user.userName.toLowerCase() !== userName.toLowerCase()) {
    return permanentRedirect(`${SITE}${profilePath(user.userName)}`);
  }

  const worksRes = await getJson(env, `/api/myworks/user/${encodeURIComponent(user.id)}?pageSize=${PROFILE_NOVELS}&pageNumber=1`);
  if (!worksRes.data) {
    // Without the novels we can't tell whether the page is worth indexing: let the app answer instead.
    return null;
  }
  const novels = (worksRes.data.items || []).filter((n) => !n.isDraft);
  const novelCount = worksRes.data.totalItemsCount || novels.length;

  const name = (user.displayName || '').trim() || user.userName;
  const url = `${SITE}${profilePath(user.userName)}`;
  const bio = (user.userBio || '').trim();
  const photo = httpUrl(user.profilePhoto);
  const sameAs = [user.facebookUrl, user.twitterUrl].map(httpUrl).filter(Boolean);
  const isAuthor = novels.length > 0;
  const title = profileTitle(name, isAuthor);
  // The same description and ProfilePage the app's profile writes (src/utils/seo.js).
  const description = profileDescription({ name, userName: user.userName, bio, novelTitles: novels.map((n) => n.title) });
  const profilePage = profilePageJsonLd({ user, name, title, url, novelCount });

  const novelItems = novels
    .map((n) => {
      const genres = (n.genresList || [])
        .filter((g) => g?.slug)
        .map((g) => `<a href="${genrePath(g.slug)}">${escapeHtml(translateGenre(g.name))}</a>`)
        .join('، ');
      const summary = truncate(n.summary, 200);
      return `        <li><a href="${novelPath(n.slug)}">${escapeHtml(n.title)}</a>${genres ? ` - ${genres}` : ''}${summary ? `<p>${escapeHtml(summary)}</p>` : ''}</li>`;
    })
    .join('\n');

  return html({
    title,
    description,
    url,
    image: DEFAULT_IMAGE,
    ogType: 'profile',
    // Members without a published novel, or whose novels have no chapter yet and who say nothing about themselves,
    // have nothing for search to show (isIndexableProfile, shared with the app's profile page).
    robots: isIndexableProfile({ novels, novelCount, bio }) ? undefined : 'noindex, follow',
    jsonLd: [profilePage, breadcrumbs([{ name, url }])],
    body: `
  ${siteHeader([{ name }])}
  <main>
    <h1>${escapeHtml(name)}</h1>
    <p>@${escapeHtml(user.userName)}</p>
    ${photo ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(`صورة ${name}`)}" width="160" height="160">` : ''}
    ${bio ? `<p>${escapeHtml(bio)}</p>` : ''}
    ${sameAs.length ? `<p>${sameAs.map((u) => `<a href="${escapeHtml(u)}" rel="nofollow ugc noopener">${escapeHtml(u)}</a>`).join(' ')}</p>` : ''}
    ${isAuthor ? `<h2>روايات ${escapeHtml(name)} (${novelCount})</h2>\n    <ul>\n${novelItems}\n    </ul>` : ''}
  </main>`,
  });
}

// ─── Novel page ───

async function renderNovel(slug, url, env, ctx) {
  if (!safeDecode(slug).trim()) {
    return notFound();
  }
  const novelRes = await getJson(env, `/api/novel/${slug}`);
  if (isMissing(novelRes.status)) {
    return renamedNovel(slug, null, url, env, ctx);
  }
  if (!novelRes.data) {
    return null;
  }
  const novel = novelRes.data;

  const [chaptersRes, wikiRes, catalog] = await Promise.all([
    getJson(env, `/api/novel/${novel.id}/chapter`),
    getJson(env, `/api/novels/${novel.id}/entities?pageNumber=1&pageSize=${WIKI_LIST_SIZE}`),
    novelCatalog(env, ctx),
  ]);
  const chapters = chaptersRes.data || [];
  const wikiEntries = (wikiRes.data?.items || []).filter((e) => hasRealWikiName(e.name));

  const novelPathname = novelPath(novel.slug);
  const pageUrl = `${SITE}${novelPathname}`;
  const image = shareImageUrl(novel.slug, novel.coverImageUrl);
  const cover = siteCoverUrl(coverImageUrl(novel.coverImageUrl));
  const author = (novel.author?.displayName || '').trim();
  const authorPath = novel.author?.userName ? profilePath(novel.author.userName) : null;
  const genres = (novel.genresList || []).filter((g) => g?.slug);
  const rating = novelRating(novel);
  // No published chapter (the list, or the novel's own count when the list failed): nothing to read yet.
  const chapterCount = chaptersRes.data ? chapters.length : novel.chapterCount;
  const free = chapters.length > 0 && chapters.every((c) => !c.isLocked);
  const faq = novelDownloadFaq(novel, { free });
  const related = relatedNovels(catalog, novel);
  const shownTitle = displayNovelTitle(novel.title);
  // A near-duplicate copy (near-duplicates.js): a canonical to the kept novel when it has its chapters, else noindex.
  const duplicate = duplicateOf(catalog, novel.id);

  // The same Book the app's novel page writes (src/utils/seo.js); isAccessibleForFree unsaid without the chapter list.
  const jsonLd = novelBookJsonLd({ novel, url: pageUrl, image: cover || image, chapters: chaptersRes.data ? chapters : null });

  const chapterLinks = chapters
    .map((c) => `      <li><a href="${novelPathname}/chapter/${c.id}">${escapeHtml(c.title)}</a></li>`)
    .join('\n');
  const genreLinks = genres.map((g) => `<a href="${genrePath(g.slug)}">${escapeHtml(translateGenre(g.name))}</a>`).join('، ');
  const firstGenre = genres[0];
  const faqAnswer = escapeHtml(faq.answer).replace(
    escapeHtml(faq.appLinkText),
    `<a href="${ANDROID_BETA_PATH}">${escapeHtml(faq.appLinkText)}</a>`,
  );

  return html({
    title: novelTitle(novel),
    // Link previews show og:title and og:description under the image, which carries no text. The novel's name only: the
    // account shown is often the uploader's, not the writer's.
    ogTitle: shownTitle,
    description: novelDescription(novel, { free }),
    url: pageUrl,
    canonical: duplicate?.same ? `${SITE}${novelPath(duplicate.kept.slug)}` : undefined,
    image: { url: image, type: 'image/jpeg', width: 1200, height: 630, alt: `غلاف رواية ${novel.title}` },
    ogType: 'book',
    // A true copy points at the kept novel with a canonical only (Google: don't combine it with noindex); a near-empty
    // namesake is noindex.
    robots: chapterCount === 0 || (duplicate && !duplicate.same) ? 'noindex, follow' : undefined,
    jsonLd: [jsonLd, novelBreadcrumbJsonLd(novel, pageUrl)],
    partial: !chaptersRes.data || !wikiRes.data || catalogPartial(catalog),
    body: `
  ${siteHeader([...(firstGenre ? [{ name: `روايات ${translateGenre(firstGenre.name)}`, path: genrePath(firstGenre.slug) }] : []), { name: novel.title }])}
  <main>
    <h1>${escapeHtml(novel.title)}</h1>
    <p>بقلم: ${authorPath ? `<a href="${authorPath}" rel="author">${escapeHtml(author)}</a>` : escapeHtml(author)}</p>
    ${genreLinks ? `<p>التصنيف: ${genreLinks}</p>` : ''}
    <p>الحالة: ${isCompleteNovel(novel) ? 'مكتملة' : 'مستمرة'}</p>
    ${rating ? `<p>التقييم: ${rating} من 5 (${novel.reviewCount} ${novel.reviewCount === 1 ? 'تقييم' : 'تقييمات'})</p>` : ''}
    ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(`غلاف رواية ${novel.title}`)}" width="320" height="480">` : ''}
    <p>${escapeHtml(novel.summary || '')}</p>
    ${wikiEntries.length ? `<p><a href="/novel/${novel.id}/wikipedia">موسوعة الرواية</a>: ${wikiEntries.slice(0, 10).map((e) => `<a href="/novel/${novel.id}/wikipedia/${e.id}">${escapeHtml(e.name.trim())}</a>`).join('، ')}</p>` : ''}
    ${chapters.length ? `<h2>الفصول (${chapters.length})</h2>\n    <ol>\n${chapterLinks}\n    </ol>` : ''}
    <section>
      <h2>${escapeHtml(faq.question)}</h2>
      <p>${faqAnswer}</p>
    </section>
    ${novelLinksSection(authorNovelsHeading(novel), related.byAuthor)}
    ${novelLinksSection('روايات مشابهة', related.similar)}
  </main>`,
  });
}

// ─── Chapter page ───

async function renderChapter(slug, chapterId, requestUrl, env, ctx) {
  if (!safeDecode(slug).trim()) {
    return notFound();
  }
  const novelRes = await getJson(env, `/api/novel/${slug}`);
  if (isMissing(novelRes.status)) {
    return renamedNovel(slug, chapterId, requestUrl, env, ctx);
  }
  if (!novelRes.data) {
    return null;
  }
  const novel = novelRes.data;

  const [chapterRes, chaptersRes, catalog] = await Promise.all([
    getJson(env, `/api/novel/${novel.id}/chapter/${chapterId}`),
    getJson(env, `/api/novel/${novel.id}/chapter`),
    novelCatalog(env, ctx),
  ]);
  if (isMissing(chapterRes.status)) {
    return notFound();
  }
  if (!chapterRes.data) {
    return null;
  }
  const chapter = chapterRes.data;
  const chapters = chaptersRes.data || [];

  const novelPathname = novelPath(novel.slug);
  const novelUrl = `${SITE}${novelPathname}`;
  const url = `${novelUrl}/chapter/${chapterId.toLowerCase()}`;
  const position = chapters.findIndex((c) => c.id === chapterId.toLowerCase());
  const previous = position > 0 ? chapters[position - 1] : null;
  const next = position >= 0 && position < chapters.length - 1 ? chapters[position + 1] : null;
  const author = novel.author?.displayName || '';
  const authorPath = novel.author?.userName ? profilePath(novel.author.userName) : null;
  // When the chapter came out, as the app's reader page gives it: its publishedAt (backend #39), or, from an API
  // without it, its entry in the chapter list (publishedAt or createdAt).
  const published = toUtcIso(chapter.publishedAt) ?? chapterDate(chapters[position]);
  // When the chapter was last saved, where the API gives it (the chapter's updatedAt; the public chapter API has none
  // yet: docs/seo/indexing-decisions.md), never before it came out.
  const saved = toUtcIso(chapter.updatedAt ?? chapters[position]?.updatedAt);
  const modified = saved && published && saved < published ? published : saved;
  // The same chapter in the kept copy of a near-duplicate novel (near-duplicates.js): a canonical to it.
  const duplicate = duplicateOf(catalog, novel.id);
  const keptChapter = duplicate?.same ? duplicate.chapters?.[chapterId.toLowerCase()] : null;
  // The novel page's first links to other novels (no extra API call: the catalog is already read), so a chapter isn't a
  // dead end outside its novel.
  const related = relatedNovels(catalog, novel);

  // Every paragraph a reader sees (chapter format v1, backend #74): text, centered and quoted paragraphs as their text,
  // a picture as its caption (its address is not text); a scene break and unknown kinds' markup show nothing.
  const paragraphs = (chapter.paragraphs || [])
    .slice()
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((p) => {
      const kind = String(p.contentType || 'text').toLowerCase();
      if (kind === 'break') return '';
      if (kind === 'image') return String(p.caption || '').trim();
      return htmlToText(p.content);
    })
    .filter(Boolean);

  const text = chapter.isLocked
    ? `<p>${escapeHtml(chapter.lockMessage || 'هذا الفصل متاح للمشتركين.')}</p>`
    : paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n    ');

  // The same Chapter the reader page gives people (src/utils/seo.js, shared with the app).
  const jsonLd = chapterJsonLd({
    chapter,
    novel,
    url,
    novelUrl,
    position: position >= 0 ? position + 1 : null,
    published,
    modified,
  });

  // Every paragraph kind a reader sees (src/utils/seo.js chapterTexts), for the description and the thin-page rule.
  const texts = chapterTexts(chapter.paragraphs);
  const description = chapterDescription({
    novel,
    title: chapter.title,
    position: position >= 0 ? position + 1 : null,
    texts,
    locked: chapter.isLocked,
  });

  const pager = [
    previous ? `<a rel="prev" href="${novelPathname}/chapter/${previous.id}">الفصل السابق: ${escapeHtml(previous.title)}</a>` : '',
    `<a href="${novelPathname}">فهرس الفصول</a>`,
    next ? `<a rel="next" href="${novelPathname}/chapter/${next.id}">الفصل التالي: ${escapeHtml(next.title)}</a>` : '',
  ].filter(Boolean).join(' | ');

  return html({
    title: chapterPageTitle({ chapter, novel }),
    description,
    url,
    canonical: keptChapter ? `${SITE}${novelPath(duplicate.kept.slug)}/chapter/${keptChapter}` : undefined,
    // A placeholder («.», a test post): the page stays for readers, out of search. A locked chapter keeps its page.
    robots: !chapter.isLocked && isThinChapter(texts) ? 'noindex, follow' : undefined,
    image: { url: shareImageUrl(novel.slug, novel.coverImageUrl), type: 'image/jpeg', width: 1200, height: 630, alt: `غلاف رواية ${novel.title}` },
    ogType: 'article',
    jsonLd: [jsonLd, breadcrumbs([{ name: novel.title, url: novelUrl }, { name: chapter.title, url }])],
    head: published ? `<meta property="article:published_time" content="${published}">` : '',
    partial: !chaptersRes.data || catalogPartial(catalog),
    body: `
  ${siteHeader([{ name: novel.title, path: novelPathname }, { name: chapter.title }])}
  <main>
    <article>
    <h1>${escapeHtml(chapter.title)}</h1>
    <p>من رواية <a href="${novelPathname}">${escapeHtml(novel.title)}</a> بقلم ${authorPath ? `<a href="${authorPath}" rel="author">${escapeHtml(author)}</a>` : escapeHtml(author)}</p>
    ${text}
    </article>
    <nav>${pager}</nav>
    ${novelLinksSection(authorNovelsHeading(novel), related.byAuthor.slice(0, CHAPTER_NOVEL_LINKS))}
    ${novelLinksSection('روايات مشابهة', related.similar.slice(0, CHAPTER_NOVEL_LINKS))}
  </main>`,
  });
}

// ─── Wiki (موسوعة الرواية) ───

// Wiki URLs carry the novel's id, and the API serves a wiki by id whatever the novel's state, so every wiki page first
// checks the id against the public novel list: drafts, deleted and unknown novels get a 404.
async function renderWiki(rawNovelId, env) {
  const novelId = safeDecode(rawNovelId).toLowerCase();
  if (!GUID.test(novelId)) {
    return notFound();
  }

  const [novels, wikiRes] = await Promise.all([
    publicNovels(env),
    getJson(env, `/api/novels/${novelId}/entities?pageNumber=1&pageSize=${WIKI_LIST_SIZE}`),
  ]);
  if (!novels) {
    return null;
  }
  const novel = novels.get(novelId);
  if (!novel) {
    return notFound();
  }
  if (!wikiRes.data) {
    return null;
  }

  // The same title, description and structured data the app's wiki page writes once it knows the novel (src/utils/seo.js).
  const entries = namedWikiEntries(wikiRes.data.items);
  const novelUrl = `${SITE}${novelPath(novel.slug)}`;
  const url = `${SITE}/novel/${novelId}/wikipedia`;
  const title = wikiPageTitle(novel.title);
  const sections = groupBySection(entries);
  const description = wikiPageDescription(novel.title, entries);

  const sectionHtml = sections
    .map(([section, list]) => `<section>
      <h2>${escapeHtml(section)}</h2>
      <ul>
${list.map((e) => `        <li><a href="/novel/${novelId}/wikipedia/${e.id}">${escapeHtml(e.name.trim())}</a>${e.shortDescription?.trim() ? `: ${escapeHtml(e.shortDescription.trim())}` : ''}</li>`).join('\n')}
      </ul>
    </section>`)
    .join('\n    ');

  return html({
    title,
    description,
    url,
    // Worth indexing once at least one entry is (see src/utils/wiki-pages.js); otherwise the list is only a way in.
    robots: entries.some(isIndexableWikiListEntry) ? undefined : 'noindex, follow',
    jsonLd: wikiJsonLd({ novelTitle: novel.title, novelUrl, url, description, entries }),
    body: `
  ${siteHeader([{ name: novel.title, path: novelPath(novel.slug) }, { name: 'موسوعة الرواية' }])}
  <main>
    <h1>موسوعة رواية ${escapeHtml(novel.title)}</h1>
    <p>شخصيات عالم رواية <a href="${novelPath(novel.slug)}">${escapeHtml(novel.title)}</a> وأماكنه وتفاصيله، كما كتبها مؤلفها.</p>
    ${sectionHtml || '<p>لا توجد مداخل في هذه الموسوعة بعد.</p>'}
  </main>`,
  });
}

async function renderWikiEntry(rawNovelId, rawEntityId, env) {
  const novelId = safeDecode(rawNovelId).toLowerCase();
  const entityId = safeDecode(rawEntityId).toLowerCase();
  if (!GUID.test(novelId) || !GUID.test(entityId)) {
    return notFound();
  }

  const [novels, entityRes] = await Promise.all([
    publicNovels(env),
    getJson(env, `/api/novels/${novelId}/entities/${entityId}`),
  ]);
  if (!novels) {
    return null;
  }
  const novel = novels.get(novelId);
  // The API looks entries up by their own id alone, so an entry of another novel must not show under this one.
  if (!novel || entityRes.status === 404 || (entityRes.data && String(entityRes.data.novelId).toLowerCase() !== novelId)) {
    return notFound();
  }
  if (!entityRes.data) {
    return null;
  }
  const entity = entityRes.data;

  // Placeholder names (a lone ".") still get a readable title; such entries are noindex anyway.
  const name = wikiEntryName(entity);
  const section = (entity.section || '').trim();
  const novelPathname = novelPath(novel.slug);
  const novelUrl = `${SITE}${novelPathname}`;
  const wikiPath = `/novel/${novelId}/wikipedia`;
  const url = `${SITE}${wikiPath}/${entityId}`;
  const shortDescription = (entity.shortDescription || '').trim();
  const paragraphs = String(entity.description || '').split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);
  const image = httpUrl(entity.imageUrl);
  const attributes = Object.entries(entity.attributes || {}).filter(([key]) => key.trim());
  const articles = (entity.articles || []).filter((a) => a?.title || a?.content);
  // Each relationship as the API sends it from this entry's side: `label` is what this entry is, `reverseLabel` what the
  // other one is (the editor's two fields), so the line under the other's name says what that one is, as the app shows it.
  const relationships = (entity.relationships || []).filter((r) => r?.targetEntityId && hasRealWikiName(r.targetEntityName));
  const gallery = (entity.galleryImages || []).filter((g) => httpUrl(g?.imageUrl));

  return html({
    title: wikiEntryTitle(name, novel.title),
    description: wikiEntryDescription(entity, name, novel.title),
    url,
    image: image ? { url: image, alt: name } : DEFAULT_IMAGE,
    ogType: 'article',
    robots: isIndexableWikiEntity(entity) ? undefined : 'noindex, follow',
    // The same Article and trail the app's entry page writes once it knows the novel (src/utils/seo.js).
    jsonLd: wikiEntryJsonLd({ entity, name, novelTitle: novel.title, novelUrl, wikiUrl: `${SITE}${wikiPath}`, url, image }),
    body: `
  ${siteHeader([{ name: novel.title, path: novelPathname }, { name: 'موسوعة الرواية', path: wikiPath }, { name }])}
  <main>
    <article>
    <h1>${escapeHtml(name)}</h1>
    <p>${section ? `${escapeHtml(section)} في ` : ''}موسوعة رواية <a href="${novelPathname}">${escapeHtml(novel.title)}</a></p>
    ${entity.role?.trim() ? `<p>الدور: ${escapeHtml(entity.role.trim())}</p>` : ''}
    ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(name)}">` : ''}
    ${shortDescription ? `<p><strong>${escapeHtml(shortDescription)}</strong></p>` : ''}
    ${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n    ')}
    ${attributes.length ? `<h2>السمات</h2>\n    <dl>\n${attributes.map(([key, value]) => `      <dt>${escapeHtml(key)}</dt><dd>${escapeHtml(attributeText(value))}</dd>`).join('\n')}\n    </dl>` : ''}
    ${articles.map((a) => `<section>\n      <h2>${escapeHtml(a.title || '')}</h2>\n      ${htmlToText(a.content).split('\n').filter(Boolean).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n      ')}\n    </section>`).join('\n    ')}
    ${relationships.length ? `<h2>العلاقات</h2>\n    <ul>\n${relationships.map((r) => `      <li><a href="${wikiPath}/${String(r.targetEntityId).toLowerCase()}">${escapeHtml(r.targetEntityName.trim())}</a>${String(r.reverseLabel ?? '').trim() ? `: ${escapeHtml(String(r.reverseLabel).trim())}` : ''}</li>`).join('\n')}\n    </ul>` : ''}
    ${gallery.length ? `<h2>معرض الصور</h2>\n    ${gallery.map((g, i) => `<img src="${escapeHtml(httpUrl(g.imageUrl))}" alt="${escapeHtml(g.caption || `${name} - صورة ${i + 1}`)}" loading="lazy">`).join('\n    ')}` : ''}
    </article>
    <p><a href="${wikiPath}">العودة إلى موسوعة رواية ${escapeHtml(novel.title)}</a></p>
  </main>`,
  });
}

/** [section, entries] in the order the sections first appear (the API lists entries by creation). */
function groupBySection(entries) {
  const sections = new Map();
  for (const entry of entries) {
    const section = (entry.section || '').trim() || 'مداخل';
    if (!sections.has(section)) sections.set(section, []);
    sections.get(section).push(entry);
  }
  return [...sections];
}

function attributeText(value) {
  if (Array.isArray(value)) return value.map(attributeText).join('، ');
  if (value && typeof value === 'object') return Object.values(value).map(attributeText).join('، ');
  return value == null ? '' : String(value);
}

// ─── Shared HTML ───

/**
 * A crawler page. url is the page's address; canonical, when it is another page's (a near-duplicate's kept novel), goes
 * in rel=canonical and og:url instead. robots defaults to indexable; image is { url, alt, type?, width?, height? }; head
 * is extra <head> markup; partial marks a page made without all of its data (cached briefly).
 */
function html({ title, ogTitle, description, url, canonical = url, image = DEFAULT_IMAGE, ogType = 'website', robots, jsonLd = [], head = '', partial = false, body }) {
  const robotsValue = robots || 'index, follow, max-image-preview:large';
  const scripts = jsonLd
    .map((data) => `<script type="application/ld+json">${safeJson(data)}</script>`)
    .join('\n  ');
  const imageMeta = [
    `<meta property="og:image" content="${escapeHtml(image.url)}">`,
    image.type ? `<meta property="og:image:type" content="${image.type}">` : '',
    image.width ? `<meta property="og:image:width" content="${image.width}">` : '',
    image.height ? `<meta property="og:image:height" content="${image.height}">` : '',
    `<meta property="og:image:alt" content="${escapeHtml(image.alt || title)}">`,
  ].filter(Boolean).join('\n  ');

  const page = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="${robotsValue}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  ${head}
  <meta property="og:title" content="${escapeHtml(ogTitle || title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  ${imageMeta}
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:locale" content="ar_AR">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="fb:app_id" content="966242223397117">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(ogTitle || title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(image.url)}">
  ${scripts}
</head>
<body>${body}
  ${siteFooter()}
</body>
</html>`;

  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Robots-Tag': robotsValue,
    'X-Rendered-By': 'Cloudflare-Worker',
  };
  if (partial) {
    headers[PARTIAL] = '1';
  }
  return new Response(page, { headers });
}

/** Site links and the breadcrumb trail ({ name, path? }; the last item is the current page). */
function siteHeader(trail = []) {
  const crumbs = trail
    .map((item) => (item.path ? `<a href="${escapeHtml(item.path)}">${escapeHtml(item.name)}</a>` : `<span>${escapeHtml(item.name)}</span>`))
    .join(' › ');
  return `<header>
    <nav aria-label="سرد"><a href="/">سرد</a> | <a href="/">الرئيسية</a> | <a href="/leaderboard">المتصدرون</a></nav>
    ${crumbs ? `<nav aria-label="مسار التصفح"><a href="/">سرد</a> › ${crumbs}</nav>` : ''}
  </header>`;
}

function siteFooter() {
  return `<footer>
    <nav aria-label="الأنواع">تصفح الروايات حسب النوع: ${GENRES.map((g) => `<a href="${genrePath(g.slug)}">${escapeHtml(translateGenre(g.name))}</a>`).join(' | ')}</nav>
    <p><a href="${ANDROID_BETA_PATH}">${escapeHtml(ANDROID_BETA_NAME)}</a> | <a href="${ABOUT_PATH}">${escapeHtml(ABOUT_PAGE_NAME)}</a></p>
    <nav aria-label="الشروط والسياسات">${LEGAL_PAGES.map((p) => `<a href="${p.path}">${escapeHtml(p.name)}</a>`).join(' | ')}</nav>
    <p><a href="/">سرد - منصة القراءة والكتابة العربية</a></p>
  </footer>`;
}

function permanentRedirect(location) {
  return new Response(null, { status: 301, headers: { Location: location, 'X-Rendered-By': 'Cloudflare-Worker' } });
}

function notFound() {
  return new Response(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8"><meta name="robots" content="noindex"><title>الصفحة غير موجودة - سرد</title></head>
<body><h1>الصفحة غير موجودة</h1><p><a href="/">العودة إلى سرد</a></p></body>
</html>`, {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'X-Rendered-By': 'Cloudflare-Worker' },
  });
}

/** The page's trail as a BreadcrumbList (src/utils/seo.js, shared with the app's reader page). */
function breadcrumbs(items) {
  return breadcrumbListJsonLd(items);
}

function novelPath(slug) {
  return `/novel/${encodeURIComponent(slug)}`;
}

function genrePath(slug) {
  return `/genre/${encodeURIComponent(slug)}`;
}

function profilePath(userName) {
  return `/profile/${encodeURIComponent(userName)}`;
}

// ─── Sitemap ───

// Everything a search engine should index: home pages, genres, novels (with their covers as image entries) and their
// chapters, the authors' profiles, the wiki pages with real content, the legal pages, the account deletion page and
// the Android app's production page. An API from before the author/genre/wiki fields still gives novels and chapters,
// with the genres from the genre list. Pages that are noindex stay out (the leaderboard, help, contests, novels
// without chapters, near-duplicate copies and their chapters that point at the kept ones:
// docs/seo/indexing-decisions.md). The near-duplicates come from the novel list (novelCatalog), the covers from
// novelCovers; without them the sitemap lists every novel and chapter, or has no images, and is cached for five minutes.
async function renderSitemap(env, ctx, part) {
  const result = await sitemapUrls(env, ctx);
  if (!result) {
    return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'Retry-After': '600' } });
  }
  const { urls, partial } = result;

  const parts = Math.ceil(urls.length / SITEMAP_MAX_URLS);
  let response;
  if (part === undefined) {
    response = xml(parts <= 1 ? urlset(urls) : sitemapIndex(parts, latest(urls.map((u) => u.lastmod))));
  } else {
    const n = Number(part);
    if (parts <= 1 || n > parts) {
      return new Response('Not found', { status: 404 });
    }
    response = xml(urlset(urls.slice((n - 1) * SITEMAP_MAX_URLS, n * SITEMAP_MAX_URLS)));
  }
  if (partial) {
    response.headers.set(PARTIAL, '1');
  }
  return response;
}

async function sitemapUrls(env, ctx) {
  const [seo, genresRes, catalog, { covers, complete: coversComplete }] = await Promise.all([
    getJson(env, '/api/seo/sitemap'),
    getJson(env, '/api/genre'),
    novelCatalog(env, ctx),
    novelCovers(env, ctx),
  ]);
  let novels = seo.data;
  if (!Array.isArray(novels)) {
    // Older API without /api/seo/sitemap: novels only.
    const legacy = await getJson(env, '/api/novel?pageNumber=1&pageSize=1000');
    if (!legacy.data) {
      return null;
    }
    novels = (legacy.data.items || []).map((n) => ({ slug: n.slug, lastModified: n.updatedAt || n.lastUpdatedAt || n.createdAt, chapters: [] }));
  }

  const newest = latest(novels.map((n) => n.lastModified));
  const urls = [
    { loc: `${SITE}${HOME_PATH}`, lastmod: newest, priority: '1.0' },
    { loc: `${SITE}${ABOUT_PATH}`, priority: '0.5' },
    ...LEGAL_PAGES.map((page) => ({ loc: `${SITE}${page.path}`, priority: '0.3' })),
    { loc: `${SITE}${DELETE_ACCOUNT_PATH}`, priority: '0.3' },
    { loc: `${SITE}${ANDROID_BETA_PATH}`, priority: '0.5' },
  ];

  // Genres: the ones that have novels, when the API says which; otherwise every genre.
  const genres = genresOrDefault(genresRes.data);
  const withGenres = novels.some((n) => Array.isArray(n.genres));
  const genreModified = new Map();
  for (const novel of novels) {
    for (const genre of novel.genres || []) {
      genreModified.set(genre, latest([genreModified.get(genre), novel.lastModified]));
    }
  }
  const genreSlugs = withGenres
    ? [...new Set([...genres.map((g) => g.slug).filter((s) => genreModified.has(s)), ...genreModified.keys()])]
    : genres.map((g) => g.slug);
  for (const slug of genreSlugs) {
    urls.push({ loc: `${SITE}${genrePath(slug)}`, lastmod: genreModified.get(slug), priority: '0.7' });
  }

  const authors = new Map();
  for (const novel of novels) {
    const id = String(novel.id || '').toLowerCase();
    const novelLoc = `${SITE}${novelPath(novel.slug)}`;
    // A near-duplicate copy is noindex; the chapters it shares with the kept novel point at the kept ones.
    const duplicate = id ? catalog?.duplicates?.[id] : null;
    if (!duplicate) {
      const cover = siteCoverUrl(coverImageUrl(covers[id]));
      urls.push({ loc: novelLoc, lastmod: novel.lastModified, priority: '0.8', images: cover ? [cover] : [] });
    }
    for (const chapter of novel.chapters || []) {
      if (duplicate?.chapters?.[String(chapter.id).toLowerCase()]) continue;
      urls.push({ loc: `${novelLoc}/chapter/${chapter.id}`, lastmod: chapter.lastModified, priority: '0.6' });
    }
    if (novel.id && novel.wiki?.length) {
      const wikiLoc = `${SITE}/novel/${String(novel.id).toLowerCase()}/wikipedia`;
      urls.push({ loc: wikiLoc, lastmod: latest(novel.wiki.map((w) => w.lastModified)), priority: '0.5' });
      for (const entry of novel.wiki) {
        urls.push({ loc: `${wikiLoc}/${String(entry.id).toLowerCase()}`, lastmod: entry.lastModified, priority: '0.4' });
      }
    }
    if (novel.authorUserName) {
      authors.set(novel.authorUserName, latest([authors.get(novel.authorUserName), novel.lastModified]));
    }
  }
  for (const [userName, lastmod] of authors) {
    urls.push({ loc: `${SITE}${profilePath(userName)}`, lastmod, priority: '0.5' });
  }

  return { urls, partial: catalogPartial(catalog) || !coversComplete };
}

/**
 * A <urlset>; a URL's images (the novel's cover, as its page shows it) follow its priority as Google image extension
 * entries (image:loc only: Google ignores the other image tags since 2022).
 */
function urlset(urls) {
  const lines = urls.map(({ loc, lastmod, priority, images = [] }) =>
    `  <url><loc>${escapeHtml(loc)}</loc>${toIso(lastmod) ? `<lastmod>${toIso(lastmod)}</lastmod>` : ''}<priority>${priority}</priority>${images.map((image) => `<image:image><image:loc>${escapeHtml(image)}</image:loc></image:image>`).join('')}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${lines.join('\n')}
</urlset>`;
}

function sitemapIndex(parts, lastmod) {
  const lines = Array.from({ length: parts }, (_, i) =>
    `  <sitemap><loc>${SITE}/sitemap-${i + 1}.xml</loc>${toIso(lastmod) ? `<lastmod>${toIso(lastmod)}</lastmod>` : ''}</sitemap>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${lines.join('\n')}
</sitemapindex>`;
}

function xml(body) {
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Rendered-By': 'Cloudflare-Worker' },
  });
}

/** The earliest of some API timestamps (as given), or undefined. */
function earliest(values) {
  let best;
  let bestTime = Infinity;
  for (const value of values) {
    const time = Date.parse(toIso(value) || '');
    if (time < bestTime) {
      best = value;
      bestTime = time;
    }
  }
  return best;
}

/** The latest of some API timestamps (as given), or undefined. */
function latest(values) {
  let best;
  let bestTime = -Infinity;
  for (const value of values) {
    const time = Date.parse(toIso(value) || '');
    if (time > bestTime) {
      best = value;
      bestTime = time;
    }
  }
  return best;
}

// ─── Share image ───

// The API stores each cover as novel-covers/{novelId}/{coverId}/{width}.webp next to og.jpg, a ready-made 1200x630
// share image (the cover on a blurred copy of itself, with the Sard wordmark). This route serves that file from the
// site's own domain so previews show sardnovels.com and the edge caches it; the ?v= in og:image changes with the
// cover, so a new cover is a new cache entry for Cloudflare and for Facebook/WhatsApp.
const STANDARD_COVER = /\/novel-covers\/[0-9a-fA-F-]{36}\/([0-9a-f]{32})\/[1-9][0-9]{1,3}\.webp$/;

async function renderOgImage(slug, env, ctx) {
  const lookup = await getJson(env, `/api/novel/${slug}`);
  let novel = lookup.data;
  if (lookup.status === 404) {
    // An old slug of a renamed novel (in links shared before the rename): the current novel's image, without a hop.
    const found = await novelForOldSlug(slug, env, ctx);
    if (found?.missing) {
      return new Response('Novel not found', { status: 404 });
    }
    novel = found?.novel ?? null;
  }
  if (!novel) {
    // The API is down or failing: stand in with the default image, briefly (not for the week a real image gets).
    return fallbackShareImage(true);
  }
  const shareUrl = standardShareImage(novel.coverImageUrl);
  if (!shareUrl) {
    // No converted cover yet: the default image is this novel's share image until its cover (and so ?v=) changes.
    return fallbackShareImage(false);
  }
  const res = await fetch(shareUrl).catch(() => null);
  if (res?.ok) {
    return new Response(res.body, { headers: { 'Content-Type': 'image/jpeg' } });
  }
  console.error(`Share image missing for ${slug}: ${res?.status} ${shareUrl}`);
  return fallbackShareImage(true);
}

/** The branded default image; partial when it stands in for an image we failed to get (cached briefly). */
async function fallbackShareImage(partial) {
  const res = await fetch(DEFAULT_SHARE_IMAGE).catch(() => null);
  // The site answers unknown paths with the app's HTML, so check that this really is the image.
  if (!res?.ok || !(res.headers.get('content-type') || '').startsWith('image/')) {
    return Response.redirect(`${SITE}/logo.png`, 302);
  }
  const headers = { 'Content-Type': 'image/jpeg' };
  if (partial) {
    headers[PARTIAL] = '1';
  }
  return new Response(res.body, { headers });
}

/** og.jpg next to a standard cover, or null for a legacy (not yet converted) cover. */
function standardShareImage(url) {
  const clean = String(url || '').replace(INVISIBLE, '');
  return STANDARD_COVER.test(clean) ? clean.slice(0, clean.lastIndexOf('/') + 1) + 'og.jpg' : null;
}

/** og:image for a novel: this worker's route, versioned by the cover so a changed cover is fetched again. */
function shareImageUrl(slug, coverUrl) {
  return `${SITE}/api/og/novel/${encodeURIComponent(slug)}?v=${coverVersion(coverUrl)}`;
}

function coverVersion(url) {
  if (!url) return 'none';
  const match = String(url).match(STANDARD_COVER);
  if (match) return match[1];
  // Legacy cover: a short hash of its URL (FNV-1a).
  let hash = 0x811c9dc5;
  for (const ch of String(url)) {
    hash ^= ch.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

// ─── Covers for the web app ───

// The novels' standard covers, served from the site's own domain for the web app (src/utils/cover-image.js,
// proxiedCoverUrl): /cdn/covers/novel-covers/{novelId}/{coverId}/{width}.webp is that file in the public bucket. The
// page's own connection instead of a second origin, and the edge cache for a year instead of the bucket's r2.dev address,
// which Cloudflare neither caches nor promises for production traffic (it is rate-limited). A standard cover file never
// changes (a new cover gets a new coverId), so it is cached as immutable. Only such files are served: anything else under
// /cdn/covers/ is a 404 without a request to the bucket (no open proxy), and only as WebP (the path ends in .webp; any
// other answer from the bucket is a 502), with a CSP that lets the file do nothing but be an image. A file the bucket
// doesn't have is remembered for COVER_MISSING_SECONDS, so a missing cover isn't asked for on every view. The app falls
// back to the bucket's own URL when this answers with an error.
const COVER_PATH = '/cdn/covers/';
const COVER_BUCKET = 'https://pub-2da766ccb48c485895ae36b58be35142.r2.dev';
const COVER_FILE = /^\/cdn\/covers\/(novel-covers\/[0-9a-fA-F-]{36}\/[0-9a-f]{32}\/[1-9][0-9]{1,3}\.webp)$/;
const COVER_CACHE_SECONDS = 31536000;
const COVER_MISSING_SECONDS = 60;
// The bucket answers a cover in well under a second; past this the page is better off with its fallback (the cover is
// the novel page's LCP image), so a slow bucket costs it seconds, not the API's 20.
const COVER_TIMEOUT_MS = 5000;
const COVER_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'",
  'X-Rendered-By': 'Cloudflare-Worker',
};

async function serveCover(request, url, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { ...COVER_HEADERS, Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const file = url.pathname.match(COVER_FILE)?.[1];
  if (!file) {
    return coverError(404);
  }
  // One cache entry per file, whatever the query string.
  const key = new Request(`${SITE}${COVER_PATH}${file}`, { method: 'GET' });
  const cache = caches.default;
  let response = await cache.match(key);
  if (!response) {
    let origin;
    try {
      origin = await fetch(`${COVER_BUCKET}/${file}`, { signal: AbortSignal.timeout(COVER_TIMEOUT_MS) });
    } catch (error) {
      console.error(`Cover ${file} failed:`, error);
      return coverError(502);
    }
    const type = (origin.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (origin.status === 404) {
      response = coverError(404, COVER_MISSING_SECONDS);
      ctx.waitUntil(cache.put(key, response.clone()));
      return request.method === 'HEAD' ? withoutBody(response) : response;
    }
    if (!origin.ok || type !== 'image/webp') {
      console.error(`Cover ${file}: ${origin.status} ${type}`);
      return coverError(502);
    }
    const headers = {
      ...COVER_HEADERS,
      'Content-Type': 'image/webp',
      'Cache-Control': `public, max-age=${COVER_CACHE_SECONDS}, immutable`,
      'Access-Control-Allow-Origin': '*',
    };
    for (const name of ['ETag', 'Last-Modified', 'Content-Length']) {
      const value = origin.headers.get(name);
      if (value) headers[name] = value;
    }
    response = new Response(origin.body, { headers });
    ctx.waitUntil(cache.put(key, response.clone()));
  }
  return request.method === 'HEAD' ? withoutBody(response) : response;
}

function withoutBody(response) {
  return new Response(null, { status: response.status, headers: response.headers });
}

/**
 * A cover the route can't give. Not cached (the next request tries again), except a file the bucket doesn't have,
 * which is cached for `maxAge` seconds when given.
 */
function coverError(status, maxAge = 0) {
  return new Response(status === 404 ? 'Cover not found' : 'Cover unavailable', {
    status,
    headers: {
      ...COVER_HEADERS,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': maxAge > 0 ? `public, max-age=${maxAge}` : 'no-store',
    },
  });
}

// ─── Utilities ───

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** JSON for a <script> tag: "<" is escaped so text can never close the tag. */
function safeJson(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

// htmlToText, truncate, toIso and httpUrl come from src/utils/seo.js (the app writes the same descriptions with them).

/** A path segment as text; '' when it isn't valid percent-encoding. */
function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
}

// Invisible direction marks and zero-width characters that sometimes end up in pasted titles (and so in legacy keys).
const INVISIBLE = /[\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/**
 * A cover as a list thumbnail: a standard cover's COVER_THUMBNAIL.file px file (the API makes it whenever the cover is
 * wider), otherwise the cover as stored (coverImageUrl). Null without a usable URL.
 */
function coverThumbnailUrl(url) {
  const clean = String(url || '').replace(INVISIBLE, '');
  const match = clean.match(STANDARD_COVER);
  if (match && Number(clean.match(/\/([1-9][0-9]{1,3})\.webp$/)[1]) > COVER_THUMBNAIL.file) {
    return clean.replace(/\/[1-9][0-9]{1,3}\.webp$/, `/${COVER_THUMBNAIL.file}.webp`);
  }
  return coverImageUrl(url);
}

/**
 * A cover as crawlers are given it: a standard cover from the site's own domain (/cdn/covers/, serveCover; the same file,
 * cached at the edge for a year, credited to www.sardnovels.com in image search), anything else as it is. url: a cover
 * URL as coverImageUrl or coverThumbnailUrl give it; null without one.
 */
function siteCoverUrl(url) {
  return url ? proxiedCoverUrl(url) : null;
}

/**
 * A cover URL crawlers load exactly as stored. Legacy keys contain spaces (sometimes trailing), Arabic and brackets;
 * URL parsers drop a raw trailing space, which asks the bucket for another key, so each path segment is encoded here.
 * Standard covers (plain ASCII keys) pass through unchanged. Null when there is no usable URL.
 */
function coverImageUrl(url) {
  if (!url) return null;
  const cleaned = String(url).replace(INVISIBLE, '');
  const match = cleaned.match(/^(https?:\/\/[^/?#]+)([^?#]*)(.*)$/i);
  if (!match) return null;
  const [, origin, path, rest] = match;
  const encoded = path
    .split('/')
    .map((segment) => {
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        // A lone "%" in a legacy key: encode it as it is.
      }
      return encodeURIComponent(decoded);
    })
    .join('/');
  return `${origin}${encoded}${rest}`;
}
