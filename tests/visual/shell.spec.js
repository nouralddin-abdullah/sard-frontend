import { expect, test } from "@playwright/test";
import { SOCIAL_ACCOUNTS, socialLinkLabel } from "../../src/constants/social.js";
import { setSession } from "./fixtures/api.js";
import {
  VARIANTS,
  animationsDone,
  badLinks,
  contextOptions,
  expectClean,
  expectDocument,
  expectNoHorizontalScroll,
  focused,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

// Phase 0C, the shell (docs/design/page-inventory.md §5.0 and "Phase 0C"): the site header, the bottom nav, the account
// menu, the footer and the per-route layouts. C4 screenshots in four variants (every page follows the theme since Phase
// 7; /__shell shows the shell alone in both themes), C5 a clean console, C8 real links, C10 the keyboard paths of the
// header menus, the account sheet and the competitions menu, C11 reduced motion, C12 touch targets of the shell, and the
// phase's own checks: one header and footer per layout, no h1 in the header, «دخول» for guests, the avatar menu for
// members, the pen for authors, the unread dot. Phase 7: light mode for every visitor (the theme on a first visit, a
// stored choice, the footer's control for a guest).

// The novel and chapter of tests/seo-meta/fixtures (served through fixtures/api.js).
const NOVEL_SLUG = "3f9a2-ظل-الأمير-الأخير";
const CHAPTER_ID = "8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f2";
const TOKEN = "sard-auth-token";

/** The shell around each layout: what must be on the page, and what must not. */
const LAYOUT = {
  standard: { header: 1, footer: 1, bottomNav: true },
  reader: { header: 0, footer: 0, bottomNav: false },
  auth: { header: 1, footer: 1, bottomNav: false },
  studio: { header: 1, footer: 0, bottomNav: false },
  bare: { header: 0, footer: 0, bottomNav: false },
};

// The pages the phase is checked on (the lead's list): the layout each uses and whether it needs a member. Every page
// follows the theme (Phase 7 removed the forcing of pages not yet rewritten to dark).
const PAGES = [
  { name: "home", path: "/", layout: "standard" },
  { name: "novel", path: `/novel/${encodeURIComponent(NOVEL_SLUG)}`, layout: "standard" },
  { name: "chapter", path: `/novel/${encodeURIComponent(NOVEL_SLUG)}/chapter/${CHAPTER_ID}`, layout: "reader" },
  { name: "login", path: "/login", layout: "auth" },
  { name: "dashboard", path: "/dashboard/works", layout: "studio", member: true },
  { name: "android", path: "/android", layout: "standard" },
  { name: "privacy", path: "/privacy", layout: "standard" },
];

// /__shell (dev only): a page on the tokens in each shell, so the shell itself is seen in light and dark.
const PREVIEWS = [
  { name: "shell", path: "/__shell", layout: "standard" },
  { name: "shell-studio", path: "/__shell/studio", layout: "studio", member: true },
  { name: "shell-auth", path: "/__shell/auth", layout: "auth" },
];

const SHELL = "[data-site-header], [data-bottom-nav], body > #root > div > header, body > #root > div > footer";

const signIn = async (context, baseURL, { author = false, unread = 0 } = {}) => {
  setSession({ author, unread });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** The shell's pieces (data-shell on the layouts' header and footer), the landmarks outside the page, legacy tells. */
const shellCounts = (page) =>
  page.evaluate(() => {
    const visible = (element) => element.getClientRects().length > 0;
    const outsideMain = (element) => !element.closest("main");
    const count = (selector) => [...document.querySelectorAll(selector)].filter(visible).length;
    return {
      header: count('[data-shell="header"]'),
      footer: count('[data-shell="footer"]'),
      // Landmarks: a <header>/<footer> outside <main> (and outside any sectioning element) is a banner/contentinfo.
      banners: [...document.querySelectorAll("header")].filter((e) => visible(e) && outsideMain(e) && !e.closest("article, aside, nav, section")).length,
      contentinfos: [...document.querySelectorAll("footer")].filter((e) => visible(e) && outsideMain(e) && !e.closest("article, aside, nav, section")).length,
      bottomNav: count("[data-bottom-nav]"),
      mains: document.querySelectorAll("main").length,
      shellH1: [...document.querySelectorAll('[data-shell] h1, [data-bottom-nav] h1')].length,
      // The legacy shell's tells: the desktop «أدوات المؤلف» link, the drawer, the «المزيد» tab.
      legacy: [...document.querySelectorAll("a, button, aside")].filter(
        (e) => outsideMain(e) && /أدوات المؤلف|^المزيد$|^القائمة$/.test(e.textContent.trim())
      ).length,
    };
  });

const expectShell = async (page, layout, { phone }) => {
  const want = LAYOUT[layout];
  // The header, footer and bottom nav come from the shell's own chunk (lazy): wait for them before counting.
  if (want.header) await expect(page.locator('[data-shell="header"]')).toBeVisible();
  if (want.footer) await expect(page.locator('[data-shell="footer"]')).toBeVisible();
  if (want.bottomNav && phone) await expect(page.locator("[data-bottom-nav]")).toBeVisible();
  const counts = await shellCounts(page);
  expect(counts.header, `${layout}: shell header`).toBe(want.header);
  expect(counts.footer, `${layout}: shell footer`).toBe(want.footer);
  expect(counts.bottomNav, `${layout}: bottom nav`).toBe(want.bottomNav && phone ? 1 : 0);
  expect(counts.shellH1, "no h1 in the shell").toBe(0);
  expect(counts.legacy, "no legacy navigation left").toBe(0);
  if (layout !== "bare") {
    // Nothing else outside the page claims to be the site's banner or footer.
    expect(counts.banners, `${layout}: banner landmarks`).toBe(want.header);
    expect(counts.contentinfos, `${layout}: contentinfo landmarks`).toBe(want.footer);
    expect(counts.mains, "one <main>").toBe(1);
  }
  if (want.header) {
    const logo = page.getByRole("link", { name: "سرد، الصفحة الرئيسية" }).first();
    await expect(logo).toHaveAttribute("href", "/");
    await expect(logo.locator("svg")).toHaveCount(1);
  }
};

/** Touch targets of the shell only (the legacy pages' own controls are their phases' work). */
const shellSmallTargets = async (page) => {
  const roots = ["[data-site-header]", "[data-bottom-nav]", "#root header", "#root footer"];
  const found = [];
  for (const root of roots) {
    if ((await page.locator(root).count()) === 0) continue;
    found.push(...(await smallTargets(page, { root })));
  }
  return found;
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C8, C12 and the layout checks, in the four variants.

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`shell at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    for (const item of PAGES) {
      test(`${item.name}: the ${item.layout} shell, clean, the page follows the theme`, async ({ page, context, baseURL }) => {
        if (item.member) await signIn(context, baseURL);
        const guard = await preparePage(page, baseURL);
        await page.goto(item.path);
        await settle(page);
        await expectDocument(page, variant.theme);
        await expectShell(page, item.layout, { phone });
        await expectNoHorizontalScroll(page);
        expect(await badLinks(page), "links without a real href").toEqual([]);
        if (phone) expect(await shellSmallTargets(page), "shell touch targets under 44×44").toEqual([]);
        await screenshot(page, `${item.name}-${variant.name}`);
        expectClean(guard);
      });
    }

    for (const item of PREVIEWS) {
      test(`${item.name}: the ${item.layout} shell on the tokens follows the theme`, async ({ page, context, baseURL }) => {
        if (item.member) await signIn(context, baseURL);
        const guard = await preparePage(page, baseURL);
        await page.goto(item.path);
        await settle(page);
        await expectDocument(page, variant.theme);
        await expectShell(page, item.layout, { phone });
        await expect(page.getByRole("heading", { level: 1, name: "معاينة الإطار" })).toHaveCount(1);
        await expectNoHorizontalScroll(page);
        expect(await badLinks(page), "links without a real href").toEqual([]);
        if (phone) expect(await smallTargets(page), "touch targets under 44×44").toEqual([]);
        await screenshot(page, `${item.name}-${variant.name}`);
        expectClean(guard);
      });
    }
  });
}

// Spot checks where the layouts change (C4): 768 (tablet: the search field joins the header) and 1024 (desktop header,
// no bottom nav).
for (const width of [768, 1024]) {
  test.describe(`shell at ${width}`, () => {
    test.use(contextOptions({ width, height: 900, theme: "dark" }));

    for (const item of [PAGES[0], PREVIEWS[0]]) {
      test(`${item.name}: no horizontal scroll, the right header`, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL, { unread: 3 });
        const guard = await preparePage(page, baseURL);
        await page.goto(item.path);
        await settle(page);
        await expectNoHorizontalScroll(page);
        const header = page.locator("[data-site-header]");
        await expect(header.getByRole("search")).toBeVisible();
        await expect(page.locator("[data-bottom-nav]")).toBeVisible({ visible: width < 1024 });
        await expect(header.getByRole("navigation")).toBeVisible({ visible: width >= 1024 });
        await expect(header.getByRole("link", { name: /^الإشعارات/ })).toHaveCount(width >= 1024 ? 1 : 0);
        await screenshot(page, `${item.name}-${width}-dark`, { fullPage: false });
        expectClean(guard);
      });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Every route: one header and one footer, or none, per its layout; no legacy navigation left; the shell adds no h1.
// Only the shell is asserted here (each page's own spec gives it its fixtures; some of its requests may lack one here);
// the h1 count of each page is recorded (the routes with none are listed).

const NOVEL_ID = "3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84";
const WIKI_ENTRY_ID = "1e2f3a4b-5c6d-4e7f-8a9b-0c1d2e3f4a51";
const WORK = "11111111-2222-4333-8444-555555555555";
const ROUTES = [
  ["/", "standard"],
  ["/about", "standard"],
  ["/library", "standard"],
  ["/leaderboard", "standard"],
  ["/notifications", "standard"],
  ["/search", "standard"],
  ["/genre/fantasy", "standard"],
  ["/profile/layla-noor", "standard"],
  ["/profile/layla-noor/list/1", "standard"],
  ["/reading-list/1", "standard"],
  ["/settings", "standard"],
  ["/delete-account", "standard"],
  ["/privacy", "standard"],
  ["/terms", "standard"],
  ["/guidelines", "standard"],
  ["/android", "standard"],
  [`/novel/${encodeURIComponent(NOVEL_SLUG)}`, "standard"],
  [`/novel/${encodeURIComponent(NOVEL_SLUG)}/supporters`, "standard"],
  [`/novel/${NOVEL_ID}/wikipedia`, "standard"],
  [`/novel/${NOVEL_ID}/wikipedia/${WIKI_ENTRY_ID}`, "standard"],
  ["/help", "standard"],
  ["/help/article/recharge-points", "standard"],
  ["/contests/im-special", "standard"],
  ["/contests/judging-criteria", "standard"],
  ["/contests/winning-rules", "standard"],
  ["/contests/important-notes", "standard"],
  ["/no-such-page", "standard"],
  [`/novel/${encodeURIComponent(NOVEL_SLUG)}/chapter/${CHAPTER_ID}`, "reader"],
  ["/login", "auth"],
  ["/register", "auth"],
  ["/forgot-password", "auth"],
  ["/change-password", "auth"],
  ["/auth/error", "auth"],
  ["/dashboard/works", "studio", true],
  ["/novel/create", "studio", true],
  [`/dashboard/works/${WORK}/edit`, "studio", true],
  [`/dashboard/works/${WORK}/chapters/new`, "studio", true],
  [`/novel/${NOVEL_ID}/wikipedia/${WIKI_ENTRY_ID}/edit`, "studio", true],
  ["/authorsbenefits", "standard"],
  ["/earnings", "standard"],
  ["/completed", "standard"],
  // The wiki guide moved from the bare layout to the standard one in Phase 6B.
  ["/metwekpeida", "standard"],
];

for (const width of [390, 1440]) {
  test.describe(`every route's shell at ${width}`, () => {
    test.use(contextOptions({ width, height: width < 600 ? 844 : 900, theme: "dark" }));
    test.setTimeout(240 * 1000);

    test("one header and footer per layout, no legacy nav, no h1 in the shell", async ({ page, context, baseURL }) => {
      await preparePage(page, baseURL);
      const noH1 = [];
      for (const [path, layout, member] of ROUTES) {
        if (member) await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
        else await context.clearCookies();
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(150);
        await test.step(`${decodeURI(path)} (${layout})`, () => expectShell(page, layout, { phone: width < 600 }));
        const h1 = await page.locator("main h1, h1").count();
        if (h1 === 0) noH1.push(decodeURI(path));
      }
      test.info().annotations.push({ type: "routes without an h1", description: noH1.join(", ") });
      console.log(`routes without an h1 at ${width}: ${noH1.join(", ")}`);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Who sees what (the phase's checks).

test.describe("header contents on a phone", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

  test("a guest sees «دخول» and the theme button; no pen, no avatar", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/");
    const header = page.locator("[data-site-header]");
    await expect(header.getByRole("link", { name: "دخول", exact: true })).toHaveAttribute("href", "/login");
    await expect(header.getByRole("button", { name: "المظهر" })).toBeVisible();
    await expect(header.getByRole("link", { name: "استوديو الكتابة" })).toHaveCount(0);
    await expect(header.getByRole("button", { name: /^قائمة الحساب/ })).toHaveCount(0);
    // The bottom nav: four icon-only links, named, home current.
    const nav = page.locator("[data-bottom-nav]");
    await expect(nav.getByRole("link")).toHaveCount(4);
    await expect(nav.getByRole("link", { name: "الرئيسية" })).toHaveAttribute("aria-current", "page");
    for (const [name, href] of [["اكتشف", "/search"], ["المكتبة", "/library"], ["الإشعارات", "/notifications"]]) {
      await expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    await expect(nav.getByText(/./)).toHaveCount(0); // icon-only (D3)
    expectClean(guard);
  });

  test("a member who writes sees the pen; the unread dot is on the bottom nav's bell", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, { author: true, unread: 5 });
    const guard = await preparePage(page, baseURL);
    await page.goto("/");
    await settle(page);
    const header = page.locator("[data-site-header]");
    await expect(header.getByRole("link", { name: "استوديو الكتابة" })).toHaveAttribute("href", "/dashboard/works");
    await expect(header.getByRole("button", { name: "قائمة الحساب، 5 إشعارات غير مقروءة" })).toBeVisible();
    await expect(header.getByRole("link", { name: "دخول", exact: true })).toHaveCount(0);
    const bell = page.locator("[data-bottom-nav]").getByRole("link", { name: "الإشعارات، 5 غير مقروءة" });
    await expect(bell).toBeVisible();
    await expect(bell.locator(".bg-accent")).toBeVisible();
    await screenshot(page, "header-member-author-390", { fullPage: false });
    expectClean(guard);
  });

  test("a member who has not written sees no pen", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    await page.goto("/");
    await settle(page);
    const header = page.locator("[data-site-header]");
    await expect(header.getByRole("button", { name: "قائمة الحساب" })).toBeVisible();
    await expect(header.getByRole("link", { name: "استوديو الكتابة" })).toHaveCount(0);
    expectClean(guard);
  });

  test("the bottom nav lights اكتشف on the pages it leads to, and stays clear of the footer", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    for (const path of ["/search", "/genre/fantasy", "/leaderboard", "/contests/judging-criteria"]) {
      await page.goto(path);
      await expect(page.locator("[data-bottom-nav]").getByRole("link", { name: "اكتشف" })).toHaveAttribute(
        "aria-current",
        "page"
      );
    }
    // At the end of the page, the footer's last line sits above the bar.
    await page.goto("/privacy");
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(200);
    const copyright = await page.getByText(/جميع الحقوق محفوظة/).boundingBox();
    const bar = await page.locator("[data-bottom-nav]").boundingBox();
    expect(copyright.y + copyright.height).toBeLessThanOrEqual(bar.y);
    expect(Math.round(bar.y + bar.height)).toBe(844);
    expect(Math.round(bar.height)).toBe(65); // 64 + the hairline
    expectClean(guard);
  });
});

