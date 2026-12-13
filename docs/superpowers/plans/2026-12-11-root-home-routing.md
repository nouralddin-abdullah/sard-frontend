# Root Home and About Routing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/` serve the current Home page to everyone, permanently redirect legacy `/home` to `/`, and expose the unchanged Landing page at `/about` with consistent user, crawler, metadata, and Sitemap behavior.

**Architecture:** A small browser-independent route module owns the Home/About paths and legacy-path matching. React Router renders Home and About and provides query-preserving client fallbacks; Cloudflare Worker and Pages own the universal permanent redirects. Existing page components remain intact except for metadata and internal link targets.

**Tech Stack:** React 19, React Router 7, Vite 7, Playwright, Cloudflare Pages `_redirects`, Cloudflare Worker, Node `node:test`.

## Global Constraints

- No visible copy, imagery, styling, section-order, or feature changes in Home or Landing.
- `/` returns Home with `200`; `/home` and `/home/` return one universal `301` to `/`.
- `/about` returns Landing with `200` for every authentication state; `/about/` returns `301` to `/about`.
- Preserve query strings in redirects; never create a loop or a multi-hop application redirect.
- React and crawler HTML must agree on page identity, title, description, canonical, OG/Twitter URL, and JSON-LD ownership.
- Sitemap includes `/` and `/about` exactly once and excludes redirected URLs.
- Arabic-only RTL UI, logical CSS properties, no new dependencies, and no unrelated refactoring.
- Do not deploy Pages or the separately deployed Worker without a later explicit release decision.

## File Map

- Create `src/utils/site-routes.js`: shared path constants, legacy-path matcher, and query-preserving target builder.
- Create `src/components/common/CanonicalRedirect.jsx`: query-preserving, pathname-aware client compatibility guard.
- Modify `src/utils/routes.jsx`: root/Home, About, and client fallback routes.
- Modify `src/pages/home/page.jsx`: root metadata only.
- Modify `src/pages/landing/page.jsx`: remove authentication redirect; About metadata and root CTAs.
- Modify `src/components/common/Header.jsx`: one authentication-independent Home target.
- Modify `src/components/common/MobileNavigation.jsx`: one Home target and exact root active state.
- Modify `src/pages/earnings/page.jsx`, `src/pages/authorsbenefits/page.jsx`, `src/pages/novel/chapter-reader.jsx`: direct root links only.
- Create `public/_redirects`: Pages fallback redirects.
- Modify `cloudflare-worker/seo-worker.js`: universal redirects, root/About crawler renderers, metadata, links, Sitemap.
- Modify `cloudflare-worker/wrangler.toml`: About Worker coverage.
- Modify `cloudflare-worker/DEPLOYMENT.md`: current route ownership and universal redirect behavior.
- Modify `public/llms.txt`: canonical root Home link for LLM crawlers.
- Create `tests/root-home-routing.build.spec.js`: production React route, authentication, link, and metadata tests.
- Create `cloudflare-worker/tests/root-home-routing.mjs`: redirect matrix, crawler parity, configuration, and Sitemap tests.
- Modify `tests/android-beta.spec.js` and `tests/android-beta.build.spec.js`: use the new canonical routes without weakening existing assertions.

---

### Task 1: Shared route contract and production React tests

**Files:**
- Create: `src/utils/site-routes.js`
- Create: `src/components/common/CanonicalRedirect.jsx`
- Create: `tests/root-home-routing.build.spec.js`
- Modify: `src/utils/routes.jsx`
- Modify: `src/pages/home/page.jsx`
- Modify: `src/pages/landing/page.jsx`

**Interfaces:**
- Produces: `HOME_PATH = "/"`, `ABOUT_PATH = "/about"`, `canonicalRedirectPath(pathname: string): string | null`, `canonicalRedirectTarget(url: URL): string | null`.
- `canonicalRedirectPath` matches only `/home`, `/home/`, and `/about/`; it returns `/`, `/`, and `/about` respectively.
- `canonicalRedirectTarget` returns an absolute `${SITE_URL}${path}${url.search}` target or `null`.

