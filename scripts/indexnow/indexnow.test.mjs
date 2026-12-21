import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  HOST,
  KEY,
  KEY_LOCATION,
  MAX_URLS_PER_POST,
  SITE,
  accepted,
  diffSitemaps,
  fromState,
  parseSitemap,
  submissionBodies,
  toState,
  unusualChange,
  urlsToSend,
} from './indexnow.mjs';

// The worker's sitemap as it is served (cloudflare-worker/seo-worker.js): a page, a page without lastmod, a novel
// with its cover (whose <image:loc> must not be read as the page), an escaped query string.
const NOVEL = `${SITE}/novel/14f16-%D8%A7%D9%84%D8%B1%D8%A7%D8%AC%D9%84`;
const URLSET = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url><loc>${SITE}/</loc><lastmod>2026-12-20T16:28:33.096Z</lastmod><priority>1.0</priority></url>
  <url><loc>${SITE}/about</loc><priority>0.5</priority></url>
  <url><loc>${NOVEL}</loc><lastmod>2026-12-20T08:19:32.948Z</lastmod><priority>0.8</priority><image:image><image:loc>${SITE}/cdn/covers/x.jpg</image:loc><image:title>رواية</image:title></image:image></url>
  <url><loc>${SITE}/genre/fantasy?page=2&amp;sort=new</loc><lastmod>2026-12-20T10:45:48.557Z</lastmod></url>
</urlset>`;

const map = (entries) => new Map(entries);

test('parseSitemap reads each page and its lastmod, not the cover addresses', () => {
  const { urls, parts } = parseSitemap(URLSET);
  assert.equal(parts, undefined);
  assert.deepEqual([...urls], [
    [`${SITE}/`, '2026-12-20T16:28:33.096Z'],
    [`${SITE}/about`, null],
    [NOVEL, '2026-12-20T08:19:32.948Z'],
    [`${SITE}/genre/fantasy?page=2&sort=new`, '2026-12-20T10:45:48.557Z'],
  ]);
});

test('parseSitemap returns the parts of a sitemap index', () => {
  const index = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${SITE}/sitemap-1.xml</loc><lastmod>2026-12-20T16:28:33.096Z</lastmod></sitemap>
  <sitemap><loc>${SITE}/sitemap-2.xml</loc></sitemap>
</sitemapindex>`;
  assert.deepEqual(parseSitemap(index), { parts: [`${SITE}/sitemap-1.xml`, `${SITE}/sitemap-2.xml`] });
});

test('parseSitemap refuses what is not a sitemap with pages', () => {
  // Pages answers an unknown path with the app's HTML; an empty urlset would make the next run see every page as new.
  assert.throws(() => parseSitemap('<!doctype html><html lang="ar"><body></body></html>'), /not a sitemap/);
  assert.throws(() => parseSitemap('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'), /without URLs/);
  assert.throws(() => parseSitemap('<sitemapindex></sitemapindex>'), /without parts/);
});

test('diffSitemaps finds new pages, moved lastmods and removed pages, and ignores the rest', () => {
  const previous = map([
    ['a', '1'],
    ['b', '1'],
    ['c', null],
    ['gone', '1'],
  ]);
  const current = map([
    ['a', '1'],
    ['b', '2'],
    ['c', null],
    ['new', '1'],
  ]);
  assert.deepEqual(diffSitemaps(previous, current), { added: ['new'], changed: ['b'], removed: ['gone'] });
  assert.deepEqual(diffSitemaps(current, current), { added: [], changed: [], removed: [] });
});

test('unusualChange lets an ordinary hour and a whole new novel through', () => {
  const none = { added: [], changed: [], removed: [] };
  assert.equal(unusualChange({ ...none, added: Array(12), changed: Array(3), removed: Array(2) }, 2142, 2152), null);
  // A writer posting 400 chapters at once is real news, not a broken sitemap.
  assert.equal(unusualChange({ ...none, added: Array(400), changed: Array(2) }, 2142, 2542), null);
  // Small sites use the minimums, so a few pages are never "too many".
  assert.equal(unusualChange({ added: Array(500), changed: Array(200), removed: Array(50) }, 10, 460), null);
});

