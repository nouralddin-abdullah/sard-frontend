// Cloudflare Worker for www.sardnovels.com:
//   /sitemap.xml                              -> every public page (a sitemap index of /sitemap-N.xml past 50,000 URLs):
//                                                the backend's copy (/api/seo/sitemap.xml), or built here without it
//   /api/og/novel/:slug                       -> the novel's share image (og.jpg made by the API with its cover)
//   /cdn/covers/novel-covers/…/{width}.webp   -> a novel's standard cover from the bucket, edge-cached (for the web app)
//   Search engines and link-preview bots get server-rendered HTML of the public pages; everyone else gets the React app:
//   /                                         -> Home; /home permanently redirects here
//   /about                                    -> the landing page, with what Sard is from src/content/about-page.js;
//                                                /about/ permanently redirects here
//   /genre/:slug[?page=N]                     -> a genre's novels
//   /completed                                -> every complete novel by genre, from src/content/completed-page.js
//   /profile/:username                        -> a member's profile (and novels, for authors); 301 from an old name
//   /novel/:slug, /novel/:slug/chapter/:id    -> a novel and its chapters
//   /novel/:novelId/wikipedia[/:entityId]     -> the novel's wiki (موسوعة الرواية) and its entries
//   /privacy, /terms, /guidelines             -> the legal pages: the owner's texts in src/content/legal, in full
//   /android                                  -> the Android app's production page, from src/content/android-beta-page.js
//   /authorsbenefits, /earnings               -> the writers' pages, from src/content (authors-benefits-page.js,
//                                                earnings-page.js, writer-pages.js), which the app's pages show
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
import { ABOUT_META, ABOUT_SARD } from '../src/content/about-page.js';
import { ANDROID_BETA_PAGE } from '../src/content/android-beta-page.js';
import * as AUTHORS_PAGE from '../src/content/authors-benefits-page.js';
import * as EARNINGS_PAGE from '../src/content/earnings-page.js';
import * as COMPLETED_PAGE from '../src/content/completed-page.js';
import { WRITER_CTA, WRITER_HELP } from '../src/content/writer-pages.js';
import { PAYOUT_RULES, WITHDRAWAL_REVIEW } from '../src/constants/payout-rules.js';
import { exampleRows } from '../src/pages/earnings/worked-example.js';
import { writerPageJsonLd } from '../src/pages/writers/faq.js';
import { WRITER_LOGIN_PATH, writerCtaTarget } from '../src/pages/writers/writer-cta.js';
import { ABOUT_PATH, HOME_PATH, canonicalRedirectTarget } from '../src/utils/site-routes.js';
import { chapterDate, latestChapterDate } from '../src/utils/chapter-date.js';
import { toUtcIso } from '../src/utils/date.js';
import { formatUtcDate } from '../src/ui/format.js';
import { completedFrom } from '../src/pages/genre/genre-params.js';
import {
  SOCIAL_ACCOUNTS,
  SOCIAL_HEADING,
  SOCIAL_LINK_REL,
  SOCIAL_LINK_TARGET,
  socialFollowLine,
  socialLinkLabel,
} from '../src/constants/social.js';
import { proxiedCoverUrl } from '../src/utils/cover-image.js';
import ACCOUNT_TEXTS from '../src/locale/ar/account.json' with { type: 'json' };
import LEGAL_HTML from './dist/legal-pages.js';
import { NEAR_EMPTY_CHAPTERS, chapterListsNeeded, duplicateDecisions, titleGroups } from './near-duplicates.js';
import { linkPlan, pageLinks } from './novel-links.js';
import {
  SITE_URL as SITE,
  SITE_NAME,
  SITE_TITLE,
  DEFAULT_SHARE_IMAGE,
  ABOUT_HEADING,
  DELETE_ACCOUNT_NAME,
  HOME_TITLE,
  HOME_DESCRIPTION,
  genrePageTitle,
  genrePageDescription,
  genrePageIntro,
  genrePhrase,
  genreNewestHeading,
  newestNotListed,
  genreCompleteHeading,
  genreCompleteQuery,
  completeNotListed,
  genreMostRead,
  profileTitle,
  websiteJsonLd,
  organizationJsonLd,
  aboutPageJsonLd,
  ABOUT_PAGE_NAME,
  isCompleteNovel,
  novelWord,
  novelCoverAlt,
  novelTitle,
  novelDescription,
  novelDownloadFaq,
  chapterTexts,
  chapterDescription,
  isThinChapter,
  chapterPageTitle,
  chapterSimilarShelf,
  recommendationsPath,
  authorWorksPath,
  chapterJsonLd,
  breadcrumbListJsonLd,
  htmlToText,
  listSummary,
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
  wikiHeading,
  wikiPageTitle,
  wikiPageDescription,
  wikiJsonLd,
  wikiEntryName,
  wikiEntryTitle,
  wikiEntryDescription,
  wikiEntryJsonLd,
} from '../src/utils/seo.js';

// Search engines, Search Console's live test, link-preview bots, and the AI search and answer engines that cite and
// link their sources (ChatGPT search, Claude, Perplexity, DuckDuckGo's DuckAssist, Mistral), which don't run
// JavaScript either.
// AI training crawlers (GPTBot, ClaudeBot, ...) are not here: robots.txt and Cloudflare keep them out. Nor are PetalBot
// and Baiduspider: the live robots.txt (Cloudflare's managed block, and public/robots.txt) tells them to keep out, so a
// page for them would only be made for a crawler that ignores it (docs/seo/indexing-decisions.md).
const CRAWLER = /googlebot|google-inspectiontool|googleother|storebot-google|bingbot|bingpreview|yandex|duckduckbot|applebot|twitterbot|facebookexternalhit|linkedinbot|embedly|quora link preview|showyoubot|outbrain|pinterest|slackbot|vkshare|whatsapp|telegrambot|discordbot|w3c_validator|oai-searchbot|chatgpt-user|claude-searchbot|claude-user|perplexitybot|perplexity-user|duckassistbot|mistralai-user/i;

// Identifies us to the API so these requests don't count as reader views.
const API_HEADERS = { 'User-Agent': 'SardSeoWorker/1.0 (+https://www.sardnovels.com)', Accept: 'application/json' };
const API_TIMEOUT_MS = 20000;
// The backend's sitemap and its near-duplicate decisions are kept in its memory and answer at once; after a restart
// they are built first. Short enough that the worker can still make them itself within a crawler's patience.
const SITEMAP_API_TIMEOUT_MS = 10000;