- [ ] **Step 1: Write the failing production-browser tests**

Create `tests/root-home-routing.build.spec.js` with API mocks and these complete test cases:

```js
/* global process */
import { test, expect } from "@playwright/test";

const API = "https://api-sareed.runasp.net";
const SCREENS_DIR = process.env.ROOT_ROUTING_SCREENS_DIR;
const SITE = "https://www.sardnovels.com";
const TOKEN = "sard-auth-token";
const HOME_TITLE = "سرد - منصة الروايات العربية | اكتشف وشارك قصصك المفضلة";
const HOME_DESCRIPTION = "تابع أحدث الروايات العربية وأكثرها رواجاً على سرد، وتصفح الفانتازيا والرومانسية والغموض والأكشن والخيال العلمي وغيرها، واقرأ الفصول الجديدة فور نشرها.";
const ABOUT_TITLE = "سرد - منصة القراءة والكتابة العربية";
const ABOUT_DESCRIPTION = "سرد منصة عربية لقراءة الروايات وكتابتها: روايات أصلية يكتبها كتّاب عرب في الفانتازيا والرومانسية والغموض والأكشن والخيال العلمي، تُنشر فصلاً بعد فصل.";

const mockApi = async (page) => {
  await page.route(`${API}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    let body = { items: [] };
    if (path === "/api/competition" || path === "/api/genre") body = [];
    if (path === "/api/User/my-profile") body = { userName: "reader", displayName: "قارئ", profilePhoto: null };
    if (path === "/api/Notification/unread-count") body = { unreadCount: 0 };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
};

const signIn = async (context, baseURL) => {
  await context.addCookies([{ name: TOKEN, value: "test-token", url: baseURL }]);
};

const expectMeta = async (page, { title, description, path }) => {
  await expect(page).toHaveTitle(title);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}${path}`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `${SITE}${path}`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title);
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title);
  await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", description);
};

test.beforeEach(async ({ page }) => mockApi(page));

test("root serves Home directly to guests and signed-in readers", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "رواية الأسبوع المميزة" })).toBeVisible();
  await expectMeta(page, { title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/" });
  const website = await page.locator('script[type="application/ld+json"]').evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent)));
  expect(website).toHaveLength(1);
  expect(website[0].url).toBe(`${SITE}/`);
  expect(website[0]["@id"]).toBe(`${SITE}/#website`);

  await signIn(context, baseURL);
  await page.reload();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "رواية الأسبوع المميزة" })).toBeVisible();
});

test("About is the unchanged Landing and never redirects signed-in readers", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await page.goto("/about");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: /اكتشف عالماً من/ })).toBeVisible();
  await expectMeta(page, { title: ABOUT_TITLE, description: ABOUT_DESCRIPTION, path: "/about" });
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "ابدأ القراءة الآن" })).toHaveAttribute("href", "/");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/about$/);
  await page.goto("/about/?from=legacy");
  await expect(page).toHaveURL(/\/about\?from=legacy$/);
  await expect(page.getByRole("heading", { name: /اكتشف عالماً من/ })).toBeVisible();
});