// Phase 7: light mode for every visitor (VITE_THEME_SWITCHING=1). These runs drop the harness's preview key, so they see
// what a visitor sees. The theme is read in the page before the app's code runs (index.html's script, before the first
// paint), and again once the page has loaded.

/** A visitor's browser: the OS scheme, and what is stored (null: nothing, a first visit). */
const visitor = async (page, stored) => {
  await page.addInitScript((choice) => {
    try {
      localStorage.removeItem("sard-theme-preview");
      if (choice) localStorage.setItem("sard-theme", choice);
    } catch {
      // Storage blocked: the OS decides.
    }
    // The theme as index.html's script left it, before the stylesheets and the app.
    document.addEventListener("DOMContentLoaded", () => {
      window.__themeAtDomContentLoaded = document.documentElement.getAttribute("data-theme");
    });
  }, stored);
};

const firstPaintTheme = (page) => page.evaluate(() => window.__themeAtDomContentLoaded);

for (const [os, stored, expected, why] of [
  ["light", null, "light", "a first visit from a light OS gets light"],
  ["dark", null, "dark", "a first visit from a dark OS gets dark"],
  ["light", "dark", "dark", "a stored «داكن» wins over a light OS"],
  ["dark", "light", "light", "a stored «فاتح» wins over a dark OS"],
  ["light", "system", "light", "a stored «تلقائي» follows the OS"],
  ["dark", "nonsense", "dark", "an unknown stored value counts as «تلقائي»"],
]) {
  test.describe(`theme switching on, ${os} OS, ${stored ?? "nothing"} stored`, () => {
    test.use(contextOptions({ width: 1440, height: 900, theme: os }));

    test(why, async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await visitor(page, stored);
      await page.goto("/");
      await settle(page);
      expect(await firstPaintTheme(page), "before the first paint").toBe(expected);
      await expectDocument(page, expected);
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", expected === "light" ? "#FFFFFF" : "#121212");
      // The controls show for everyone: the header's for a guest, the footer's.
      await expect(page.locator("[data-site-header]").getByRole("button", { name: "المظهر" })).toBeVisible();
      await expect(page.getByRole("contentinfo").getByRole("radiogroup", { name: "المظهر" })).toBeVisible();
      expectClean(guard);
    });
  });
}