const HTML_CACHE_SECONDS = 3600;
const SITEMAP_CACHE_SECONDS = 3600;
const OG_CACHE_SECONDS = 604800;
const PARTIAL_CACHE_SECONDS = 300;
// Set on a response made without all of its data; withCache keeps it for PARTIAL_CACHE_SECONDS at most.
const PARTIAL = 'X-Sard-Partial';
// Who made the sitemap a crawler got: "api" (the backend's copy) or "worker" (built here).
const SITEMAP_SOURCE = 'X-Sard-Sitemap';

const SITEMAP_MAX_URLS = 50000;
const GENRE_PAGE_SIZE = 20; // as on the web app's genre page
const HOME_LIST_SIZE = 12;
// The genre pages every page's header links (the footer links all ten): four that many novels are in, by slug.
const HEADER_GENRES = ['romance', 'fantasy', 'mystery', 'drama'];
const NOVEL_LIST_PAGE_SIZE = 1000; // the API's maximum for GET /api/novel
const WIKI_LIST_SIZE = 100;
const PROFILE_NOVELS = 50;
const COVER_LIST_PAGE_SIZE = 100; // the API's maximum for GET /api/genre/{slug}/novels
const COVER_LIST_PAGES = 3; // per genre: 300 novels before a genre's oldest novels go without a cover in the list
const DUPLICATE_CHAPTER_LISTS = 8; // chapter lists read to compare near-duplicate novels, at most, per novel list
// Novel covers in lists (home, genre pages): a 2:3 thumbnail, the API's smallest standard width.
const COVER_THUMBNAIL = { width: 160, height: 240, file: 320 };

// Every public novel (novelCatalog) is kept at the edge under this address of the site's own host, which no route
// or page uses. Version it when the stored shape changes.
const CATALOG_CACHE_KEY = `${SITE}/__seo-worker/novel-catalog-v4.json`;
const CATALOG_CACHE_SECONDS = 3600;
// The novels' covers (novelCovers), kept apart: only the genre pages and the sitemap need them, and reading them costs
// one call per genre, which the novel and chapter pages shouldn't pay for.
const COVERS_CACHE_KEY = `${SITE}/__seo-worker/novel-covers-v1.json`;
// A chapter page's «روايات مشابهة» reads what the reader's does (ReaderSimilarNovels): the novel's recommendations and its
// account's novels, kept at the edge for an hour per novel under this prefix (the backend keeps its recommendations for
// six hours, and they change only with readers and novels). Version it when the stored shape changes.
const SIMILAR_CACHE_PREFIX = `${SITE}/__seo-worker/chapter-similar-v1/`;
const SIMILAR_CACHE_SECONDS = 3600;

// Share images are 1200x630 JPEGs. Novels without a cover in the standard format (not converted yet, or no cover)
// get the site's branded default (the web app's public/og-default.jpg), as do the other pages.
const DEFAULT_IMAGE = { url: DEFAULT_SHARE_IMAGE, type: 'image/jpeg', width: 1200, height: 630, alt: SITE_TITLE };

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SITE_HOST = new URL(SITE).host;
const DELETE_ACCOUNT_PATH = '/delete-account'; // as in src/utils/routes.jsx; Google Play lists this URL
// The writers' pages, in the footer's and the sitemap's order.
const WRITER_PAGES = [AUTHORS_PAGE, EARNINGS_PAGE];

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

/**
 * A fixed page's own address (the legal pages, /android, the writers' pages, /delete-account), for its path with or
 * without the slash.
 */
function fixedPagePath(path) {
  if (isAndroidBetaPath(path)) return ANDROID_BETA_PATH;
  const bare = path.replace(/\/$/, '');
  if (bare === DELETE_ACCOUNT_PATH || bare === COMPLETED_PAGE.PATH || WRITER_PAGES.some((page) => page.PATH === bare)) return bare;
  return legalPageAt(path)?.path ?? null;
}

/**
 * The address without its trailing slash(es) when a page the worker renders was asked for with one (/genre/fantasy/,
 * /novel/:slug/, /novel/:slug/chapter/:id/, /profile/:name/, the wikis, the fixed pages: /android/, /earnings/, ...),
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
  if (path === AUTHORS_PAGE.PATH) return () => renderAuthorsBenefits();
  if (path === EARNINGS_PAGE.PATH) return () => renderEarnings();
  if (path === DELETE_ACCOUNT_PATH) return () => renderDeleteAccount();
  if (path === COMPLETED_PAGE.PATH) return () => renderCompleted(env);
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

/**
 * Serves from the edge cache, otherwise renders; only 200s are cached. A null render means "use the app". A render can
 * ask for less than `seconds` with its own Cache-Control max-age (the backend's sitemap: what the backend says).
 */
async function withCache(url, ctx, seconds, render) {
  const cache = caches.default;
  const key = new Request(url.toString(), { method: 'GET' });

  const hit = await cache.match(key);
  if (hit) {
    return hit;
  }

  const response = await render();
  if (response && response.status === 200) {
    const own = /max-age=(\d+)/.exec(response.headers.get('Cache-Control') || '');
    const ttl = Math.min(seconds, own ? Number(own[1]) : seconds, response.headers.has(PARTIAL) ? PARTIAL_CACHE_SECONDS : seconds);
    response.headers.set('Cache-Control', `public, max-age=${ttl}`);
    if (ttl > 0) {
      ctx.waitUntil(cache.put(key, response.clone()));
    }
  }
  return response;
}

function api(env, path, timeout = API_TIMEOUT_MS) {
  return fetch(`${env.API_URL}${path}`, { headers: API_HEADERS, signal: AbortSignal.timeout(timeout) });
}

/**
 * GET an API path as JSON: { status, data, headers }. status is 0, data null and headers missing when the call failed
 * outright (no answer within `timeout` ms, or a 2xx that isn't JSON).
 */