for (const width of [390, 1440]) {
  test(`Home and About visual evidence at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const [path, name] of [["/", "home"], ["/about", "about"]]) {
      await page.goto(path);
      await expect(page.locator("#site-banner")).toBeVisible();
      await expect(
        path === "/"
          ? page.getByRole("heading", { name: "رواية الأسبوع المميزة" })
          : page.getByRole("heading", { name: /اكتشف عالماً من/ })
      ).toBeVisible();
      await page.waitForLoadState("networkidle");
      if (SCREENS_DIR) await page.screenshot({ path: `${SCREENS_DIR}/${name}-${width}.png`, fullPage: true });
    }
  });
}

test("legacy client routes replace history, render Home, and preserve queries", async ({ page }) => {
  for (const path of ["/home", "/home/"]) {
    await page.goto(`${path}?from=legacy`);
    await expect(page).toHaveURL(/\/\?from=legacy$/);
    await expect(page.getByRole("heading", { name: "رواية الأسبوع المميزة" })).toBeVisible();
  }
});
```

Run: `npx playwright test tests/root-home-routing.build.spec.js --workers=1 --reporter=line`

Expected before implementation: FAIL; `/` renders Landing, `/about` is not found, and `/home` retains its old canonical.

- [ ] **Step 2: Add the shared route module**

Create `src/utils/site-routes.js`:

```js
import { SITE_URL } from "./seo.js";

export const HOME_PATH = "/";
export const ABOUT_PATH = "/about";

export const canonicalRedirectPath = (pathname) => {
  if (/^\/home\/?$/.test(pathname)) return HOME_PATH;
  if (pathname === `${ABOUT_PATH}/`) return ABOUT_PATH;
  return null;
};

export const canonicalRedirectTarget = (url) => {
  const path = canonicalRedirectPath(url.pathname);
  return path ? `${SITE_URL}${path}${url.search}` : null;
};
```

- [ ] **Step 3: Wire React routes and query-preserving fallbacks**

Create `src/components/common/CanonicalRedirect.jsx` so the routes module keeps its Fast Refresh contract. The guard reads both `pathname` and `search`; if `pathname === to` it renders `children ?? null`, otherwise it returns `<Navigate replace to={{ pathname: to, search }} />`.

React Router also matches `/about` with the `/about/` route. Therefore both About entries use the guard with Landing as its child: canonical `/about` renders Landing, while only the different `/about/` pathname redirects. Keeping the redirect component in `routes.jsx` itself triggers `react-refresh/only-export-components`.

Import that component and the two path constants in `src/utils/routes.jsx`. Use these page entries in place of the current `/` and `/home` entries:

```jsx
{ url: HOME_PATH, component: <HomePage /> },
{ url: ABOUT_PATH, component: <CanonicalRedirect to={ABOUT_PATH}><LandingPage /></CanonicalRedirect> },
{ url: "/home", component: <CanonicalRedirect to={HOME_PATH} /> },
{ url: "/home/", component: <CanonicalRedirect to={HOME_PATH} /> },
{ url: "/about/", component: <CanonicalRedirect to={ABOUT_PATH}><LandingPage /></CanonicalRedirect> },
```

- [ ] **Step 4: Assign metadata to the canonical pages**

In Home, use:

```jsx
<PageMeta title={HOME_TITLE} description={HOME_DESCRIPTION} path={HOME_PATH} jsonLd={websiteJsonLd()} />
```

Add `HOME_PATH` to its route-module import.

In Landing:

- Remove `useNavigate`, `useGetLoggedInUser`, `currentUser`, `navigate`, and the authentication `useEffect`.
- Import `ABOUT_PATH` and retain the existing `websiteJsonLd` import only if still referenced; remove it from `PageMeta` and delete the unused import.
- Use:

```jsx
<PageMeta title={SITE_TITLE} description={LANDING_DESCRIPTION} path={ABOUT_PATH} />
```

- Change both Landing `to="/home"` CTAs to `to={HOME_PATH}` and import `HOME_PATH` alongside `ABOUT_PATH`.

- [ ] **Step 5: Run focused tests and lint**

Run:

```bash
npx playwright test tests/root-home-routing.build.spec.js --workers=1 --reporter=line
npx eslint src/components/common/CanonicalRedirect.jsx src/utils/site-routes.js src/utils/routes.jsx src/pages/home/page.jsx src/pages/landing/page.jsx tests/root-home-routing.build.spec.js
```

Expected: 5/5 browser tests PASS and ESLint exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/components/common/CanonicalRedirect.jsx src/utils/site-routes.js src/utils/routes.jsx src/pages/home/page.jsx src/pages/landing/page.jsx tests/root-home-routing.build.spec.js
git commit -m "Make root the Home page and add About"
```

---

### Task 2: Canonical internal navigation and existing-suite migration

**Files:**
- Modify: `src/components/common/Header.jsx`
- Modify: `src/components/common/MobileNavigation.jsx`
- Modify: `src/pages/earnings/page.jsx`
- Modify: `src/pages/authorsbenefits/page.jsx`
- Modify: `src/pages/novel/chapter-reader.jsx`
- Modify: `tests/root-home-routing.build.spec.js`
- Modify: `tests/android-beta.spec.js`
- Modify: `tests/android-beta.build.spec.js`

**Interfaces:**
- Consumes: `HOME_PATH` and the routes from Task 1.
- Produces: no internal React link or test expectation that treats `/home` as canonical.

- [ ] **Step 1: Add failing navigation assertions**

Add this test to `tests/root-home-routing.build.spec.js`:

```js
test("desktop and mobile Home links always target root with exact active state", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await page.goto("/about");
  const home = page.getByRole("link", { name: "الرئيسية", exact: true });
  await expect(home).toHaveAttribute("href", "/");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(home).toHaveAttribute("href", "/");
  await expect(home.locator("p")).not.toHaveClass(/text-\[#4A9EFF\]/);
  await home.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(home.locator("p")).toHaveClass(/text-\[#4A9EFF\]/);
});
```

Run: `npx playwright test tests/root-home-routing.build.spec.js --workers=1 --reporter=line`

Expected: the new sixth test FAIL because signed-in About still points to `/home` and both paths currently share active-state logic.

- [ ] **Step 2: Make navigation canonical**

In Header, remove `homeLink` and change its logo and «الرئيسية» links to `to="/"`.

In MobileNavigation:

```jsx
const isActive = (path) => {
  if (path === "/") return location.pathname === "/";
  return location.pathname.startsWith(path);
};
```

Remove `homeLink`; use `to="/"` and only `isActive("/")` for the mobile Home icon, fill, stroke, and text classes. Do not combine `/home` and `/` checks.

Change only the link targets in:

```jsx
// earnings and authorsbenefits
<Link to="/" ...>

// chapter reader brand
<Link to="/" ...>سَرْد</Link>
```

- [ ] **Step 3: Migrate existing Android tests without weakening them**

In `tests/android-beta.spec.js`, replace canonical Home visits and URL expectations from `/home` to `/`; replace the horizontal-overflow path `/home` with `/about` so Landing remains covered. Landing has no `main` element, so use its existing hero `h1` as the About readiness locator while keeping the horizontal-overflow assertion unchanged. Keep `/android`, `/privacy`, all Play-link assertions, banner timings, and viewport coverage unchanged.

In `tests/android-beta.build.spec.js`, change the layout-shift matrix from `["/", "/home", "/privacy"]` to `["/", "/about", "/privacy"]`. Keep the zero-shift assertions unchanged.

- [ ] **Step 4: Run navigation and affected regression suites**

Run:

```bash
npx playwright test tests/root-home-routing.build.spec.js --workers=1 --reporter=line
npx playwright test tests/android-beta.spec.js --workers=2 --reporter=line
npx playwright test tests/android-beta.build.spec.js --workers=1 --reporter=line
npx eslint src/components/common/Header.jsx src/components/common/MobileNavigation.jsx src/pages/earnings/page.jsx src/pages/authorsbenefits/page.jsx src/pages/novel/chapter-reader.jsx tests/root-home-routing.build.spec.js tests/android-beta.spec.js tests/android-beta.build.spec.js
```

Expected: routing 6/6, Android browser 20/20, Android build 8/8. All listed files lint cleanly except the chapter reader's existing `handleFollowToggle` error and `trackProgressMutation` warning; confirm both reproduce from `main` and leave that unrelated behavior unchanged.

- [ ] **Step 5: Commit**

```bash
git add src/components/common/Header.jsx src/components/common/MobileNavigation.jsx src/pages/earnings/page.jsx src/pages/authorsbenefits/page.jsx src/pages/novel/chapter-reader.jsx tests/root-home-routing.build.spec.js tests/android-beta.spec.js tests/android-beta.build.spec.js
git commit -m "Point site navigation to the canonical root"
```

---

### Task 3: Universal server redirects and crawler migration

**Files:**
- Create: `public/_redirects`
- Modify: `cloudflare-worker/seo-worker.js`
- Modify: `cloudflare-worker/wrangler.toml`
- Modify: `cloudflare-worker/DEPLOYMENT.md`
- Modify: `public/llms.txt`
- Create: `cloudflare-worker/tests/root-home-routing.mjs`

**Interfaces:**
- Consumes: `canonicalRedirectTarget(url)` from `src/utils/site-routes.js` and the existing `permanentRedirect(location)` helper.
- Produces: universal Worker 301 responses, crawler Home at `/`, crawler Landing at `/about`, and canonical Sitemap entries.

- [ ] **Step 1: Write the failing Worker and configuration tests**

Create `cloudflare-worker/tests/root-home-routing.mjs` with mocked caches and API responses. Cover all of these exact assertions:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../seo-worker.js";
import { HOME_TITLE, HOME_DESCRIPTION, SITE_TITLE, LANDING_DESCRIPTION } from "../../src/utils/seo.js";

const SITE = "https://www.sardnovels.com";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const BROWSER = "Mozilla/5.0";
const PREVIEW = "Twitterbot/1.0";
Object.defineProperty(globalThis, "caches", { configurable: true, value: { default: { match: async () => undefined, put: async () => undefined } } });

const call = (path, userAgent = GOOGLEBOT, cookie = "") => worker.fetch(
  new Request(`${SITE}${path}`, { headers: { "User-Agent": userAgent, Cookie: cookie } }),
  { API_URL: "https://api.test" },
  { waitUntil() {} }
);

const mockApi = () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin === SITE) return new Response("React app", { status: 200 });
    if (url.pathname === "/api/genre" || url.pathname === "/api/competition") return Response.json([]);
    if (url.pathname.startsWith("/api/rankings/")) return Response.json({ items: [] });
    if (url.pathname === "/api/seo/sitemap") return Response.json([]);
    throw new Error(`Unexpected request: ${url}`);
  };
  return original;
};

test("legacy URLs return one universal query-preserving 301", async () => {
  const original = mockApi();
  try {
    for (const userAgent of [BROWSER, GOOGLEBOT, PREVIEW]) {
      for (const cookie of ["", "sard-auth-token=test"]) {
        for (const [from, to] of [["/home", "/"], ["/home/", "/"], ["/about/", "/about"]]) {
          const response = await call(`${from}?campaign=old`, userAgent, cookie);
          assert.equal(response.status, 301);
          assert.equal(response.headers.get("Location"), `${SITE}${to}?campaign=old`);
          assert.equal(await response.text(), "");
        }
      }
    }
  } finally { globalThis.fetch = original; }
});

test("root crawler HTML is Home and About crawler HTML is Landing", async () => {
  const original = mockApi();
  try {
    const homeResponse = await call("/");
    const home = await homeResponse.text();
    assert.equal(homeResponse.status, 200);
    assert.ok(home.includes(`<title>${HOME_TITLE}</title>`));
    assert.ok(home.includes(`<meta name="description" content="${HOME_DESCRIPTION}">`));
    assert.ok(home.includes(`<link rel="canonical" href="${SITE}/">`));
    assert.ok(home.includes(`<meta property="og:url" content="${SITE}/">`));
    assert.ok(home.includes("اكتشف الروايات العربية على سرد"));
    assert.ok(home.includes(`"@id":"${SITE}/#website"`));
    assert.equal(home.includes('href="/home"'), false);

    const aboutResponse = await call("/about");
    const about = await aboutResponse.text();
    assert.equal(aboutResponse.status, 200);
    assert.ok(about.includes(`<title>${SITE_TITLE}</title>`));
    assert.ok(about.includes(`<meta name="description" content="${LANDING_DESCRIPTION}">`));
    assert.ok(about.includes(`<link rel="canonical" href="${SITE}/about">`));
    assert.ok(about.includes(`<meta property="og:url" content="${SITE}/about">`));
    assert.equal(about.includes('application/ld+json'), false);
    assert.equal(about.includes('href="/home"'), false);
  } finally { globalThis.fetch = original; }
});

test("Pages and Worker configuration cover the same canonical routes", async () => {
  const redirects = await readFile(new URL("../../public/_redirects", import.meta.url), "utf8");
  assert.ok(redirects.includes("/home / 301"));
  assert.ok(redirects.includes("/home/ / 301"));
  assert.ok(redirects.includes("/about/ /about 301"));
  const wrangler = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.ok(wrangler.includes('pattern = "www.sardnovels.com/about*"'));
  const llms = await readFile(new URL("../../public/llms.txt", import.meta.url), "utf8");
  assert.ok(llms.includes(`[الصفحة الرئيسية](${SITE}/)`));
  assert.equal(llms.includes(`${SITE}/home`), false);
});

test("sitemap contains canonical root and About only once and excludes redirects", async () => {
  const original = mockApi();
  try {
    const response = await call("/sitemap.xml");
    const xml = await response.text();
    assert.equal(response.status, 200);
    assert.equal(xml.split(`<loc>${SITE}/</loc>`).length - 1, 1);
    assert.equal(xml.split(`<loc>${SITE}/about</loc>`).length - 1, 1);
    assert.equal(xml.includes(`<loc>${SITE}/home</loc>`), false);
    assert.equal(xml.includes(`<loc>${SITE}/home/</loc>`), false);
    assert.equal(xml.includes(`<loc>${SITE}/about/</loc>`), false);
  } finally { globalThis.fetch = original; }
});
```

Run: `node --test cloudflare-worker/tests/root-home-routing.mjs`

Expected before implementation: FAIL because the redirects and `_redirects` do not exist, `/` renders Landing, `/about` falls through, and the Sitemap still lists `/home`.

- [ ] **Step 2: Add Pages fallback redirects**

Create `public/_redirects`:

```text
/home / 301
/home/ / 301
/about/ /about 301
```

Add `www.sardnovels.com/about*` to `cloudflare-worker/wrangler.toml` using the existing route-block format and update the Android route comment from beta to production.

- [ ] **Step 3: Implement Worker redirects before all rendering and caches**

Import `ABOUT_PATH`, `HOME_PATH`, and `canonicalRedirectTarget` from `../src/utils/site-routes.js`. Immediately after parsing the request URL in `fetch`:

```js
const redirectTarget = canonicalRedirectTarget(url);
if (redirectTarget) {
  return permanentRedirect(redirectTarget);
}
```

Change `crawlerPage` ownership:

```js
if (path === HOME_PATH) return () => renderHome(env);
if (path === ABOUT_PATH) return () => renderLanding(env);
```

Delete the old `/home` crawler branch. Update the file-header route comment to `/ -> Home`, `/about -> Landing`, and `/home -> permanent root redirect`.

- [ ] **Step 4: Update crawler metadata, links, and Sitemap**

Use these exact ownership changes:

```js
// renderLanding
url: `${SITE}${ABOUT_PATH}`,
jsonLd: [],

// renderHome
url: `${SITE}${HOME_PATH}`,
jsonLd: [websiteJsonLd()],
```

Change the Landing body and `siteHeader()` Home links from `href="/home"` to `href="/"`. Keep breadcrumb root links unchanged.

Change the static Sitemap beginning to:

```js
const urls = [
  { loc: `${SITE}${HOME_PATH}`, lastmod: newest, priority: "1.0" },
  { loc: `${SITE}${ABOUT_PATH}`, priority: "0.5" },
  { loc: `${SITE}/leaderboard`, priority: "0.5" },
  ...LEGAL_PAGES.map((page) => ({ loc: `${SITE}${page.path}`, priority: "0.3" })),
  { loc: `${SITE}${ANDROID_BETA_PATH}`, priority: "0.5" },
];
```

- [ ] **Step 5: Run Worker, routing, and regression checks**

Run:

```bash
node --test cloudflare-worker/tests/root-home-routing.mjs cloudflare-worker/tests/android-production.mjs
npx playwright test tests/root-home-routing.build.spec.js --workers=1 --reporter=line
npx eslint src/utils/site-routes.js cloudflare-worker/seo-worker.js cloudflare-worker/tests/root-home-routing.mjs
```

Expected: Worker 6/6 including the two Android tests, React routing 6/6, ESLint exit 0.

- [ ] **Step 6: Commit**

```bash
git add public/_redirects public/llms.txt cloudflare-worker/seo-worker.js cloudflare-worker/DEPLOYMENT.md cloudflare-worker/wrangler.toml cloudflare-worker/tests/root-home-routing.mjs
git commit -m "Redirect legacy Home and align crawler routes"
```

---

### Task 4: Full verification, visual parity, and delivery documentation

**Files:**
- Modify if needed: only files implicated by a reproduced regression.
- Update: `.superpowers/sdd/progress.md` (local execution record).

**Interfaces:**
- Consumes: all prior task outputs.
- Produces: verified branch ready for a later release decision; no deployment is performed by this task.

- [ ] **Step 1: Scan for stale canonical references**

Run:

```bash
git grep -n '"/home"\|"/home/' -- src cloudflare-worker public tests
```

Expected: matches only the intentional React compatibility routes, redirect configuration, route matcher, and tests of legacy behavior; no production link target or Sitemap entry remains.

- [ ] **Step 2: Run the complete affected verification set**

Run:

```bash
npx playwright test tests/root-home-routing.build.spec.js --workers=1 --reporter=line
npx playwright test tests/android-beta.spec.js --workers=2 --reporter=line
npx playwright test tests/android-beta.build.spec.js --workers=1 --reporter=line
node --test cloudflare-worker/tests/*.mjs
npm run build
npx eslint src/components/common/CanonicalRedirect.jsx src/utils/site-routes.js src/utils/routes.jsx src/pages/home/page.jsx src/pages/landing/page.jsx src/components/common/Header.jsx src/components/common/MobileNavigation.jsx src/pages/earnings/page.jsx src/pages/authorsbenefits/page.jsx src/pages/novel/chapter-reader.jsx cloudflare-worker/seo-worker.js cloudflare-worker/tests/root-home-routing.mjs tests/root-home-routing.build.spec.js tests/android-beta.spec.js tests/android-beta.build.spec.js
```

Expected: every focused test passes and the build exits 0. Focused ESLint is clean except the chapter reader diagnostics and Landing's `searchPhrases` dependency warning, all reproduced on `main`; repo-wide lint retains its existing unrelated debt. Do not describe either pre-existing lint set as introduced by this branch.

- [ ] **Step 3: Verify visual parity without changing content order**

Run the production routing suite with `ROOT_ROUTING_SCREENS_DIR` pointing to `.superpowers/sdd/root-home-screens` and the Android suite with `ANDROID_PRODUCTION_SCREENS_DIR` pointing to the same directory. The routing suite captures `/` and `/about` at 390 and 1440 pixels.

Compare against the pre-change Home and Landing screenshots already saved under `.superpowers/sdd/final-screens` where paths permit. Confirm that section order and visible content are unchanged; investigate any unexpected layout or content difference rather than approving it as a routing side effect.

- [ ] **Step 4: Check the final diff and clean generated state**

Run:

```bash
git diff --check main...HEAD
git status --short --branch
```

Expected: no whitespace errors except known intentional Markdown hard breaks if present; no generated `dist`, Playwright output, or screenshots staged. Restore the generated tracked `test-results/.last-run.json` if the test runner changed it.

- [ ] **Step 5: Record verified results and commit any final documentation**

Write actual counts and commands to `.superpowers/sdd/progress.md`, including the explicit limits: no live migration, no live Worker deployment, no Search Console reindexing result, and no guarantee against temporary search fluctuation.

If a tracked documentation correction is needed, commit only that correction with:

```bash
git add docs/superpowers/plans/2026-12-11-root-home-routing.md
git commit -m "Record root routing verification"
```

Keep the branch and workspace intact for the user's next release decision.