test.describe("theme switching on: the controls", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "light" }));

  test("a guest switches with the footer's control; the choice is stored and holds on the next visit", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await visitor(page, null);
    await page.goto("/");
    await settle(page);
    await expectDocument(page, "light");
    const control = page.getByRole("contentinfo").getByRole("radiogroup", { name: "المظهر" });
    await control.scrollIntoViewIfNeeded();
    await expect(control.getByRole("radio", { name: "تلقائي" })).toHaveAttribute("aria-checked", "true");
    await control.getByRole("radio", { name: "داكن" }).click();
    await expectDocument(page, "dark");
    await expect(control.getByRole("radio", { name: "داكن" })).toHaveAttribute("aria-checked", "true");
    expect(await page.evaluate(() => localStorage.getItem("sard-theme"))).toBe("dark");
    await screenshot(page, "footer-theme-dark-390", { locator: page.getByRole("contentinfo"), fullPage: false });
    // The keyboard: the arrows move the choice (RTL: the left arrow goes to the next one).
    await control.getByRole("radio", { name: "داكن" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(control.getByRole("radio", { name: "تلقائي" })).toHaveAttribute("aria-checked", "true");
    await expect(control.getByRole("radio", { name: "تلقائي" })).toBeFocused();
    await expectDocument(page, "light");
    await control.getByRole("radio", { name: "داكن" }).click();
    // The next visit: before the first paint already.
    await page.reload();
    await settle(page);
    expect(await firstPaintTheme(page)).toBe("dark");
    await expectDocument(page, "dark");
    expectClean(guard);
  });

  test("a member finds «المظهر» in the account sheet (the settings page: auth-settings.spec.js)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    await visitor(page, null);
    await page.goto("/");
    await settle(page);
    await page.locator("[data-site-header]").getByRole("button", { name: "قائمة الحساب" }).click();
    const sheet = page.getByRole("dialog", { name: "حسابي" });
    await expect(sheet.getByRole("group", { name: "المظهر" }).getByRole("menuitemradio")).toHaveCount(3);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    expectClean(guard);
  });
});

