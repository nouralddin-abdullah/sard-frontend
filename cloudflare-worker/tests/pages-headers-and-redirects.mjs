// public/_headers and public/_redirects (Cloudflare Pages) and the worker's routes: private pages are noindex, public
// content pages never are, "/" with a query string gets its canonical, /explore has one 301. Matching follows Pages'
// rules, checked with `wrangler pages dev`: a rule matches the path whatever the query string, "*" matches any
// characters (none too), ":name" one path segment, and every matching rule adds its headers.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const headersFile = await read("../../public/_headers");
const redirectsFile = await read("../../public/_redirects");
const wrangler = await read("../wrangler.toml");
const appRoutes = await read("../../src/utils/routes.jsx");

/**
 * routes.jsx without its dev-only blocks: `if (import.meta.env.DEV) { ... }` (Vite replaces the condition with false in
 * a production build, so those routes, such as the /__ui style guide, never reach the site).
 */
function withoutDevOnlyBlocks(source) {
  let out = source;
  for (let start = out.indexOf("if (import.meta.env.DEV)"); start >= 0; start = out.indexOf("if (import.meta.env.DEV)")) {
    let depth = 0;
    let end = out.indexOf("{", start);
    for (; end < out.length; end += 1) {
      if (out[end] === "{") depth += 1;
      if (out[end] === "}" && --depth === 0) break;
    }
    out = out.slice(0, start) + out.slice(end + 1);
  }
  return out;
}
const productionRoutes = withoutDevOnlyBlocks(appRoutes);

const pattern = (path) =>
  new RegExp(`^${path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/:[A-Za-z]\w*/g, "[^/]+")}$`);

/** The _headers rules: [{ path, regex, headers: { name: value } }]. */
function parseHeaders(text) {
  const rules = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (/^\s/.test(line)) {
      const [, name, value] = line.trim().match(/^([^:]+):\s*(.*)$/);
      rules.at(-1).headers[name.toLowerCase()] = value;
    } else {
      rules.push({ path: line.trim(), regex: pattern(line.trim()), headers: {} });
    }
  }
  return rules;
}

const RULES = parseHeaders(headersFile);

/** The headers Pages adds for a request path (values of repeated headers joined with ", ", as Pages does). */
function headersFor(path) {
  const pathname = new URL(path, "https://www.sardnovels.com").pathname;
  const out = {};
  for (const rule of RULES.filter((r) => r.regex.test(pathname))) {
    for (const [name, value] of Object.entries(rule.headers)) out[name] = out[name] ? `${out[name]}, ${value}` : value;
  }
  return out;
}

const PUBLIC = [
  "/", "/?utm_source=x", "/about", "/android", "/privacy", "/terms", "/guidelines", "/delete-account",
  "/novel/abcde-%D8%B1%D9%88%D8%A7%D9%8A%D8%A9", "/novel/abcde-x/", "/novel/abcde-x/chapter/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  "/novel/11111111-2222-4333-8444-555555555555/wikipedia", "/novel/11111111-2222-4333-8444-555555555555/wikipedia/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  "/genre/fantasy", "/genre/fantasy?page=2", "/login", "/login?redirect=/library", "/register", "/profile/writer", "/profile/writer?tab=my-works", "/authorsbenefits", "/earnings",
  "/sitemap.xml", "/robots.txt", "/llms.txt", "/api/og/novel/abcde-x", "/og-default.jpg", "/app-screens/hero-1600.webp", "/assets/index.js",
];

const NOINDEX = [
  "/forgot-password", "/change-password", "/auth/success", "/auth/error",
  "/settings", "/notifications", "/library", "/dashboard/works", "/dashboard/works/1/edit", "/dashboard/works/1/chapters/new",
  "/novel/create", "/novel/abcde-x/leaderboard", "/novel/11111111-2222-4333-8444-555555555555/wikipedia/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/edit",
  "/search", "/search?q=%D8%B3%D8%B1%D8%AF", "/novel/abcde-x/supporters", "/reading-list/1", "/profile/writer/list/1",
  "/leaderboard", "/help", "/help/article/setup-profile", "/contests/im-special", "/contests/judging-criteria", "/metwekpeida",
];