async function getJson(env, path, timeout = API_TIMEOUT_MS) {
  try {
    const res = await api(env, path, timeout);
    return { status: res.status, data: res.ok ? await res.json() : null, headers: res.headers };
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
 * the first, when the novel came out), and duplicates from the backend (/api/seo/duplicates, apiDuplicates) or, without
 * a valid answer from it, from duplicateDecisions (near-duplicates.js, nearDuplicates). Kept small (no
 * chapter ids) and at the edge for an hour, so a page costs no extra API call; five minutes when part of it couldn't be
 * read. complete: the sitemap data was read (chapters, authors, genres). null when /api/novel can't be read.
 * Each novel a page may link also carries `links`: its links to other novels, [byAuthor, similar] as indices into
 * `novels` (linkPlan, novel-links.js; v4 since SEO S5), so pages don't plan them on every render.
 */
async function novelCatalog(env, ctx) {
  const cache = caches.default;
  const key = new Request(CATALOG_CACHE_KEY);
  const hit = await cache.match(key);
  if (hit) {
    return hit.json();
  }

  const [list, seo, decided] = await Promise.all([
    publicNovels(env),
    getJson(env, '/api/seo/sitemap'),
    getJson(env, '/api/seo/duplicates', SITEMAP_API_TIMEOUT_MS),
  ]);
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
  // Each novel's published chapters as the sitemap data gives them, to check the backend's decisions against
  // (apiDuplicates, which reads the few novels they name).
  const published = new Map();
  for (const n of withChapters) {
    const id = String(n.id || '').toLowerCase();
    if (!id || !list.has(id) || seen.has(id)) continue;
    seen.add(id);
    const chapters = n.chapters || [];
    published.set(id, chapters);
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

  const duplicates = apiDuplicates(decided, novels, Array.isArray(seo.data) ? published : null) ||
    (await nearDuplicates(env, novels));
  // Each linkable novel's links to other novels (novel-links.js), planned here once rather than on every page.
  linkPlan(novels, duplicates.decisions).forEach((links, i) => {
    if (links) novels[i].links = links;
  });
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

/**
 * The backend's near-duplicate decisions, as nearDuplicates gives them ({ decisions, complete }), or null to decide here.
 * GET /api/seo/duplicates answers the decisions its sitemap was built with: near-duplicates.js's rule ported to the
 * backend (Application/Seo/Sitemap/NearDuplicates.cs) on the same API data, so the worker reads no chapter list. Taken
 * only whole, and only when it still holds:
 * - a 200 that isn't stale: a complete answer past its hour comes with a max-age under CATALOG_CACHE_SECONDS (the
 *   backend serves its old copy while it rebuilds, and keeps serving it while rebuilds fail). Without a max-age it is
 *   taken as fresh, as apiSitemap does. One marked partial (X-Sard-Partial: 1, five minutes) is taken, the catalog
 *   then partial too;
 * - its body valid throughout (validDuplicates);
 * - and still true of the catalog's novel list and sitemap data, which can be up to an hour newer (currentDuplicates);
 *   unchecked (no sitemap data, published null) means not taken.
 * One entry that fails means none is used, so the catalog never mixes the backend's decisions with its own. Anything
 * else (a 404 from an API before it, the 503 while the backend has no sitemap yet, an error) and the worker decides as
 * before. Logs which it was, and why, as apiSitemap does: an error for an answer that is wrong, a warning otherwise.
 */
function apiDuplicates(res, novels, published) {
  const fallBack = (log, reason) => {
    log(`catalog duplicates: worker (/api/seo/duplicates ${reason})`);
    return null;
  };
  if (res.status !== 200) {
    return fallBack(console.warn, res.status ? `answered ${res.status}` : 'failed');
  }
  const partial = res.headers.get(PARTIAL) === '1';
  const maxAge = /max-age=(\d+)/.exec(res.headers.get('Cache-Control') || '')?.[1];
  if (!partial && maxAge !== undefined && Number(maxAge) < CATALOG_CACHE_SECONDS) {
    return fallBack(console.warn, `stale (max-age=${maxAge})`);
  }
  const valid = validDuplicates(res.data);
  if (typeof valid === 'string') {
    return fallBack(console.error, valid);
  }
  if (!published) {
    return fallBack(console.warn, 'unchecked: no sitemap data to check it against');
  }
  const decisions = currentDuplicates(valid, novels, published);
  if (typeof decisions === 'string') {
    return fallBack(console.error, `out of date: ${decisions}`);
  }
  console.log('catalog duplicates: api');
  return { decisions, complete: !partial };
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isGuid = (value) => typeof value === 'string' && GUID.test(value);

/**
 * apiDuplicates: the decisions of /api/seo/duplicates's body with lower-cased ids, or what is wrong with the body.
 * Valid: an object of GUID copy id -> { keep: GUID, same: boolean, chapters: { GUID: GUID } when same, none (or null)
 * when not }. Other fields are left out.
 */
function validDuplicates(body) {
  if (!isObject(body)) return 'answered something other than an object';
  const decisions = {};
  for (const [copy, decision] of Object.entries(body)) {
    const { keep, same, chapters } = isObject(decision) ? decision : {};
    const pairs = isObject(chapters) ? Object.entries(chapters) : null;
    const valid = isGuid(copy) && isGuid(keep) && typeof same === 'boolean' &&
      (same ? pairs?.every(([c, k]) => isGuid(c) && isGuid(k)) : chapters == null);
    if (!valid) return `answered a malformed entry ${JSON.stringify(copy.slice(0, 40))}`;
    decisions[copy.toLowerCase()] = { keep: keep.toLowerCase(), same };
    if (same) {
      decisions[copy.toLowerCase()].chapters = Object.fromEntries(pairs.map(([c, k]) => [c.toLowerCase(), k.toLowerCase()]));
    }
  }
  return decisions;
}

/**
 * apiDuplicates: the backend's decisions as they hold on the catalog (novels, and published: each novel's published
 * chapters from the sitemap data, [{ id }]), or the first one that no longer does. The backend's snapshot can be up to
 * an hour older than the catalog. A decision about a copy the catalog doesn't have (made a draft or deleted since) is
 * left out: the worker's rule never has one, and no page, link or sitemap entry would read it. Every other one must
 * still be one the worker's rule could make today, as far as the catalog tells without chapter titles: the kept novel
 * is in the catalog with published chapters (else the copy would point at a missing or noindex page, or be left out of
 * the sitemap and links while its page is indexable); a copy that is the same has published chapters and maps each of
 * them (else a chapter added since would be indexable under a novel that points at the kept one) to a chapter the kept
 * novel has published (else the canonical would be a missing page); a copy that isn't the same is still near-empty. A
 * mapped copy chapter that isn't published any more is kept: its page isn't served or listed.
 */
function currentDuplicates(decisions, novels, published) {
  const byId = new Map(novels.map((n) => [n.id, n]));
  const chapterIds = (id) => (published.get(id) || []).map((c) => String(c.id).toLowerCase());
  const current = {};
  for (const [id, decision] of Object.entries(decisions)) {
    const copy = byId.get(id);
    if (!copy) continue;
    const kept = byId.get(decision.keep);
    if (!kept) return `${id} keeps ${decision.keep}, which isn't in the novel list`;
    if (!kept.chapters) return `${id} keeps ${decision.keep}, which has no published chapter`;
    if (decision.same) {
      if (!copy.chapters) return `${id} is the same as ${decision.keep} but has no published chapter`;
      const unmapped = chapterIds(id).find((chapter) => !decision.chapters[chapter]);
      if (unmapped) return `${id} has a published chapter ${unmapped} it doesn't map`;
      const keptChapters = new Set(chapterIds(decision.keep));
      const gone = Object.values(decision.chapters).find((chapter) => !keptChapters.has(chapter));
      if (gone) return `${id} maps a chapter to ${gone}, which ${decision.keep} hasn't published`;
    } else if (copy.chapters > NEAR_EMPTY_CHAPTERS || copy.chapters >= kept.chapters) {
      return `${id} isn't near-empty next to ${decision.keep} any more (${copy.chapters}, ${kept.chapters} chapters)`;
    }
    current[id] = decision;
  }
  return current;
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

/**
 * Links from a novel page to other novels with published chapters (novel-links.js): every other novel the same account
 * published (up to 24; the account is often an uploader, so the page says «نشرها», not «الكاتب») and the similar ones,
 * with the fill that leaves no novel with fewer than three links from other novels' pages. Planned once with the novel
 * list (novelCatalog: the novel's `links`), so a render only looks them up; a novel outside the plan (no chapters yet, a
 * near-duplicate copy, newer than the cached list) gets its usual links computed for its page alone. novel: the API's.
 */
function relatedNovels(catalog, novel) {
  const novels = catalog?.novels || [];
  const id = String(novel.id).toLowerCase();
  const pick = (indices) => indices.map((i) => novels[i]).filter(Boolean);
  const links = novels.find((n) => n.id === id)?.links;
  if (links) {
    return { byAuthor: pick(links[0]), similar: pick(links[1]) };
  }
  const genres = (novel.genresList || []).map((g) => g?.slug).filter(Boolean);
  const own = pageLinks(novels, catalog?.duplicates, { id, author: novel.author?.userName, genres });
  return { byAuthor: pick(own.byAuthor), similar: pick(own.similar) };
}

/** A list of links to novels under its heading; '' for an empty list. */
function novelLinksSection(heading, novels) {
  return novels.length
    ? `<section>
      <h2>${escapeHtml(heading)}</h2>
      <ul>
${novels.map((n) => `        <li><a href="${novelPath(n.slug)}">${escapeHtml(n.title)}</a></li>`).join('\n')}
      </ul>
    </section>`
    : '';
}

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
    title: ABOUT_META.title,
    description: ABOUT_META.description,
    url: `${SITE}${ABOUT_PATH}`,
    jsonLd: [aboutPageJsonLd(ABOUT_META.description)],
    partial: !trending.data || !newest.data || !genres.data,
    body: `
  ${siteHeader()}
  <main>
    <h1>${escapeHtml(ABOUT_HEADING)}</h1>
    ${aboutSardSection()}
    <p>ولكل رواية موسوعة يبني فيها كاتبها عالمها: شخصياتها وأماكنها وفصائلها وأسرارها. ابدأ من <a href="/">الصفحة الرئيسية</a> أو اختر نوعك المفضل.</p>
    ${socialFollowParagraph()}
    ${novelSection('الروايات الأكثر رواجاً', trending.data?.items)}
    ${novelSection('أحدث الروايات', newest.data?.items)}
    ${genreSection(genreList)}
  </main>`,
  });
}

/** «ما هو سرد؟»: the heading, words and links the app's /about shows (src/content/about-page.js). */
function aboutSardSection() {
  const paragraph = (parts) =>
    `      <p>${parts.map((part) => (typeof part === 'string' ? escapeHtml(part) : textLink(part))).join('')}</p>`;
  return `<section>
      <h2>${escapeHtml(ABOUT_SARD.title)}</h2>
${ABOUT_SARD.paragraphs.map(paragraph).join('\n')}
    </section>`;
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
  // The summary without the Markdown, hashtags and credits authors type into it (summaryText, as in descriptions).
  const summary = listSummary(novel.summary, 200);
  return `        <li><a href="${novelPath(novel.slug)}">${coverThumbnail(novel.coverImageUrl, novel.title)}${escapeHtml(novel.title)}</a>${genres ? ` - ${genres}` : ''}${summary ? `<p>${escapeHtml(summary)}</p>` : ''}</li>`;
}

/**
 * A novel's cover in a list, as an <img> with its size and the alt «غلاف رواية {title}» (novelCoverAlt); '' without a
 * cover. A standard cover shows its 320 px file (smaller than the one the novel page shows), a legacy cover its only
 * file.
 */
function coverThumbnail(url, title) {
  const src = siteCoverUrl(coverThumbnailUrl(url));
  if (!src) return '';
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(novelCoverAlt(title))}" width="${COVER_THUMBNAIL.width}" height="${COVER_THUMBNAIL.height}" loading="lazy">`;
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

// ─── The writers' pages ───
//
// The app's /authorsbenefits and /earnings (src/pages), as a guest sees them: the same sections in the same order, every
// text from the modules the app's pages show, and the same JSON-LD. Their sample screens (src/pages/writers/mocks: an
// invented chapter, gifts, earnings) are illustrations and aren't here.

/** «مميزات الكتّاب» (/authorsbenefits). */
function renderAuthorsBenefits() {
  const { FEATURES, STEPS, STUDIO, EARNING, RIGHTS } = AUTHORS_PAGE;
  return writerPage(AUTHORS_PAGE, [
    writerSection('why', FEATURES, titledList(FEATURES.items)),
    writerSection('start', STEPS, titledList(STEPS.items, 'ol')),
    writerSection('studio', STUDIO, [
      ...STUDIO.places.map((place) => `<h3>${escapeHtml(place.title)}</h3>\n${plainList(place.items)}`),
      `<p>${textLink(STUDIO.link)}</p>`,
    ].join('\n')),
    writerSection('earning', EARNING, `${titledList(EARNING.items)}\n<p>${textLink(EARNING.link)}</p>`),
    writerSection('rights', RIGHTS, `${plainList(RIGHTS.items)}\n<p>${textLink(RIGHTS.link)}</p>`),
  ]);
}

/** «نظام الأرباح» (/earnings): the worked example's rows and the withdrawal rules are the app's own too. */
function renderEarnings() {
  const { SOURCES, READER_POINTS, STEPS, EXAMPLE_SECTION, WITHDRAW } = EARNINGS_PAGE;
  const facts = (rows) =>
    `<dl>\n${rows.map((row) => `<dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd>`).join('\n')}\n</dl>`;
  return writerPage(EARNINGS_PAGE, [
    writerSection('sources', SOURCES, SOURCES.items
      .map((source) => `<h3>${escapeHtml(source.title)}</h3>\n<p>${escapeHtml(source.text)}</p>\n${plainList(source.facts)}`)
      .join('\n')),
    writerSection('reader-points', READER_POINTS, titledList(READER_POINTS.ways)),
    writerSection('path', STEPS, titledList(STEPS.items, 'ol')),
    writerSection('example', EXAMPLE_SECTION, [
      `<p>${escapeHtml(EXAMPLE_SECTION.text)}</p>`,
      plainList(EXAMPLE_SECTION.rules),
      `<p>${escapeHtml(EXAMPLE_SECTION.note)}</p>`,
      facts(exampleRows()),
    ].join('\n')),
    writerSection('withdraw', WITHDRAW, [
      facts(WITHDRAW.facts),
      `<h3>${escapeHtml(WITHDRAW.methodsTitle)}</h3>`,
      plainList(WITHDRAW.methods),
      `<p>${escapeHtml(WITHDRAW.methodsNote)}</p>`,
      `<h3>${escapeHtml(WITHDRAW.rulesTitle)}</h3>`,
      plainList([...PAYOUT_RULES, WITHDRAWAL_REVIEW]),
      `<p>${escapeHtml(WITHDRAW.where)}</p>`,
    ].join('\n')),
  ]);
}

/** A writers' page around its own sections: the promise and the call to action, then the questions and the call again. */
function writerPage({ PATH, META, HERO, FAQ_TITLE, FAQ, CLOSING }, sections) {
  const start = writerCtaTarget(); // a guest's: sign up
  const callToAction = (secondary) => `<p>${textLink({ href: start.href, label: WRITER_CTA.label })} | ${textLink(secondary)}</p>
<p>${escapeHtml(WRITER_CTA.guestNote)} ${textLink({ href: WRITER_LOGIN_PATH, label: WRITER_CTA.signIn })}</p>`;

  return html({
    title: META.title,
    description: META.description,
    url: `${SITE}${PATH}`,
    jsonLd: writerPageJsonLd({ path: PATH, name: HERO.label, faq: FAQ }),
    body: `
  ${siteHeader([{ name: HERO.label }])}
  <main>
    <article>
<h1>${escapeHtml(HERO.title)}</h1>
<p>${escapeHtml(HERO.lead)}</p>
${callToAction(HERO.secondary)}
${sections.join('\n')}
${writerSection('faq', { title: FAQ_TITLE }, `${FAQ.map((item) => `<h3>${escapeHtml(item.question)}</h3>\n<p>${escapeHtml(item.answer)}</p>`).join('\n')}
<p>${escapeHtml(WRITER_HELP.question)} ${textLink(WRITER_HELP.link)} | ${textLink({ href: `mailto:${WRITER_HELP.email}`, label: WRITER_HELP.email })}</p>`)}
<section>
<h2>${escapeHtml(CLOSING.title)}</h2>
<p>${escapeHtml(CLOSING.text)}</p>
${callToAction(CLOSING.secondary)}
</section>
    </article>
  </main>`,
  });
}

/** One of their sections: its anchor (the app's), heading, lead and content. */
function writerSection(id, { title, lead }, content) {
  return `<section id="${id}">
<h2>${escapeHtml(title)}</h2>${lead ? `\n<p>${escapeHtml(lead)}</p>` : ''}
${content}
</section>`;
}

/** [{ title, text }] as a list of headings with their line; tag 'ol' for steps. */
function titledList(items, tag = 'ul') {
  return `<${tag}>\n${items.map((item) => `<li><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></li>`).join('\n')}\n</${tag}>`;
}

function plainList(items) {
  return `<ul>\n${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n')}\n</ul>`;
}

/** { href, label } of a shared text module as a link. */
function textLink({ href, label }) {
  return `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
}

// ─── Account deletion ───

/** What deleting an account does, in the texts the app's /delete-account page shows (deleteAccount in src/locale/ar/account.json). */
function renderDeleteAccount() {
  const t = ACCOUNT_TEXTS.deleteAccount;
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
  // The genre's complete novels (genreCompleteHeading) where the app shows them: the first page of a view that isn't
  // filtered by status (?completed=true or false; the app reads it with completedFrom). One more request, the app's.
  const showComplete = page === 1 && completedFrom(params.get('completed')) === null;

  const [novelsRes, genresRes, catalog, covers, completeRes] = await Promise.all([
    getJson(env, `/api/genre/${encodeURIComponent(slug)}/novels?PageNumber=${page}&PageSize=${GENRE_PAGE_SIZE}&Sorting=popular`),
    getJson(env, '/api/genre'),
    novelCatalog(env, ctx),
    novelCovers(env, ctx),
    showComplete ? getJson(env, `/api/genre/${encodeURIComponent(slug)}/novels?${genreCompleteQuery()}`) : null,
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
  // Page 1 only, as in the app: the sentence naming the most read novels (from this page's list, with the chapters the
  // catalog knows of: a novel without any is noindex, so the sentence passes over it; the list below keeps it).
  const mostRead = page === 1 ? genreMostRead(label, withChapterCounts(items, catalog)) : null;
  // Up to eight the list above doesn't show (completeNotListed, as the app).
  const complete = showComplete ? completeNotListed(completeRes?.data?.items, items) : [];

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
    partial: !genresRes.data || catalogPartial(catalog) || !covers.complete || (showComplete && !completeRes?.data),
    body: `
  ${siteHeader([{ name: `روايات ${label}` }])}
  <main>
    <h1>روايات ${escapeHtml(label)}${page > 1 ? ` - صفحة ${page}` : ''}</h1>
    ${genre.description ? `<p>${escapeHtml(genre.description)}</p>` : ''}
    ${genrePageIntro(label) ? `<p>${escapeHtml(genrePageIntro(label))}</p>` : ''}
    ${mostRead ? `<p>${escapeHtml(mostRead.lead)}${mostRead.novels.map((n, i) => `${i ? ' و' : ''}«<a href="${novelPath(n.slug)}">${escapeHtml(n.title)}</a>»`).join('')}.</p>` : ''}
    <p>${totalItemsCount} رواية في هذا النوع.</p>
    ${items.length ? `<ol start="${offset + 1}">\n${items.map(novelListItem).join('\n')}\n    </ol>` : '<p>لا توجد روايات منشورة في هذا النوع بعد.</p>'}
    ${pager}
    ${novelCoverSection(genreNewestHeading(label), newest.map((n) => ({ ...n, coverImageUrl: covers.covers[n.id] })))}
    ${novelCoverSection(genreCompleteHeading(label), complete)}
    ${genreSection(genres, slug)}
  </main>`,
  });
}

/**
 * A genre list's novels with their number of published chapters (`chapterCount`, which GET /api/genre/{slug}/novels
 * doesn't send), from the catalog. As they are when the catalog's chapters couldn't be read, and a novel the catalog
 * doesn't have yet.
 */
function withChapterCounts(items, catalog) {
  if (!catalog?.complete) return items;
  const chapters = new Map(catalog.novels.map((n) => [n.id, n.chapters]));
  return items.map((n) => {
    const chapterCount = chapters.get(String(n.id).toLowerCase());
    return chapterCount === undefined ? n : { ...n, chapterCount };
  });
}

/**
 * The genre's newest novels that this page doesn't list already (newestNotListed, src/utils/seo.js), from the catalog:
 * novels with a published chapter (the others are noindex), newest first by when they were created (as the app's
 * GET /api/search/novels?sortBy=Newest orders them), never a near-duplicate copy. Most genre pages list the most-read
 * novels first, so a new novel would otherwise sit on a late page.
 */
function newestInGenre(catalog, slug, listed) {
  const created = (n) => Date.parse(toIso(n.created) || '') || 0;
  const newest = (catalog?.novels || [])
    .filter((n) => n.chapters > 0 && n.genres.includes(slug) && n.title.trim() && !catalog.duplicates?.[n.id])
    .sort((a, b) => created(b) - created(a));
  return newestNotListed(newest, listed);
}

/**
 * A list of novels with their covers under its heading, each one link (the cover and the title); '' for an empty
 * list. novels: [{ slug, title, coverImageUrl? }].
 */
function novelCoverSection(heading, novels) {
  return novels.length
    ? `<section>
      <h2>${escapeHtml(heading)}</h2>
      <ul>
${novels.map((n) => `        <li><a href="${novelPath(n.slug)}">${coverThumbnail(n.coverImageUrl, n.title)}${escapeHtml(n.title)}</a></li>`).join('\n')}
      </ul>
    </section>`
    : '';
}

// ─── Complete novels ───

/** «روايات مكتملة» (/completed): the app page's texts, sections and structured data. null (the app) without the list. */
async function renderCompleted(env) {
  const { data } = await getJson(env, COMPLETED_PAGE.COMPLETED_NOVELS_PATH);
  if (!data) {
    return null;
  }
  const sections = COMPLETED_PAGE.completedSections(data.items);
  return html({
    ...COMPLETED_PAGE.META,
    url: `${SITE}${COMPLETED_PAGE.PATH}`,
    robots: sections.length ? undefined : 'noindex, follow',
    jsonLd: COMPLETED_PAGE.completedJsonLd(sections),
    body: `
  ${siteHeader([{ name: COMPLETED_PAGE.NAME }])}
  <main>
    <h1>${escapeHtml(COMPLETED_PAGE.NAME)}</h1>
    <p>${escapeHtml(COMPLETED_PAGE.INTRO)}</p>
    ${sections.map((section) => novelCoverSection(section.heading, section.novels)).join('\n    ')}
  </main>`,
  });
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
      const summary = listSummary(n.summary, 200);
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
  // When its newest chapter came out, on the UTC calendar: a crawler has no time zone, and this page shows no other date
  // (the app writes the reader's own day, as its chapter list does; <time datetime> is the same UTC instant in both).
  const updated = latestChapterDate(chapters);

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
    ogTitle: novel.title,
    description: novelDescription(novel, { free }),
    url: pageUrl,
    canonical: duplicate?.same ? `${SITE}${novelPath(duplicate.kept.slug)}` : undefined,
    image: { url: image, type: 'image/jpeg', width: 1200, height: 630, alt: novelCoverAlt(novel.title) },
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
    ${updated ? `<p>آخر تحديث: <time datetime="${updated}">${escapeHtml(formatUtcDate(updated))}</time></p>` : ''}
    ${rating ? `<p>التقييم: ${rating} من 5 (${novel.reviewCount} ${novel.reviewCount === 1 ? 'تقييم' : 'تقييمات'})</p>` : ''}
    ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(novelCoverAlt(novel.title))}" width="320" height="480">` : ''}
    <p>${escapeHtml(novel.summary || '')}</p>
    ${wikiEntries.length ? `<p><a href="/novel/${novel.id}/wikipedia">موسوعة الرواية</a>: ${wikiEntries.slice(0, 10).map((e) => `<a href="/novel/${novel.id}/wikipedia/${e.id}">${escapeHtml(e.name.trim())}</a>`).join('، ')}</p>` : ''}
    ${chapters.length ? `<h2>الفصول (${chapters.length})</h2>\n    <ol>\n${chapterLinks}\n    </ol>` : ''}
    <section>
      <h2>${escapeHtml(faq.question)}</h2>
      <p>${faqAnswer}</p>
    </section>
    ${novelLinksSection(`روايات أخرى نشرها ${author || novel.author?.userName || ''}`.trim(), related.byAuthor)}
    ${novelLinksSection('روايات مشابهة', related.similar)}
  </main>`,
  });
}

// ─── Chapter page ───

/**
 * What a chapter's «روايات مشابهة» is made from, as the reader gets it (ReaderSimilarNovels): { recommendations, works },
 * the answers of recommendationsPath(novel.id) and authorWorksPath(novel.author.id) (no request, and no works, for a
 * novel without an author id), the same requests the app sends. Kept at the edge for SIMILAR_CACHE_SECONDS per novel,
 * with only the fields chapterSimilarShelf and the page read. null when either couldn't be read: the page leaves the
 * block out, as the app does, and nothing is kept.
 */
async function chapterSimilarSource(env, ctx, novel) {
  const authorId = novel.author?.id ? String(novel.author.id) : '';
  const key = new Request(`${SIMILAR_CACHE_PREFIX}${encodeURIComponent(String(novel.id).toLowerCase())}/${encodeURIComponent(authorId.toLowerCase())}`);
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) {
    return hit.json();
  }
  const [recommendations, works] = await Promise.all([
    getJson(env, recommendationsPath(novel.id)),
    authorId ? getJson(env, authorWorksPath(authorId)) : { data: { items: [] } },
  ]);
  if (!Array.isArray(recommendations.data) || !works.data) {
    return null;
  }
  const items = works.data.items;
  const source = {
    recommendations: recommendations.data.map(similarFields),
    works: Array.isArray(items) ? items.map(similarFields) : [],
  };
  ctx.waitUntil(cache.put(key, Response.json(source, { headers: { 'Cache-Control': `public, max-age=${SIMILAR_CACHE_SECONDS}` } })));
  return source;
}

/** A novel of those answers with only what chapterSimilarShelf reads (readable, the ids) and the page shows. */
const similarFields = (novel) =>
  novel && typeof novel === 'object'
    ? { id: novel.id, slug: novel.slug, title: novel.title, chapterCount: novel.chapterCount, isDraft: novel.isDraft }
    : novel;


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

  const [chapterRes, chaptersRes, catalog, similarSource] = await Promise.all([
    getJson(env, `/api/novel/${novel.id}/chapter/${chapterId}`),
    getJson(env, `/api/novel/${novel.id}/chapter`),
    novelCatalog(env, ctx),
    chapterSimilarSource(env, ctx, novel),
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
  // «روايات مشابهة»: the three the reader shows at the chapter's end, from the same answers by the same rule
  // (chapterSimilarShelf); none when they couldn't be read (the page is then partial, so it is made again soon).
  const similar = similarSource ? chapterSimilarShelf({ ...similarSource, novel, chapterId }) : [];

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
    image: { url: shareImageUrl(novel.slug, novel.coverImageUrl), type: 'image/jpeg', width: 1200, height: 630, alt: novelCoverAlt(novel.title) },
    ogType: 'article',
    jsonLd: [jsonLd, breadcrumbs([{ name: novel.title, url: novelUrl }, { name: chapter.title, url }])],
    head: published ? `<meta property="article:published_time" content="${published}">` : '',
    partial: !chaptersRes.data || catalogPartial(catalog) || !similarSource,
    body: `
  ${siteHeader([{ name: novel.title, path: novelPathname }, { name: chapter.title }])}
  <main>
    <article>
    <h1>${escapeHtml(chapter.title)}</h1>
    <p>من ${novelWord(novel.title)}<a href="${novelPathname}">${escapeHtml(novel.title)}</a> بقلم ${authorPath ? `<a href="${authorPath}" rel="author">${escapeHtml(author)}</a>` : escapeHtml(author)}</p>
    ${text}
    </article>
    <nav>${pager}</nav>
    ${novelLinksSection('روايات مشابهة', similar)}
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
    <h1>${escapeHtml(wikiHeading(novel.title))}</h1>
    <p>شخصيات عالم ${novelWord(novel.title)}<a href="${novelPath(novel.slug)}">${escapeHtml(novel.title)}</a> وأماكنه وتفاصيله، كما كتبها مؤلفها.</p>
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
    <p>${section ? `${escapeHtml(section)} في ` : ''}موسوعة ${novelWord(novel.title)}<a href="${novelPathname}">${escapeHtml(novel.title)}</a></p>
    ${entity.role?.trim() ? `<p>الدور: ${escapeHtml(entity.role.trim())}</p>` : ''}
    ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(name)}">` : ''}
    ${shortDescription ? `<p><strong>${escapeHtml(shortDescription)}</strong></p>` : ''}
    ${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n    ')}
    ${attributes.length ? `<h2>السمات</h2>\n    <dl>\n${attributes.map(([key, value]) => `      <dt>${escapeHtml(key)}</dt><dd>${escapeHtml(attributeText(value))}</dd>`).join('\n')}\n    </dl>` : ''}
    ${articles.map((a) => `<section>\n      <h2>${escapeHtml(a.title || '')}</h2>\n      ${htmlToText(a.content).split('\n').filter(Boolean).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n      ')}\n    </section>`).join('\n    ')}
    ${relationships.length ? `<h2>العلاقات</h2>\n    <ul>\n${relationships.map((r) => `      <li><a href="${wikiPath}/${String(r.targetEntityId).toLowerCase()}">${escapeHtml(r.targetEntityName.trim())}</a>${String(r.reverseLabel ?? '').trim() ? `: ${escapeHtml(String(r.reverseLabel).trim())}` : ''}</li>`).join('\n')}\n    </ul>` : ''}
    ${gallery.length ? `<h2>معرض الصور</h2>\n    ${gallery.map((g, i) => `<img src="${escapeHtml(httpUrl(g.imageUrl))}" alt="${escapeHtml(g.caption || `${name} - صورة ${i + 1}`)}" loading="lazy">`).join('\n    ')}` : ''}
    </article>
    <p><a href="${wikiPath}">العودة إلى ${escapeHtml(wikiHeading(novel.title))}</a></p>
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

/** Site links (home, HEADER_GENRES) and the breadcrumb trail ({ name, path? }; the last item is the current page). */
function siteHeader(trail = []) {
  const crumbs = trail
    .map((item) => (item.path ? `<a href="${escapeHtml(item.path)}">${escapeHtml(item.name)}</a>` : `<span>${escapeHtml(item.name)}</span>`))
    .join(' › ');
  return `<header>
    <nav aria-label="سرد"><a href="/">سرد</a> | ${HEADER_GENRES.map((slug) => `<a href="${genrePath(slug)}">${escapeHtml(genrePhrase(slug))}</a>`).join(' | ')}</nav>
    ${crumbs ? `<nav aria-label="مسار التصفح"><a href="/">سرد</a> › ${crumbs}</nav>` : ''}
  </header>`;
}

/** A link to one of Sard's accounts (src/constants/social.js), named by its text. */
function socialLink(account, text) {
  return `<a href="${escapeHtml(account.url)}" target="${SOCIAL_LINK_TARGET}" rel="${SOCIAL_LINK_REL}">${escapeHtml(text)}</a>`;
}

/** The footer's «تابعنا» row: a link to each account, named «سرد على …», as the app's footer has it. */
function socialRow() {
  return `<p>${escapeHtml(SOCIAL_HEADING)}: ${SOCIAL_ACCOUNTS.map((a) => socialLink(a, socialLinkLabel(a))).join(' | ')}</p>`;
}

/** /about's line «تابع سرد على فيسبوك وإنستغرام وتيك توك.», each network a link, as the app's /about has it. */
function socialFollowParagraph() {
  return `<p>${socialFollowLine().map((part) => (typeof part === 'string' ? escapeHtml(part) : socialLink(part, part.name))).join('')}</p>`;
}

function siteFooter() {
  return `<footer>
    <nav aria-label="الأنواع">تصفح الروايات حسب النوع: ${GENRES.map((g) => `<a href="${genrePath(g.slug)}">${escapeHtml(translateGenre(g.name))}</a>`).join(' | ')}</nav>
    <p><a href="${COMPLETED_PAGE.PATH}">${escapeHtml(COMPLETED_PAGE.NAME)}</a> | <a href="${ANDROID_BETA_PATH}">${escapeHtml(ANDROID_BETA_NAME)}</a> | <a href="${ABOUT_PATH}">${escapeHtml(ABOUT_PAGE_NAME)}</a></p>
    <nav aria-label="للكتّاب">للكتّاب: ${WRITER_PAGES.map((page) => `<a href="${page.PATH}">${escapeHtml(page.HERO.label)}</a>`).join(' | ')}</nav>
    ${socialRow()}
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

/**
 * /sitemap.xml and its parts: the backend builds them (GET /api/seo/sitemap.xml, /api/seo/sitemap-{n}.xml, byte for byte
 * what buildSitemap makes, kept in its memory for an hour), so the worker passes its copy on. The worker builds the
 * sitemap itself when the backend has no whole copy for it: an API from before the backend's sitemap (404), a 503 while
 * the backend has none yet, an error or a timeout, or an answer that isn't a whole sitemap of this site.
 */
async function renderSitemap(env, ctx, part) {
  return (await apiSitemap(env, part)) || buildSitemap(env, ctx, part);
}

// A page address on another site (SITE has no regex characters but its dots).
const FOREIGN_LOC = new RegExp(`<loc>(?!${SITE.replace(/\./g, '\\.')}/)`);

/**
 * The backend's copy of the sitemap or of its part `part`, or null to build it here. Taken only whole: the XML
 * declaration, then a urlset (or, for /sitemap.xml, a sitemap index) that is closed at the end, with pages and all of
 * them on this site. Marked partial when the backend made it without all of its data, and kept at the edge no longer than the
 * backend says (five minutes for a partial copy or one it serves while it rebuilds).
 */
async function apiSitemap(env, part) {
  const path = `/api/seo/sitemap${part === undefined ? '' : `-${part}`}.xml`;
  try {
    const res = await fetch(`${env.API_URL}${path}`, {
      headers: { ...API_HEADERS, Accept: 'application/xml' },
      signal: AbortSignal.timeout(SITEMAP_API_TIMEOUT_MS),
    });
    if (res.status !== 200 || !/\bxml\b/i.test(res.headers.get('Content-Type') || '')) {
      console.warn(`Sitemap: ${path} answered ${res.status} ${res.headers.get('Content-Type') || ''}; building it here`);
      await res.body?.cancel();
      return null;
    }
    const body = await res.text();
    const kind = /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<(urlset|sitemapindex) /.exec(body)?.[1];
    if (!kind || (part !== undefined && kind !== 'urlset') || !body.endsWith(`</${kind}>`) ||
        !body.includes(`<loc>${SITE}/`) || FOREIGN_LOC.test(body)) {
      console.error(`Sitemap: ${path} is not a whole sitemap of ${SITE} (${body.length} characters); building it here`);
      return null;
    }
    const response = xml(body);
    response.headers.set(SITEMAP_SOURCE, 'api');
    const maxAge = /max-age=(\d+)/.exec(res.headers.get('Cache-Control') || '');
    if (maxAge) {
      response.headers.set('Cache-Control', `public, max-age=${maxAge[1]}`);
    }
    if (res.headers.get(PARTIAL) === '1') {
      response.headers.set(PARTIAL, '1');
    }
    return response;
  } catch (error) {
    console.warn(`Sitemap: ${path} failed (${error?.name || error}); building it here`);
    return null;
  }
}

// Everything a search engine should index: home pages, genres, novels (with their covers as image entries) and their
// chapters, the authors' profiles, the wiki pages with real content, the legal pages, the account deletion page, the
// Android app's production page and the writers' pages. The backend builds the same file byte for byte (apiSitemap):
// change both. An API from before the author/genre/wiki fields still gives novels and chapters,
// with the genres from the genre list. Pages that are noindex stay out (the leaderboard, help, contests, novels
// without chapters, near-duplicate copies and their chapters that point at the kept ones:
// docs/seo/indexing-decisions.md). The near-duplicates come from the novel list (novelCatalog), the covers from
// novelCovers; without them the sitemap lists every novel and chapter, or has no images, and is cached for five minutes.
async function buildSitemap(env, ctx, part) {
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
  response.headers.set(SITEMAP_SOURCE, 'worker');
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
    ...WRITER_PAGES.map((page) => ({ loc: `${SITE}${page.PATH}`, priority: '0.5' })),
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
      // updatedAt: when it was edited after it came out (sent for those chapters only). The chapter's own page changed,
      // nothing else did: the novel, its genres, its author and the home page keep going by lastModified.
      urls.push({ loc: `${novelLoc}/chapter/${chapter.id}`, lastmod: latest([chapter.lastModified, chapter.updatedAt]), priority: '0.6' });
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
  const lines = urls.map(({ loc, lastmod, priority, images = [] }) => {
    const modified = toIso(lastmod);
    return `  <url><loc>${escapeHtml(loc)}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ''}<priority>${priority}</priority>${images.map((image) => `<image:image><image:loc>${escapeHtml(image)}</image:loc></image:image>`).join('')}</url>`;
  });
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

// Control characters that authors' text sometimes carries (a NUL in one summary reached the home page) aren't valid in
// HTML text: they are dropped (tab, line feed and carriage return stay).
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

// Whether text has anything escapeHtml changes: most of it (every sitemap URL) has nothing, and skips the six passes.
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const NEEDS_ESCAPING = /[&<>"'\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function escapeHtml(text) {
  if (!text) return '';
  const value = String(text);
  if (!NEEDS_ESCAPING.test(value)) return value;
  return value
    .replace(CONTROL_CHARACTERS, '')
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
