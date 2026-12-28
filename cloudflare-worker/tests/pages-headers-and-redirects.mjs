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
  "/genre/fantasy", "/genre/fantasy?page=2", "/login", "/login?redirect=/library", "/register", "/profile/writer", "/profile/writer?tab=my-works", "/authorsbenefits", "/earnings", "/completed",
  "/sitemap.xml", "/robots.txt", "/llms.txt", "/api/og/novel/abcde-x", "/og-default.jpg", "/app-screens/hero-1600.webp", "/assets/index.js",
];

const NOINDEX = [
  "/forgot-password", "/change-password", "/auth/success", "/auth/error",
  "/settings", "/notifications", "/library", "/badges", "/frames", "/dashboard/works", "/dashboard/works/1/edit", "/dashboard/works/1/chapters/new",
  "/novel/create", "/novel/abcde-x/leaderboard", "/novel/11111111-2222-4333-8444-555555555555/wikipedia/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/edit",
  "/search", "/search?q=%D8%B3%D8%B1%D8%AF", "/novel/abcde-x/supporters", "/reading-list/1", "/profile/writer/list/1", "/profile/writer/badges",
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

// Routes without a rewrite on purpose: Pages answers them 404 with the shell, as any address that isn't there.
const ANSWERED_404 = ["/admin/reports", "/admin/badges", "/admin/frames"];

test("every app route has a decision: indexable, redirected, or noindex in public/_headers", () => {
  // The app's routes (src/utils/routes.jsx). A new route fails this test until it is added to one of these lists (and,
  // when it is indexable, to the worker if crawlers need its HTML): docs/seo/indexing-decisions.md.
  const INDEXABLE = new Set([
    "HOME_PATH", "ABOUT_PATH", "/authorsbenefits", "/profile/:username", "/delete-account", "/privacy", "/terms", "/guidelines",
    "/android", "/login", "/register", "/novel/:novelSlug", "/novel/:novelId/wikipedia", "/novel/:novelId/wikipedia/:entityId",
    "/novel/:novelSlug/chapter/:chapterId", "/genre/:genreSlug", "/earnings", "/completed",
  ]);
  const REDIRECTED = new Set(["/home", "/home/", "/about/"]);
  const NOT_FOUND = new Set(["*", ...ANSWERED_404]);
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
  const lines = redirectsFile.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#") && !l.endsWith(" 200"));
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

// ─── A real 404 for unknown paths (docs/seo/spa-followups.md §1b) ───
// npm run build copies dist/index.html to dist/404.html and dist/app-shell.html (scripts/app-shell.mjs). With a 404.html
// Pages stops answering every path with index.html: a path that is neither a file nor a rewrite in public/_redirects
// gets 404.html with status 404. So every app route needs its rewrite to /app-shell (status 200), or it becomes a 404
// for everyone. Matching follows Pages' rules, checked with `wrangler pages dev`: the first matching rule wins, a path
// matches exactly (case included, "/login" doesn't take "/login/"), "*" takes any characters (none too), ":name" one
// segment, and the query string is ignored.

/** The _redirects rules in order: [{ from, to, status, regex, dynamic }]. */
const REDIRECTS = redirectsFile
  .split(/\r?\n/)
  .filter((line) => line.trim() && !line.trim().startsWith("#"))
  .map((line) => {
    const [from, to, status] = line.trim().split(/\s+/);
    return { from, to, status: Number(status), regex: pattern(from), dynamic: /[*:]/.test(from) };
  });

/** The first _redirects rule Pages applies to a request path, or undefined (a file, index.html at "/", or the 404). */
const redirectFor = (path) => {
  const pathname = new URL(path, "https://www.sardnovels.com").pathname;
  return REDIRECTS.find((rule) => rule.regex.test(pathname));
};

const SHELL = "/app-shell";
const SITE_URL = "https://www.sardnovels.com";
const isShell = (rule) => rule?.to === SHELL && rule.status === 200;

// Real-looking values for the routes' parameters: an Arabic novel slug (encoded, with the punctuation slugs keep),
// GUIDs for ids, a member, a genre, a help article.
const SAMPLE_PARAMS = {
  novelSlug: "3f9a2-%D8%B1%D9%88%D8%A7%D9%8A%D8%A9-(%D9%85%D9%83%D8%AA%D9%85%D9%84%D8%A9)",
  novelId: "11111111-2222-4333-8444-555555555555",
  entityId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  chapterId: "1A1A1A1A-0000-4000-8000-000000000001",
  workId: "22222222-3333-4444-8555-666666666666",
  listId: "33333333-4444-4555-8666-777777777777",
  username: "Writer_A",
  genreSlug: "science-fiction",
  articleId: "recharge-points",
};
const ROUTE_CONSTANTS = { HOME_PATH: "/", ABOUT_PATH: "/about" };
const appRouteUrls = () =>
  [...productionRoutes.matchAll(/url:\s*(?:"([^"]+)"|([A-Z_]+))/g)].map((m) => m[1] ?? ROUTE_CONSTANTS[m[2]] ?? m[2]);
const samplePath = (route) =>
  route.replace(/:([A-Za-z]\w*)/g, (_, name) => {
    assert.ok(SAMPLE_PARAMS[name], `no sample value for :${name} (add one to SAMPLE_PARAMS)`);
    return SAMPLE_PARAMS[name];
  });

test("every app route in routes.jsx is rewritten to the app's shell with 200, with and without a trailing slash", () => {
  const routes = appRouteUrls();
  assert.ok(routes.length > 40, "routes.jsx was read");
  const LEGACY_301 = new Set(["/home", "/home/", "/about/"]);
  for (const route of routes) {
    if (route === "*" || route === "/") continue; // the not-found page; index.html itself
    const path = samplePath(route);
    if (ANSWERED_404.includes(route)) {
      for (const variant of [path, `${path}/`]) assert.equal(redirectFor(variant), undefined, `${variant} answers 404`);
      assert.deepEqual(headersFor(path), headersFor("/no-such-page"), `${route} has the headers of any unknown address`);
      continue;
    }
    if (LEGACY_301.has(route)) {
      assert.equal(redirectFor(path)?.status, 301, `${route} stays a 301`);
      continue;
    }
    for (const variant of [path, `${path}/`, `${path}?ref=x`]) {
      if (variant === "/about/") continue; // the legacy 301 to /about
      const rule = redirectFor(variant);
      assert.ok(isShell(rule), `${route}: ${variant} has no "/app-shell 200" rewrite in public/_redirects (it would answer 404)`);
    }
  }
});

test("the rewrites come after the 301s, all go to /app-shell, and stay well under Pages' rule limits", () => {
  const firstRewrite = REDIRECTS.findIndex((rule) => rule.status === 200);
  assert.ok(firstRewrite > 0, "public/_redirects has rewrites");
  assert.ok(REDIRECTS.slice(0, firstRewrite).every((rule) => rule.status === 301), "the 301s come first");
  for (const rule of REDIRECTS.slice(firstRewrite)) {
    assert.ok(isShell(rule), `${rule.from}: every rule after the 301s is a rewrite to ${SHELL} with 200`);
  }
  // Pages: at most 100 dynamic rules (with * or :name) and 2,000 static ones per project. Keep room for later.
  const dynamic = REDIRECTS.filter((rule) => rule.dynamic).length;
  assert.ok(dynamic <= 50, `${dynamic} dynamic rules (Pages allows 100)`);
  assert.ok(REDIRECTS.length - dynamic <= 1000, `${REDIRECTS.length - dynamic} static rules (Pages allows 2,000)`);
  // No rule twice: Pages would apply only the first.
  assert.equal(new Set(REDIRECTS.map((rule) => rule.from)).size, REDIRECTS.length, "a rule's path appears once");
  assert.ok(!REDIRECTS.some((rule) => rule.from === "/*" || rule.from === "/"), "never the whole site, never /");
});

test("unknown paths match no rule (Pages answers them 404 with the shell)", () => {
  for (const path of [
    "/no-such-page", "/novel", "/genre", "/profile", "/contests", "/contests/nope", "/dashboard", "/dashboard/nope",
    "/auth", "/help/article", "/explorer", "/loginx", "/aboutus", "/homepage", "/LOGIN", "/app-shell", "/404",
  ]) {
    assert.equal(redirectFor(path), undefined, `${path} must not be rewritten`);
  }
});

test("no rewrite takes a file in public/ or the build's assets (they keep their own type)", async () => {
  const { readdir } = await import("node:fs/promises");
  const files = [];
  const walk = async (dir, prefix) => {
    for (const entry of await readdir(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (entry.isDirectory()) await walk(`${dir}${entry.name}/`, `${prefix}${entry.name}/`);
      else files.push(`${prefix}${entry.name}`);
    }
  };
  await walk("../../public/", "/");
  assert.ok(files.includes("/robots.txt") && files.includes("/.well-known/ai-catalog.json"), "public/ was read");
  for (const file of [...files, "/assets/index-abc123.js", "/assets/index-abc123.css", "/index.html", "/404.html", "/app-shell.html"]) {
    assert.equal(redirectFor(file), undefined, `${file} is a file: no rewrite may take it`);
  }
});

test("npm run build makes the shell's two copies, and /app-shell and /404 are noindex", async () => {
  const pkg = JSON.parse(await read("../../package.json"));
  // The strings check may run first (it stops the build when a page uses text it doesn't load); the shell copies follow vite.
  assert.match(pkg.scripts.build, /^(?:node scripts\/check-strings\.mjs && )?vite build && node scripts\/app-shell\.mjs$/);
  const script = await read("../../scripts/app-shell.mjs");
  assert.ok(script.includes('"404.html"') && script.includes('"app-shell.html"'));
  assert.equal(headersFor("/app-shell")["x-robots-tag"], "noindex");
  assert.equal(headersFor("/404")["x-robots-tag"], "noindex");
  // A rewritten route gets the headers of its own path, not the shell's.
  assert.equal(headersFor("/novel/3f9a2-x")["x-robots-tag"], undefined);
  assert.equal(headersFor("/login")["x-robots-tag"], undefined);
});

test("people on the worker's routes reach Pages at the same address, and Pages rewrites it to the app's shell", async () => {
  const { BROWSER, call, fakeApi } = await import("./helpers/fake-api.mjs");
  const GUID = "11111111-2222-4333-8444-555555555555";
  // One address per page type the worker's routes (wrangler.toml) take, other than its own files (sitemap, share
  // images, covers) and the legacy 301s.
  const PATHS = [
    "/", "/about", "/genre/fantasy", "/genre/fantasy?page=2", "/profile/writer", "/profile/writer?tab=my-works",
    `/profile/writer/list/${GUID}`, "/novel/3f9a2-%D8%B1%D9%88%D8%A7%D9%8A%D8%A9", `/novel/3f9a2-x/chapter/${GUID}`,
    `/novel/${GUID}/wikipedia`, `/novel/${GUID}/wikipedia/${GUID}`, `/novel/${GUID}/wikipedia/${GUID}/edit`,
    "/novel/3f9a2-x/supporters", "/novel/3f9a2-x/leaderboard", "/novel/create", "/privacy", "/terms", "/guidelines",
    "/android", "/authorsbenefits", "/earnings", "/completed", "/delete-account",
  ];
  const routed = [...wrangler.matchAll(/pattern = "www\.sardnovels\.com(\/[^"]*)"/g)].map((m) => m[1]);
  for (const route of routed.filter((r) => !/^\/(home|api\/og|cdn\/covers|sitemap)/.test(r))) {
    assert.ok(PATHS.some((path) => pattern(route).test(new URL(path, SITE_URL).pathname)), `${route}: add an address to PATHS`);
  }
  const api = fakeApi([]);
  try {
    for (const path of PATHS) {
      api.clear();
      const response = await call(path, { userAgent: BROWSER });
      assert.equal(response.status, 200, path);
      assert.equal(await response.text(), "React app", `${path} is passed to Pages`);
      const url = new URL(path, SITE_URL);
      assert.deepEqual(api.requests, [decodeURIComponent(url.pathname) + url.search], `${path}: passed on unchanged, no API call`);
      if (path !== "/") assert.ok(isShell(redirectFor(path)), `${path}: Pages rewrites it to the shell`);
    }
  } finally {
    api.restore();
  }
});
