// Unit tests for src/early/early.js (index.html's early script): npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guestHome } from "../pages/home/home-composition.js";
import { coverSources } from "../utils/cover-image.js";
import { HOME_EARLY_URLS, hasShell, picksLeadPreload, readerFont, signedIn, startEarly } from "./early.js";

const novel = (n) => ({
  id: `n${n}`,
  slug: `s${n}`,
  title: `رواية ${n}`,
  coverImageUrl: `https://pub-2da766ccb48c485895ae36b58be35142.r2.dev/novel-covers/00000000-0000-4000-8000-${String(n).padStart(12, "0")}/${"a".repeat(32)}/640.webp`,
});
const trending = Array.from({ length: 26 }, (_, i) => novel(i + 1));
const newArrivals = Array.from({ length: 12 }, (_, i) => novel(i + 101));

test("the early requests are the home's own (useGetRankings builds the same URLs)", () => {
  assert.deepEqual(HOME_EARLY_URLS, [
    "https://api-sareed.runasp.net/api/rankings/site-wide/Trending?PageSize=26&PageNumber=1",
    "https://api-sareed.runasp.net/api/rankings/site-wide/NewArrivals?PageSize=12&PageNumber=1",
  ]);
});

test("the shell's code is preloaded on every page with the shell, not in the reader or on a bare page", () => {
  // The wiki guide is on the standard layout since Phase 6B.
  for (const path of ["/", "/novel/abcde-رواية", "/genre/fantasy", "/leaderboard", "/login", "/dashboard/works", "/novel/x/supporters", "/metwekpeida", "/nothing-here"]) {
    assert.equal(hasShell(path), true, path);
  }
  for (const path of ["/novel/abcde-رواية/chapter/8d2e4f6a-1b3c", "/novel/a/chapter/b/", "/__ui"]) {
    assert.equal(hasShell(path), false, path);
  }
});

test("hasShell agrees with every route's layout in routes.jsx and AppRouter's shell layouts", () => {
  const router = readFileSync(new URL("../components/common/AppRouter.jsx", import.meta.url), "utf8");
  const layouts = router.match(/const SHELL_LAYOUTS = new Set\(\[([^\]]*)\]\)/);
  assert.ok(layouts, "AppRouter.jsx declares SHELL_LAYOUTS");
  const shellLayouts = new Set(layouts[1].match(/"(\w+)"/g).map((name) => name.slice(1, -1)));
  const routes = readFileSync(new URL("../utils/routes.jsx", import.meta.url), "utf8");
  const pairs = [...routes.matchAll(/url:\s*"([^"]+)",\s*layout:\s*"(\w+)"/g)];
  assert.ok(pairs.length > 30, `found ${pairs.length} routes`);
  for (const [, url, layout] of pairs) {
    if (url === "*") continue;
    const path = url.replace(/:\w+/g, "p1");
    assert.equal(hasShell(path), shellLayouts.has(layout), `${url} (${layout})`);
  }
});

test("a signed-in visitor is told by the auth cookie", () => {
  assert.equal(signedIn("a=1; sard-auth-token=xyz; b=2"), true);
  assert.equal(signedIn("sard-auth-token=xyz"), true);
  assert.equal(signedIn("not-sard-auth-token=xyz; theme=dark"), false);
  assert.equal(signedIn(""), false);
});

test("the preloaded cover is the guest picks' first, with the mosaic's sizes", () => {
  const day = 20800;
  const lead = guestHome({ trending, newArrivals, day }).picks[0];
  const preload = picksLeadPreload(trending, newArrivals, day);
  assert.deepEqual(preload, { srcset: coverSources(lead.coverImageUrl).srcSet, sizes: "(min-width:1024px) 300px, 50vw" });
  assert.equal(picksLeadPreload([], [], day), null);
});

test("index.html carries the marker the build replaces with the script", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("<script>/*sard:early*/</script>"));
});

// Phase 1C: the chapter reader's early work.

const fakeDocument = (cookie = "") => {
  const links = [];
  return {
    links,
    cookie,
    head: { appendChild: (link) => links.push(link) },
    createElement: () => ({ setAttribute() {} }),
  };
};
const memory = (entries) => ({ getItem: (key) => (key in entries ? entries[key] : null) });

test("the reading face she chose: the reader's settings, else the old reader's key, else Naskh", () => {
  assert.equal(readerFont(memory({})), "naskh");
  assert.equal(readerFont(memory({ "sard-reader": JSON.stringify({ font: "amiri" }) })), "amiri");
  assert.equal(readerFont(memory({ readerFontFamily: "cairo" })), "naskh");
  assert.equal(readerFont(memory({ readerFontFamily: "tajawal" })), "tajawal");
  assert.equal(readerFont(memory({ "sard-reader": "{broken" })), "naskh");
});

test("on a chapter: the reader's chunk, its style sheets, the Naskh face and the novel request; not the shell's", () => {
  const fetched = [];
  const win = {
    location: { pathname: "/novel/3f9a2-%D8%B8%D9%84/chapter/8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f2" },
    localStorage: memory({}),
    fetch: (url) => {
      fetched.push(url);
      return new Promise(() => {});
    },
  };
  const doc = fakeDocument();
  startEarly({
    win,
    doc,
    shellChunks: ["/assets/shell.js"],
    homeChunks: ["/assets/home.js"],
    reader: { chunks: ["/assets/ReaderPage.js"], styles: ["/assets/ReaderPage.css"], fonts: ["/assets/naskh-400.woff2"] },
    day: 1,
  });
  assert.deepEqual(
    doc.links.map((link) => [link.rel, link.href, link.as ?? null, link.crossOrigin]),
    [
      ["modulepreload", "/assets/ReaderPage.js", null, ""],
      ["stylesheet", "/assets/ReaderPage.css", null, ""],
      ["preload", "/assets/naskh-400.woff2", "font", ""],
    ]
  );
  assert.deepEqual(fetched, ["https://api-sareed.runasp.net/api/novel/3f9a2-%D8%B8%D9%84"]);
});

test("a reader in Amiri gets no Naskh preload", () => {
  const win = {
    location: { pathname: "/novel/x/chapter/8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f2" },
    localStorage: memory({ "sard-reader": JSON.stringify({ font: "amiri" }) }),
    fetch: () => new Promise(() => {}),
  };
  const doc = fakeDocument();
  startEarly({ win, doc, shellChunks: [], homeChunks: [], reader: { chunks: [], styles: [], fonts: ["/assets/naskh-400.woff2"] }, day: 1 });
  assert.equal(doc.links.length, 0);
});
