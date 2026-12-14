// Unit tests for src/early/early.js (index.html's early script): npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guestHome } from "../pages/home/home-composition.js";
import { coverSources } from "../utils/cover-image.js";
import { HOME_EARLY_URLS, hasShell, picksLeadPreload, signedIn } from "./early.js";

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
  for (const path of ["/", "/novel/abcde-رواية", "/genre/fantasy", "/leaderboard", "/login", "/dashboard/works", "/novel/x/supporters", "/nothing-here"]) {
    assert.equal(hasShell(path), true, path);
  }
  for (const path of ["/novel/abcde-رواية/chapter/8d2e4f6a-1b3c", "/novel/a/chapter/b/", "/metwekpeida"]) {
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
