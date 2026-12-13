// P3-6 (docs/seo/audit-actions.md): a page the worker renders, asked for with a trailing slash, is one 301 to its
// address without it, query kept, for every visitor (http included). For crawlers the hop goes straight to where the
// page really is: a renamed novel's current slug, a 404 for a page that doesn't exist. The legacy redirects keep their
// single hop, and app pages and other paths are left alone.
import test from "node:test";
import assert from "node:assert/strict";
import { BROWSER, NOVELS, SITE, call, fakeApi, novelUrl } from "./helpers/fake-api.mjs";
import worker from "../seo-worker.js";

const { revolution } = NOVELS;
const chapter = revolution.chapters[0].id;
const WIKI_ENTRY = {
  id: "e1e1e1e1-0000-4000-8000-000000000001", novelId: revolution.id, name: "سالم", shortDescription: "بطل الرواية.",
  description: "", createdAt: "2026-11-01T10:00:00",
};
const novels = () => [{ ...revolution, wiki: [WIKI_ENTRY] }, ...Object.values(NOVELS).filter((n) => n !== revolution)];

const PAGES = [
  ["/genre/fantasy/", "/genre/fantasy"],
  ["/genre/fantasy//", "/genre/fantasy"],
  ["/android/", "/android"],
  ["/Android/", "/android"],
  ["/privacy/", "/privacy"],
  ["/terms/", "/terms"],
  ["/guidelines/", "/guidelines"],
  ["/delete-account/", "/delete-account"],
  [`${novelUrl(revolution)}/`, novelUrl(revolution)],
  [`${novelUrl(revolution, chapter)}/`, novelUrl(revolution, chapter)],
  ["/profile/Writer_A/", "/profile/Writer_A"],
  [`/novel/${revolution.id}/wikipedia/`, `/novel/${revolution.id}/wikipedia`],
  [`/novel/${revolution.id}/wikipedia/${WIKI_ENTRY.id}/`, `/novel/${revolution.id}/wikipedia/${WIKI_ENTRY.id}`],
];

test("every page with a trailing slash is one 301 to the address without it, query kept, for crawlers and people", async () => {
  const api = fakeApi(novels());
  try {
    for (const userAgent of [undefined, BROWSER]) {
      for (const method of ["GET", "HEAD"]) {
        for (const [from, to] of PAGES) {
          for (const query of ["", "?utm_source=x&ref=y"]) {
            const response = await call(`${from}${query}`, { userAgent, method });
            const who = `${method} ${from}${query} as ${userAgent ? "a browser" : "Googlebot"}`;
            assert.equal(response.status, 301, who);
            assert.equal(response.headers.get("Location"), `${SITE}${to}${query}`, who);
            // The target is the page itself: no second hop.
            assert.equal((await call(`${to}${query}`, { userAgent, method })).status, 200, `${who} -> ${to}`);
          }
        }
      }
    }
  } finally { api.restore(); }
});

test("http with a trailing slash is still one hop, straight to the https address without it", async () => {
  const api = fakeApi(novels());
  try {
    for (const userAgent of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", BROWSER]) {
      for (const [from, to] of [["/genre/fantasy/?utm_source=x", "/genre/fantasy?utm_source=x"], [`${novelUrl(revolution)}/`, novelUrl(revolution)], ["/android/", "/android"]]) {
        const response = await worker.fetch(
          new Request(`http://www.sardnovels.com${from}`, { headers: { "User-Agent": userAgent } }),
          { API_URL: "https://api.test" },
          { waitUntil() {} },
        );
        assert.equal(response.status, 301, from);
        assert.equal(response.headers.get("Location"), `${SITE}${to}`, from);
      }
    }
  } finally { api.restore(); }
});

test("crawlers: a renamed novel's old slug with a slash is one 301 to the current slug; a missing page is a 404", async () => {
  const api = fakeApi(novels());
  try {
    const old = encodeURIComponent("5a837-العالم-المظلم");
    for (const [from, to] of [[`/novel/${old}/?ref=x`, `${novelUrl(revolution)}?ref=x`], [`/novel/${old}/chapter/${chapter}/`, novelUrl(revolution, chapter)]]) {
      const response = await call(from);
      assert.equal(response.status, 301, from);
      assert.equal(response.headers.get("Location"), `${SITE}${to}`, from);
    }
    for (const missing of ["/novel/00000-missing/", "/genre/unknown-genre/", "/profile/nobody/", `${novelUrl(revolution)}/chapter/not-a-guid/`]) {
      const response = await call(missing);
      assert.equal(response.status, 404, missing);
      assert.equal(response.headers.get("X-Robots-Tag"), "noindex", missing);
    }
    // People get the plain 301 (no API call); the app answers the page without the slash.
    api.clear();
    const person = await call(`/novel/${old}/`, { userAgent: BROWSER });
    assert.equal(person.status, 301);
    assert.equal(person.headers.get("Location"), `${SITE}/novel/${old}`);
    assert.deepEqual(api.apiRequests(), []);
  } finally { api.restore(); }
});

test("the crawler's next request, for the address without the slash, comes from the edge cache", async () => {
  const api = fakeApi(novels());
  try {
    assert.equal((await call(`${novelUrl(revolution)}/`)).status, 301);
    api.clear();
    const page = await call(novelUrl(revolution));
    assert.equal(page.status, 200);
    assert.deepEqual(api.apiRequests(), []);
  } finally { api.restore(); }
});

test("legacy redirects keep their single hop; app pages and other paths are not redirected", async () => {
  const api = fakeApi(novels());
  try {
    for (const [from, to] of [["/about/", "/about"], ["/about/?a=1", "/about?a=1"], ["/home/", "/"], ["/home", "/"]]) {
      for (const userAgent of [undefined, BROWSER]) {
        const response = await call(from, { userAgent });
        assert.equal(response.status, 301, from);
        assert.equal(response.headers.get("Location"), `${SITE}${to}`, from);
      }
    }
    for (const path of [`${novelUrl(revolution)}/leaderboard/`, `${novelUrl(revolution)}/supporters/`, "/genre/", "/novel/", "/profile/x/list/1/"]) {
      const response = await call(path);
      assert.equal(response.status, 200, path);
      assert.equal(await response.text(), "React app", path);
    }
    // The home page and the sitemap are not touched.
    assert.equal((await call("/")).status, 200);
    assert.equal((await call("/sitemap.xml")).status, 200);
  } finally { api.restore(); }
});