test.describe("header contents on a desktop", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

  test("a guest sees the links, the search, «تسجيل الدخول» and «إنشاء حساب»", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/search");
    const header = page.locator("[data-site-header]");
    const nav = header.getByRole("navigation", { name: "التنقل الرئيسي" });
    for (const [name, href] of [
      ["الرئيسية", "/"],
      ["اكتشف", "/search"],
      ["المكتبة", "/library"],
      ["المتصدرون", "/leaderboard"],
    ]) {
      await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }
    await expect(nav.getByRole("link", { name: "اكتشف" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("button", { name: "المسابقات" })).toHaveAttribute("aria-haspopup", "menu");
    await expect(header.getByRole("search")).toHaveAttribute("action", "/search");
    await expect(header.getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
    await expect(header.getByRole("link", { name: "إنشاء حساب" })).toHaveAttribute("href", "/register");
    await expect(header.locator("h1")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toContainText(`© ${new Date().getFullYear()}`);
    const box = await header.boundingBox();
    expect(Math.round(box.height)).toBe(64);
    expectClean(guard);
  });

  test("a member sees «استوديو الكتابة», the bell with the unread dot and the avatar menu", async ({
    page,
    context,
    baseURL,
  }) => {
    await signIn(context, baseURL, { unread: 5 });
    const guard = await preparePage(page, baseURL);
    await page.goto("/");
    await settle(page);
    const header = page.locator("[data-site-header]");
    await expect(header.getByRole("link", { name: "استوديو الكتابة" })).toHaveAttribute("href", "/dashboard/works");
    const bell = header.getByRole("link", { name: "الإشعارات، 5 غير مقروءة" });
    await expect(bell).toHaveAttribute("href", "/notifications");
    await expect(bell.locator("xpath=..").locator(".bg-accent")).toBeVisible();
    // On a desktop the bell says it, so the avatar's label doesn't repeat it.
    await expect(header.getByRole("button", { name: "قائمة الحساب", exact: true })).toBeVisible();
    await screenshot(page, "header-member-1440", { fullPage: false });
    expectClean(guard);
  });

  test("the header gets its hairline once the page scrolls under it", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/__shell");
    const header = page.locator("[data-site-header]");
    await expect(header).not.toHaveAttribute("data-scrolled", "");
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect(header).toHaveAttribute("data-scrolled", "");
    expect((await header.boundingBox()).y).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(header).not.toHaveAttribute("data-scrolled", "");
    expectClean(guard);
  });
});

// The tightest desktop header: 1024, where the links, the search and the end buttons share 960px. Nothing may overlap
// (the search used to run under «المسابقات» for a guest), and the search keeps a usable width.
for (const member of [false, true]) {
  test.describe(`the header at 1024 for a ${member ? "member" : "guest"}`, () => {
    test.use(contextOptions({ width: 1024, height: 800, theme: "dark" }));

    test("no two header items overlap; the search shrinks, never under the links", async ({ page, context, baseURL }) => {
      if (member) await signIn(context, baseURL, { unread: 2 });
      const guard = await preparePage(page, baseURL);
      await page.goto("/__shell");
      await settle(page);
      const header = page.locator("[data-site-header]");
      const boxes = await header.evaluate((root) => {
        const pick = (selector) => [...root.querySelectorAll(selector)].filter((e) => e.getClientRects().length > 0);
        const items = [
          ...pick('a[aria-label="سرد، الصفحة الرئيسية"]'),
          ...pick("nav li > a, nav li > button"),
          ...pick('form[role="search"] > label > span'),
          ...pick(".ms-auto > *"),
        ];
        return items.map((e) => {
          const r = e.getBoundingClientRect();
          return { name: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 30), x: r.x, right: r.right, y: r.y, bottom: r.bottom };
        });
      });
      expect(boxes.length).toBeGreaterThanOrEqual(member ? 10 : 9);
      const overlaps = [];
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i];
          const b = boxes[j];
          const apart = a.right <= b.x + 0.5 || b.right <= a.x + 0.5 || a.bottom <= b.y + 0.5 || b.bottom <= a.y + 0.5;
          if (!apart) overlaps.push(`${a.name} × ${b.name}`);
        }
      }
      expect(overlaps, "overlapping header items").toEqual([]);
      const field = await header.getByRole("search").locator("label > span").boundingBox();
      expect(field.width, "search width").toBeGreaterThanOrEqual(160);
      if (!member) {
        await expect(header.getByRole("link", { name: "دخول", exact: true })).toBeVisible();
        await expect(header.getByRole("link", { name: "إنشاء حساب" })).toBeHidden();
      }
      await screenshot(page, `header-1024-${member ? "member" : "guest"}`, { fullPage: false });
      expectClean(guard);
    });
  });
}