test('unusualChange stops a sitemap that lost pages, moved many dates or looks entirely new', () => {
  const none = { added: [], changed: [], removed: [] };
  // The limits are "more than": 5% of 2,142 is 108 pages removed, 10% is 215 dates, half of 2,142 is 1,071 new pages.
  assert.equal(unusualChange({ ...none, removed: Array(108) }, 2142, 2034), null);
  assert.match(unusualChange({ ...none, removed: Array(109) }, 2142, 2033), /109 of 2142 pages left the sitemap/);
  assert.equal(unusualChange({ ...none, changed: Array(215) }, 2142, 2142), null);
  assert.match(unusualChange({ ...none, changed: Array(216) }, 2142, 2142), /216 of 2142 pages changed lastmod/);
  assert.equal(unusualChange({ ...none, added: Array(1071) }, 1071, 2142), null);
  assert.match(unusualChange({ ...none, added: Array(1072) }, 1070, 2142), /1072 of 2142 pages are new/);
  const both = unusualChange({ added: [], changed: Array(300), removed: Array(300) }, 2142, 1842);
  assert.match(both, /left the sitemap.*changed lastmod/);
});

test('urlsToSend sends each page once and only pages of the site', () => {
  const url = `${SITE}/novel/x`;
  assert.deepEqual(urlsToSend({ added: [url], changed: [url], removed: [`${SITE}/old`] }), [url, `${SITE}/old`]);
  assert.throws(() => urlsToSend({ added: ['https://sardnovels.com/x'], changed: [], removed: [] }), /not on/);
  assert.throws(() => urlsToSend({ added: [`${SITE}.evil.com/x`], changed: [], removed: [] }), /not on/);
});

test('submissionBodies follow the protocol and split at 10,000 URLs', () => {
  const urls = Array.from({ length: MAX_URLS_PER_POST + 1 }, (_, i) => `${SITE}/novel/${i}`);
  const bodies = submissionBodies(urls);
  assert.equal(bodies.length, 2);
  assert.deepEqual(Object.keys(bodies[0]), ['host', 'key', 'keyLocation', 'urlList']);
  assert.equal(bodies[0].host, HOST);
  assert.equal(bodies[0].urlList.length, MAX_URLS_PER_POST);
  assert.deepEqual(bodies[1].urlList, [urls.at(-1)]);
  assert.deepEqual(submissionBodies([]), []);
});

test('the key follows the protocol and public/<key>.txt holds exactly it', () => {
  assert.match(KEY, /^[A-Za-z0-9-]{8,128}$/);
  assert.equal(KEY_LOCATION, `${SITE}/${KEY}.txt`);
  const file = readFileSync(new URL(`../../public/${KEY}.txt`, import.meta.url), 'utf8');
  assert.equal(file, KEY);
});

test('the saved copy round-trips, and a damaged one is refused', () => {
  const urls = map([
    [`${SITE}/`, '2026-12-20T16:28:33.096Z'],
    [`${SITE}/about`, null],
  ]);
  const state = JSON.parse(JSON.stringify(toState(urls, '2026-12-21T04:00:00.000Z')));
  assert.equal(state.savedAt, '2026-12-21T04:00:00.000Z');
  assert.deepEqual(fromState(state), urls);
  assert.throws(() => fromState({}), /expected shape/);
  assert.throws(() => fromState(null), /expected shape/);
});

test('only 200 and 202 count as received', () => {
  assert.ok(accepted(200));
  assert.ok(accepted(202));
  for (const status of [400, 403, 422, 429, 500]) {
    assert.equal(accepted(status), false);
  }
});
