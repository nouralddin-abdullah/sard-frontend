// P1-2 (docs/seo/audit-actions.md): a renamed novel's old address (and its chapters') is one 301 to the current one
// for crawlers. The slug's first five characters are the novel's id's, so the old slug's prefix finds the novel in the
// cached novel list; the current slug comes from the API by id.
import test from "node:test";
import assert from "node:assert/strict";
import { BROWSER, NOVELS, SITE, call, fakeApi, novelUrl } from "./helpers/fake-api.mjs";

const all = Object.values(NOVELS);
const { revolution } = NOVELS;
const chapterId = revolution.chapters[0].id;
const current = `${SITE}${novelUrl(revolution)}`;

test("an old slug of a renamed novel is one 301 to its current address, query kept", async () => {
  const api = fakeApi(all);
  try {
    for (const [old, query] of [["5a837-العالم-المظلم", ""], ["5a837-العالم-المظلم", "?ref=whatsapp&x=1"], ["5A837-old-latin-slug", ""], ["5a837-", ""]]) {
      const response = await call(`/novel/${encodeURIComponent(old)}${query}`);
      assert.equal(response.status, 301, old);
      assert.equal(response.headers.get("Location"), `${current}${query}`, old);
      assert.equal(response.headers.get("X-Rendered-By"), "Cloudflare-Worker");
    }
    // The trailing-slash form too (the worker's novel route accepts it).
    const slash = await call(`/novel/${encodeURIComponent("5a837-العالم-المظلم")}/`);
    assert.equal(slash.status, 301);
    assert.equal(slash.headers.get("Location"), current);
  } finally { api.restore(); }
});

test("a chapter under an old slug is one 301 to the same chapter under the current slug (lower-case id)", async () => {
  const api = fakeApi(all);
  try {
    const old = encodeURIComponent("5a837-العالم-المظلم");
    for (const id of [chapterId, chapterId.toUpperCase()]) {
      const response = await call(`/novel/${old}/chapter/${id}?utm_source=x`);
      assert.equal(response.status, 301);
      assert.equal(response.headers.get("Location"), `${current}/chapter/${chapterId}?utm_source=x`);
    }
    // A chapter the novel doesn't have: a 404, not a redirect to a page that doesn't exist.
    const missing = await call(`/novel/${old}/chapter/00000000-0000-4000-8000-000000000000`);
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("X-Robots-Tag"), "noindex");
  } finally { api.restore(); }
});

test("no redirect when the prefix matches no novel, several novels, a draft, or the API's own slug", async () => {
  const api = fakeApi(all);
  try {
    for (const path of [
      "/novel/00000-unknown", // no novel with that prefix
      `/novel/${encodeURIComponent("c1c1c-قديمة")}`, // two novels share the prefix c1c1c
      `/novel/${encodeURIComponent("c1c1c-قديمة")}/chapter/${NOVELS.collisionOne.chapters[0].id}`,
      `/novel/${encodeURIComponent("dddd0-مسودة-قديمة")}`, // only a draft has it
      novelUrl(NOVELS.unreachable), // the API can't find its own slug: never a 301 to the same address
      "/novel/5a837", // no "-" after the five characters
      "/novel/5a83g-x", // not hex
      `/novel/${"x".repeat(300)}`,
    ]) {
      const response = await call(path);
      assert.equal(response.status, 404, path);
      assert.equal(response.headers.get("X-Robots-Tag"), "noindex", path);
    }
  } finally { api.restore(); }
});

test("current slugs still render without looking at the novel list for the redirect", async () => {
  const api = fakeApi(all);
  try {
    const response = await call(novelUrl(revolution));
    assert.equal(response.status, 200);
    assert.equal(api.apiRequests().some((r) => r.startsWith("/api/novel/by-id/")), false);
  } finally { api.restore(); }
});

test("the novel list is read once and kept at the edge, not per request", async () => {
  const api = fakeApi(all);
  try {
    await call(`/novel/${encodeURIComponent("5a837-العالم-المظلم")}`);
    await call(`/novel/${encodeURIComponent("5a837-عنوان-آخر")}/chapter/${chapterId}`);
    await call(novelUrl(NOVELS.fantasy));
    const lists = api.apiRequests().filter((r) => r.startsWith("/api/novel?") || r === "/api/seo/sitemap");
    assert.deepEqual(lists.sort(), ["/api/novel?pageNumber=1&pageSize=1000", "/api/seo/sitemap"]);
  } finally { api.restore(); }
});

test("people get the app at an old slug, with no API call (the app's own lookup is still to do: spa-followups.md §5a)", async () => {
  const api = fakeApi(all);
  try {
    const response = await call(`/novel/${encodeURIComponent("5a837-العالم-المظلم")}`, { userAgent: BROWSER });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "React app");
    assert.deepEqual(api.apiRequests(), []);
  } finally { api.restore(); }
});

test("the API failing on the way is not a 404: the request goes to the app; a real 404 stays a 404", async () => {
  const old = `/novel/${encodeURIComponent("5a837-العالم-المظلم")}`;
  const cases = [
    // No novel list (no catalog).
    [(path) => (path === "/api/novel" ? 0 : undefined), old, "app"],
    [(path) => (path === "/api/novel" ? 503 : undefined), old, "app"],
    // The current novel by id: no answer, a 5xx, a rate limit; a real 404 (e.g. a draft now).
    [(path) => (path.startsWith("/api/novel/by-id/") ? 0 : undefined), old, "app"],
    [(path) => (path.startsWith("/api/novel/by-id/") ? 502 : undefined), old, "app"],
    [(path) => (path.startsWith("/api/novel/by-id/") ? 429 : undefined), old, "app"],
    [(path) => (path.startsWith("/api/novel/by-id/") ? 404 : undefined), old, 404],
    // The chapter check: a 5xx; a real 404.
    [(path) => (path === `/api/novel/${revolution.id}/chapter/${chapterId}` ? 500 : undefined), `${old}/chapter/${chapterId}`, "app"],
    [(path) => (path === `/api/novel/${revolution.id}/chapter/${chapterId}` ? 404 : undefined), `${old}/chapter/${chapterId}`, 404],
  ];
  for (const [fail, path, expected] of cases) {
    const api = fakeApi(all, { fail });
    try {
      const response = await call(path);
      if (expected === "app") {
        assert.equal(response.status, 200, `${fail} ${path}`);
        assert.equal(await response.text(), "React app", `${fail} ${path}`);
      } else {
        assert.equal(response.status, expected, `${fail} ${path}`);
        assert.equal(response.headers.get("X-Robots-Tag"), "noindex");
      }
    } finally { api.restore(); }
  }
});

test("an old slug's share image is the current novel's image, without a redirect; an unknown slug stays a 404", async () => {
  const cover = `https://pub.r2.test/novel-covers/${revolution.id}/0123456789abcdef0123456789abcdef/512.webp`;
  const api = fakeApi(all.map((n) => (n === revolution ? { ...n, coverImageUrl: cover } : n)));
  try {
    const response = await call(`/api/og/novel/${encodeURIComponent("5a837-العالم-المظلم")}?v=old`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Type"), "image/jpeg");
    assert.ok(api.requests.includes(`/novel-covers/${revolution.id}/0123456789abcdef0123456789abcdef/og.jpg`));
    const unknown = await call("/api/og/novel/00000-unknown");
    assert.equal(unknown.status, 404);
  } finally { api.restore(); }
});