// A guest who opens a member page from the bottom nav or a link: the sign-in state, no member requests (they would
// answer 401), and signing in comes back here.
test.describe("member pages for a guest", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

  for (const [path, title, message] of [
    ["/notifications", "الإشعارات", "سجّل الدخول لترى إشعاراتك"],
    ["/settings", "الإعدادات", "سجّل الدخول لتعديل إعداداتك"],
    ["/library", "المكتبة", "سجّل الدخول لترى مكتبتك"],
  ]) {
    test(`${path}: the sign-in state, not an error or a spinner`, async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      const memberCalls = [];
      page.on("request", (request) => {
        if (/\/api\/(notifications|User\/my-profile|library)/.test(request.url())) memberCalls.push(request.url());
      });
      await page.goto(path);
      await settle(page);
      await expect(page.locator("main h1")).toHaveText(title);
      await expect(page.getByText(message)).toBeVisible();
      await expect(page.getByRole("alert")).toHaveCount(0);
      const signIn = page.locator("main").getByRole("link", { name: "تسجيل الدخول" });
      await expect(signIn).toHaveAttribute("href", "/login");
      expect(memberCalls, "member requests from a guest").toEqual([]);
      await screenshot(page, `guest${path.replace("/", "-")}-390`, { fullPage: false });
      await signIn.click();
      await expect(page).toHaveURL(/\/login$/);
      const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path") ?? "null"));
      expect(saved?.path).toBe(path);
      expectClean(guard);
    });
  }
});