test("private, account and not-worth-indexing pages get X-Robots-Tag noindex", () => {
  for (const path of NOINDEX) {
    const robots = headersFor(path)["x-robots-tag"];
    assert.ok(robots && robots.split(",")[0].trim() === "noindex", `${path}: ${robots}`);
  }
});

test("public content pages, files and the worker's pages get no X-Robots-Tag", () => {
  for (const path of PUBLIC) {
    assert.equal(headersFor(path)["x-robots-tag"], undefined, path);
  }
});

test("only the home page gets a canonical Link header, whatever its query string", () => {
  for (const path of ["/", "/?utm_source=seo-check", "/?ref=x&fbclid=y"]) {
    assert.equal(headersFor(path).link, '<https://www.sardnovels.com/>; rel="canonical"', path);
  }
  for (const path of [...PUBLIC.filter((p) => !p.startsWith("/?") && p !== "/"), ...NOINDEX]) {
    assert.equal(headersFor(path).link, undefined, path);
  }
});

test("no _headers rule is a prefix that also catches a public page (e.g. /auth* would catch /authorsbenefits)", () => {
  for (const rule of RULES) {
    assert.notEqual(rule.path, "/auth*");
    assert.notEqual(rule.path, "/*");
  }
});

test("every app route has a decision: indexable, redirected, or noindex in public/_headers", () => {
  // The app's routes (src/utils/routes.jsx). A new route fails this test until it is added to one of these lists (and,
  // when it is indexable, to the worker if crawlers need its HTML): docs/seo/indexing-decisions.md.
  const INDEXABLE = new Set([
    "HOME_PATH", "ABOUT_PATH", "/authorsbenefits", "/profile/:username", "/delete-account", "/privacy", "/terms", "/guidelines",
    "/android", "/login", "/register", "/novel/:novelSlug", "/novel/:novelId/wikipedia", "/novel/:novelId/wikipedia/:entityId",
    "/novel/:novelSlug/chapter/:chapterId", "/genre/:genreSlug", "/earnings",
  ]);
  const REDIRECTED = new Set(["/home", "/home/", "/about/"]);
  const NOT_FOUND = new Set(["*"]);
  // Dev-only routes (inside `if (import.meta.env.DEV)`) are not in production builds and need no decision.
  const routes = [...productionRoutes.matchAll(/url:\s*(?:"([^"]+)"|([A-Z_]+))/g)].map((m) => m[1] ?? m[2]);
  assert.ok(routes.length > 40, "routes.jsx was read");
  for (const route of routes) {
    if (INDEXABLE.has(route) || REDIRECTED.has(route) || NOT_FOUND.has(route)) continue;
    const sample = route.replace(/:[A-Za-z]\w*/g, "sample");
    const robots = headersFor(sample)["x-robots-tag"];
    assert.ok(robots?.startsWith("noindex"), `${route} has no indexing decision (not indexable, not noindex in public/_headers)`);
  }
});

test("/explore has one 301 to the catalogue page; the legacy redirects stay", () => {
  const lines = redirectsFile.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  assert.deepEqual(lines, ["/home / 301", "/home/ / 301", "/about/ /about 301", "/explore /search 301", "/explore/ /search 301"]);
  assert.ok(appRoutes.includes('url: "/search"'), "/search is still an app route");
  assert.equal(appRoutes.includes('"/explore"'), false, "/explore became a route again: drop its redirect");
});

test("the worker routes /delete-account and never the whole site", () => {
  assert.ok(wrangler.includes('pattern = "www.sardnovels.com/delete-account*"'));
  assert.ok(wrangler.includes('pattern = "www.sardnovels.com/"'));
  assert.equal(/pattern = "[^"]*\/\*"\s*\n\s*zone_name/.test(wrangler.replace(/www\.sardnovels\.com\/(genre|profile|novel|api\/og|cdn\/covers)\/\*/g, "")), false);
});

test("dev-only routes are skipped: the /__ui style guide is not a production route", () => {
  assert.ok(appRoutes.includes("import.meta.env.DEV") ? !productionRoutes.includes('"/__ui"') : true);
  assert.equal(withoutDevOnlyBlocks('a\nif (import.meta.env.DEV) {\n  const x = { y: 1 };\n  routes.splice(0, 0, { url: "/__dev" });\n}\nb'), "a\n\nb");
});