test.describe("the sign-in pages", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

  for (const [path, title] of [
    ["/login", "مرحباً بعودتك"],
    ["/register", null],
  ]) {
    test(`${path}: one logo (the header's), the form's title is the h1`, async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await page.goto(path);
      await settle(page);
      await expect(page.getByRole("link", { name: "سرد، الصفحة الرئيسية" })).toHaveCount(1);
      await expect(page.getByText("سَرْد", { exact: true })).toHaveCount(0);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("main h1")).toHaveCount(1);
      if (title) await expect(page.locator("main h1")).toHaveText(title);
      const year = String(new Date().getFullYear());
      await expect(page.locator('[data-shell="footer"]')).toContainText(`© ${year}`);
      await screenshot(page, `auth${path.replace("/", "-")}-390`, { fullPage: false });
      expectClean(guard);
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// The footer's «تابعنا» (SEO S6): Sard's official accounts as icon links named in Arabic, each in a new tab, rel=me.

for (const variant of VARIANTS) {
  test.describe(`footer «تابعنا» at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("Facebook, Instagram and TikTok: named in Arabic, a new tab, rel=me, 44 px targets", async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL);
      await page.goto("/about");
      const footer = page.locator('[data-shell="footer"]');
      await expect(footer).toBeVisible();
      await expectDocument(page, variant.theme);
      const row = footer.getByRole("list", { name: "تابعنا" });
      await row.scrollIntoViewIfNeeded();
      await expect(row.getByRole("link")).toHaveCount(SOCIAL_ACCOUNTS.length);
      for (const account of SOCIAL_ACCOUNTS) {
        const link = row.getByRole("link", { name: socialLinkLabel(account), exact: true });
        await expect(link).toHaveAttribute("href", account.url);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "me noopener");
        await expect(link.locator("svg")).toBeVisible();
      }
      expect(await smallTargets(page, { root: '[data-shell="footer"] ul[aria-labelledby]' })).toEqual([]);
      await expectNoHorizontalScroll(page);
      await settle(page);
      await screenshot(page, `footer-social-${variant.name}`, { locator: footer, fullPage: false });
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// C10: keyboard.

test.describe("keyboard on a desktop", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

  test("the skip link is the first stop and moves focus to main", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/privacy");
    await settle(page);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "تخطَّ إلى المحتوى" });
    await expect(skip).toBeFocused();
    expect((await skip.boundingBox()).y).toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main")).toBeFocused();
    // The next stop is the page's first link, past the whole header (since Phase 6A the page's table of contents, in
    // its start column, comes before the text).
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement.closest("main aside, main article")))).toBe(true);
    expectClean(guard);
  });

  test("Tab follows the header in reading order, focus always visible", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    await page.goto("/__shell");
    await settle(page);
    const names = [];
    await page.keyboard.press("Tab"); // the skip link
    for (let i = 0; i < 11; i += 1) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const element = document.activeElement;
        const style = getComputedStyle(element);
        return {
          name: (element.getAttribute("aria-label") || element.textContent || element.getAttribute("placeholder") || "").trim(),
          outline: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0,
          ring: element.closest("label")?.querySelector("span") ? true : false,
          x: element.getBoundingClientRect().x,
        };
      });
      names.push(info.name);
      expect(info.outline || info.ring, `focus visible on «${info.name}»`).toBe(true);
    }
    expect(names.slice(0, 6)).toEqual(["سرد، الصفحة الرئيسية", "الرئيسية", "اكتشف", "المكتبة", "المتصدرون", "المسابقات"]);
    expect(names).toContain("استوديو الكتابة");
    expect(names).toContain("الإشعارات");
    expect(names).toContain("قائمة الحساب");
    expectClean(guard);
  });

  test("المسابقات: opens on Enter (never on hover), arrows, Escape returns focus", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/__shell");
    const trigger = page.locator("[data-site-header]").getByRole("button", { name: "المسابقات" });
    const menu = page.getByRole("menu", { name: "المسابقات" });

    // The first hover starts the positioning library's download (it opens nothing).
    const library = page.waitForRequest(/floating-ui/);
    await trigger.hover();
    await library;
    await page.waitForTimeout(600);
    await expect(menu).toBeHidden();

    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
    const items = menu.getByRole("menuitem");
    await expect(items).toHaveCount(4);
    await expect(items.first()).toBeFocused();
    await expect(items.first()).toHaveAttribute("href", "/contests/im-special");
    await expect(items.first()).toContainText("منتهية");
    await expect(items.nth(1)).toHaveAttribute("href", "/contests/judging-criteria");
    await expect(items.nth(2)).toHaveAttribute("href", "/contests/winning-rules");
    await expect(items.nth(3)).toHaveAttribute("href", "/contests/important-notes");
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.last()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.first()).toBeFocused();
    await animationsDone(menu);
    await screenshot(page, "contests-menu-1440", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    // Choosing a rules page with the keyboard goes there.
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/contests/judging-criteria");
    await expect(page.locator("[data-site-header]").getByRole("button", { name: "المسابقات" }).locator("span.bg-accent")).toHaveCount(1);
    expectClean(guard);
  });

  test("the account menu: arrows through every item and the theme row, Escape returns focus", async ({
    page,
    context,
    baseURL,
  }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    await page.goto("/__shell");
    await settle(page);
    const trigger = page.getByRole("button", { name: "قائمة الحساب" });
    const menu = page.getByRole("menu", { name: "حسابي" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();

    const items = menu.locator('[role="menuitem"], [role="menuitemradio"]');
    // Profile, lists, wallet, studio, settings, help, three theme choices, sign out (no leaderboard or contests here).
    await expect(items).toHaveCount(10);
    await expect(menu.getByRole("menuitem").first()).toHaveAttribute("href", "/profile/layla-noor");
    await expect(menu.getByRole("menuitem", { name: "قوائمي" })).toHaveAttribute("href", "/profile/layla-noor?tab=reading-lists");
    await expect(menu.getByRole("menuitem", { name: "المحفظة" })).toHaveAttribute("href", "/profile/layla-noor?tab=points");
    await expect(menu.getByRole("menuitem", { name: "استوديو الكتابة" })).toHaveAttribute("href", "/dashboard/works");
    await expect(menu.getByRole("menuitem", { name: "الإعدادات" })).toHaveAttribute("href", "/settings");
    await expect(menu.getByRole("menuitem", { name: "مركز المساعدة" })).toHaveAttribute("href", "/help");
    await expect(menu.getByRole("menuitem", { name: "المتصدرون" })).toHaveCount(0);
    await expect(items.first()).toBeFocused();

    // 288 wide, under the avatar, inside the screen.
    await animationsDone(menu);
    const box = await menu.boundingBox();
    const triggerBox = await trigger.boundingBox();
    expect(Math.round(box.width)).toBe(288);
    expect(box.y).toBeGreaterThanOrEqual(triggerBox.y + triggerBox.height + 7);
    expect(box.x).toBeGreaterThanOrEqual(7);
    await screenshot(page, "account-menu-1440", { fullPage: false });

    // The theme row is reached with the arrows, and choosing keeps the menu open.
    await page.keyboard.press("End");
    await expect(menu.getByRole("menuitem", { name: "تسجيل الخروج" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    const system = menu.getByRole("menuitemradio", { name: "تلقائي" });
    await expect(system).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    const light = menu.getByRole("menuitemradio", { name: "فاتح" });
    await expect(light).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(light).toHaveAttribute("aria-checked", "true");
    await expect(menu).toBeVisible();
    await screenshot(page, "account-menu-light-1440", { fullPage: false });

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    expectClean(guard);
  });

  test("the header search: suggestions as a combobox, arrows, Enter opens, Escape closes", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/__shell");
    const field = page.locator("[data-site-header]").getByRole("combobox");
    await field.focus();
    await page.keyboard.type("ظل");
    const list = page.getByRole("listbox", { name: "اقتراحات البحث" });
    await expect(list).toBeVisible();
    await expect(field).toHaveAttribute("aria-expanded", "true");
    const options = list.getByRole("option");
    await expect(options.last()).toHaveText("عرض كل النتائج لـ «ظل»");
    await expect(options.last()).toHaveAttribute("href", `/search?q=${encodeURIComponent("ظل")}`);
    await animationsDone(list);
    await screenshot(page, "search-suggestions-1440", { fullPage: false });
    await page.keyboard.press("ArrowDown");
    const first = options.first();
    await expect(field).toHaveAttribute("aria-activedescendant", await first.getAttribute("id"));
    await expect(first).toHaveAttribute("aria-selected", "true");
    await expect(field).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(field).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("ArrowDown");
    await expect(list).toBeVisible();
    const href = await first.getAttribute("href");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(href.replace(/^\//, "/"));
    expect(decodeURIComponent(new URL(page.url()).pathname)).toMatch(/^\/novel\//);
    expectClean(guard);
  });
});

test.describe("keyboard on a phone", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

  test("the account sheet: focus inside, arrows, Tab trapped, Escape returns focus; المسابقات opens a second sheet", async ({
    page,
    context,
    baseURL,
  }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    await page.goto("/__shell");
    await settle(page);
    const trigger = page.getByRole("button", { name: "قائمة الحساب" });
    await trigger.click();
    const sheet = page.getByRole("dialog", { name: "حسابي" });
    await expect(sheet).toBeVisible();
    const items = sheet.locator('[role="menuitem"], [role="menuitemradio"]');
    // Profile, lists, wallet, studio, leaderboard, contests, settings, help, three theme choices, sign out.
    await expect(items).toHaveCount(12);
    await expect(items.first()).toBeFocused();
    await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
    // The arrows move through the items, and so does Tab: it stays trapped in the sheet (× included), like the
    // competitions sheet, and never reaches the page behind.
    await page.keyboard.press("ArrowDown");
    await expect(sheet.getByRole("menuitem", { name: "قوائمي" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(sheet.getByRole("menuitem", { name: "تسجيل الخروج" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(items.nth(1)).toBeFocused();
    for (let i = 0; i < 16; i += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page))?.inDialog, `Tab ${i + 2} stays in the sheet`).toBe(true);
    }
    await page.keyboard.press("Shift+Tab");
    expect((await focused(page))?.inDialog).toBe(true);
    await expect(sheet).toBeVisible();
    await sheet.getByRole("menuitem", { name: "قوائمي" }).focus();
    await expect(sheet.getByRole("menuitem", { name: "قوائمي" })).toBeFocused();
    await animationsDone(sheet);
    const box = await sheet.boundingBox();
    expect(Math.round(box.y + box.height)).toBe(844);
    expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
    await screenshot(page, "account-sheet-390", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();

    // المسابقات: the account sheet closes and the competitions sheet opens, with the desktop menu's links.
    await trigger.click();
    await sheet.getByRole("menuitem", { name: "المسابقات" }).click();
    const contests = page.getByRole("dialog", { name: "المسابقات" });
    await expect(contests).toBeVisible();
    await expect(sheet).toBeHidden();
    await expect(contests.getByRole("link", { name: /انا مميز/ })).toHaveAttribute("href", "/contests/im-special");
    await expect(contests.getByRole("link")).toHaveCount(4);
    await animationsDone(contests);
    expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
    await screenshot(page, "contests-sheet-390", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(contests).toBeHidden();
    await expect(trigger).toBeFocused();
    expectClean(guard);
  });

  test("the guests' theme button opens the three choices as a sheet", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await page.goto("/__shell");
    await page.getByRole("button", { name: "المظهر" }).click();
    const sheet = page.getByRole("dialog", { name: "المظهر" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("menuitemradio")).toHaveCount(3);
    await expect(sheet.getByRole("menuitemradio").first()).toBeFocused();
    await sheet.getByRole("menuitemradio", { name: "فاتح" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await animationsDone(sheet);
    await screenshot(page, "theme-sheet-390-light", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C11: reduced motion.

for (const width of [390, 1440]) {
  test.describe(`shell with reduced motion at ${width}`, () => {
    test.use(contextOptions({ width, height: width < 600 ? 844 : 900, theme: "dark" }));

    test("menus, sheets, the hairline and the nav colours don't animate", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const guard = await preparePage(page, baseURL, { reducedMotion: "reduce" });
      await page.goto("/__shell");
      await settle(page);
      await page.getByRole("button", { name: "قائمة الحساب" }).click();
      const surface = width < 600 ? page.getByRole("dialog", { name: "حسابي" }) : page.getByRole("menu", { name: "حسابي" });
      await expect(surface).toBeVisible();
      const durations = await surface.evaluate((element) => getComputedStyle(element).transitionDuration.split(", "));
      for (const duration of durations) expect(duration).toBe("0.001s");
      await page.keyboard.press("Escape");
      const hairline = await page
        .locator("[data-site-header]")
        .evaluate((element) => getComputedStyle(element, "::after").transitionDuration);
      expect(hairline).toBe("0.001s");
      if (width < 600) {
        const slot = await page
          .locator("[data-bottom-nav] a")
          .first()
          .evaluate((element) => getComputedStyle(element).transitionDuration);
        expect(slot).toBe("0.001s");
      }
      expectClean(guard);
    });
  });
}
