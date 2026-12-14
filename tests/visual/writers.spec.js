import { expect, test } from "@playwright/test";
import { ME, setSession } from "./fixtures/api.js";
import { FAQ as AUTHORS_FAQ } from "../../src/pages/authorsbenefits/content.js";
import { FAQ as EARNINGS_FAQ } from "../../src/pages/earnings/content.js";
import {
  VARIANTS,
  animationsDone,
  badLinks,
  contextOptions,
  expectClean,
  expectDocument,
  expectNoHorizontalScroll,
  expectOneH1,
  focused,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

// Phase 6B, the writer pages (docs/design/page-inventory.md §5.0 and "Phase 6B"): «مميزات الكتّاب» (/authorsbenefits)
// and «نظام الأرباح» (/earnings), on the standard layout and the tokens. C4 screenshots in four variants plus 768 and
// 1024, C5 a clean console, C7 one h1, C8 real links, C10 the keyboard path (the call to action, the anchor to the
// withdrawal terms, the questions), C11 reduced motion, C12 touch targets, and the pages' own checks: «ابدأ الكتابة
// الآن» signs a guest up and brings her back to the studio, opens the studio for a member; the visible FAQ is the
// content that makes the FAQPage JSON-LD (the build spec compares the JSON-LD itself); the illustrations are
// decoration with a caption; images are lazy and sized. The texts are typed here, so a changed heading fails.

const TOKEN = "sard-auth-token";
const API = "https://api-sareed.runasp.net";
const CTA = "ابدأ الكتابة الآن";
const STUDIO = "/dashboard/works";

const PAGES = [
  {
    name: "authorsbenefits",
    path: "/authorsbenefits",
    h1: "اكتب روايتك، وانشرها لقرّاء ينتظرون فصلك التالي",
    sections: [
      "لماذا تكتب على سرد؟",
      "ابدأ في أربع خطوات",
      "استوديو الكتابة: على الويب وعلى هاتفك",
      "كيف تربح من كتابتك؟",
      "روايتك ملكك",
      "أسئلة الكتّاب",
      "قصتك تنتظر قرّاءها",
    ],
    secondary: { name: "كيف تربح من كتابتك", href: "/earnings" },
    links: ["/earnings", "/android", "/terms", "/help"],
    faq: AUTHORS_FAQ,
  },
  {
    name: "earnings",
    path: "/earnings",
    h1: "حوّل كلماتك إلى مصدر دخل",
    sections: [
      "مصدران للأرباح",
      "من أين تأتي نقاط القرّاء؟",
      "من دعم القارئ إلى محفظتك",
      "مثال بالأرقام",
      "شروط السحب",
      "أسئلة عن الأرباح",
      "اكتب، وانشر، ودع قرّاءك يدعمونك",
    ],
    secondary: { name: "شروط السحب", href: "#withdraw" },
    links: ["/authorsbenefits", "/help"],
    faq: EARNINGS_FAQ,
  },
];

const signIn = async (context, baseURL) => {
  setSession({ author: false });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** Loads a page; `before` runs once its h1 shows, before settle() loads every lazy image for the screenshot. */
const open = async (page, path, before) => {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (before) await before();
  await settle(page);
};

/** The studio has drawn its page (its header, its h1, and its entrance animations done), for the screenshot. */
const studioShown = async (page) => {
  await expect(page.locator('[data-shell="header"]')).toBeVisible();
  await expect(page.locator("main h1")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await animationsDone(page.locator("main"));
};

/** Every <img> in <main>: whether it is lazy and sized, and whether it sits in a decorative illustration. */
const mainImages = (page) =>
  page.locator("main img").evaluateAll((nodes) =>
    nodes.map((img) => ({
      lazy: img.getAttribute("loading") === "lazy",
      sized: Boolean(img.getAttribute("width") && img.getAttribute("height")),
      decorative: img.getAttribute("alt") === "" && Boolean(img.closest('[aria-hidden="true"]')),
    }))
  );

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 and the pages' structure, in the four variants.

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`writer pages at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    for (const writerPage of PAGES) {
      test(`${writerPage.name}: a guest — one h1, every section, real links, sign-up from both calls, clean`, async ({
        page,
        baseURL,
      }) => {
        const guard = await preparePage(page, baseURL);
        let images = [];
        await open(page, writerPage.path, async () => {
          images = await mainImages(page);
        });
        await expectDocument(page, variant.theme);
        expect(await expectOneH1(page)).toBe(writerPage.h1);
        expect(await page.locator("main h2").allTextContents()).toEqual(writerPage.sections);

        // The call to action, at the top and at the end: sign-up for a guest, with a sign-in link under each.
        const main = page.locator("main");
        const ctas = main.getByRole("link", { name: CTA });
        await expect(ctas).toHaveCount(2);
        for (const link of await ctas.all()) await expect(link).toHaveAttribute("href", "/register");
        const logins = main.getByRole("link", { name: "سجّل الدخول" });
        await expect(logins).toHaveCount(2);
        for (const link of await logins.all()) await expect(link).toHaveAttribute("href", "/login");
        await expect(main.getByRole("link", { name: writerPage.secondary.name })).toHaveAttribute(
          "href",
          writerPage.secondary.href
        );
        for (const href of writerPage.links) await expect(main.locator(`a[href="${href}"]`).first()).toBeAttached();

        // The questions as shown are the content the JSON-LD is made from, word for word.
        const summaries = main.locator("details > summary h3");
        expect(await summaries.allTextContents()).toEqual(writerPage.faq.map((item) => item.question));
        expect(await main.locator("details > p").allTextContents()).toEqual(writerPage.faq.map((item) => item.answer));

        // The illustrations are decoration with a caption; their pictures lazy, sized and silent.
        const figures = main.locator("figure");
        expect(await figures.count()).toBeGreaterThanOrEqual(2);
        for (const figure of await figures.all()) {
          await expect(figure.locator(':scope > [aria-hidden="true"]')).toHaveCount(1);
          await expect(figure.locator("figcaption")).toContainText("مثال");
          await expect(figure.locator("a, button, [tabindex]")).toHaveCount(0);
        }
        expect(images.length).toBeGreaterThan(0);
        for (const image of images) expect(image).toEqual({ lazy: true, sized: true, decorative: true });

        expect(await badLinks(page), "links without a real href").toEqual([]);
        await expectNoHorizontalScroll(page);
        if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44").toEqual([]);
        await screenshot(page, `writers-${writerPage.name}-${variant.name}`);
        expectClean(guard);
      });
    }
  });
}

// Spot checks at the two widths in between (C4).
for (const width of [768, 1024]) {
  test.describe(`writer pages at ${width}`, () => {
    test.use(contextOptions({ width, height: 900, theme: width === 768 ? "light" : "dark" }));
    for (const writerPage of PAGES) {
      test(`${writerPage.name}: no horizontal scroll, one h1, clean`, async ({ page, baseURL }) => {
        const guard = await preparePage(page, baseURL);
        await open(page, writerPage.path);
        await expectOneH1(page);
        await expectNoHorizontalScroll(page);
        await screenshot(page, `writers-${writerPage.name}-${width}`);
        expectClean(guard);
      });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The call to action, for a guest and for a member.

test.describe("«ابدأ الكتابة الآن»", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

  test("a guest signs up and lands in the studio", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    const registered = [];
    // Sign-up is a write: answered here, never sent anywhere.
    await page.route(`${API}/api/identity/Register`, (route) => {
      registered.push(route.request().method());
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ result: { success: true }, accessToken: "visual-token" }),
      });
    });
    await open(page, "/authorsbenefits");
    await page.locator("main").getByRole("link", { name: CTA }).first().click();
    await expect(page).toHaveURL(/\/register$/);
    const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")));
    expect(saved.path).toBe(STUDIO);

    await page.locator("#username").fill("new_writer");
    await page.locator("#email").fill("writer@example.com");
    await page.locator("#displayName").fill("كاتبة جديدة");
    await page.locator("#password").fill("secret123");
    await page.locator("#confirmPassword").fill("secret123");
    // Phase 4: the sign-up form's 13+ consent.
    await page.getByRole("checkbox", { name: /عمري 13/ }).check();
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(new RegExp(`${STUDIO}$`));
    await studioShown(page);
    await screenshot(page, "writers-guest-signed-up-studio", { fullPage: false });
    expect(registered).toEqual(["POST"]);
    expect(await page.evaluate(() => sessionStorage.getItem("sard-return-path"))).toBeNull();
    expect(guard.errors).toEqual([]);
  });

  test("a guest who has an account signs in from the line under it and comes back to the studio", async ({ page, baseURL }) => {
    await preparePage(page, baseURL);
    await open(page, "/earnings");
    await page.locator("main").getByRole("link", { name: "سجّل الدخول" }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")));
    expect(saved.path).toBe(STUDIO);
  });

  for (const writerPage of PAGES) {
    test(`${writerPage.name}: a member goes straight to the studio`, async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const guard = await preparePage(page, baseURL);
      await open(page, writerPage.path);
      const main = page.locator("main");
      const ctas = main.getByRole("link", { name: CTA });
      await expect(ctas).toHaveCount(2);
      for (const link of await ctas.all()) await expect(link).toHaveAttribute("href", STUDIO);
      await expect(main.getByRole("link", { name: "سجّل الدخول" })).toHaveCount(0);
      await expect(main.getByText("يفتح «استوديو الكتابة»: رواياتك ومسوداتها وفصولها.").first()).toBeVisible();
      if (writerPage.name === "earnings") {
        await expect(main.getByRole("link", { name: "افتح محفظتك" })).toHaveAttribute(
          "href",
          `/profile/${ME.userName}?tab=points`
        );
      }
      await ctas.first().click();
      await expect(page).toHaveURL(new RegExp(`${STUDIO}$`));
      await studioShown(page);
      await screenshot(page, `writers-${writerPage.name}-member-studio`, { fullPage: false });
      expect(guard.errors).toEqual([]);
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard, C11 reduced motion.

test.describe("keyboard and motion", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "light" }));

  test("Tab reaches the call to action in order; «شروط السحب» jumps to the terms; a question opens and closes by key", async ({
    page,
    baseURL,
  }) => {
    const guard = await preparePage(page, baseURL);
    await open(page, "/earnings");

    // From the top of the page, past the skip link and the header, to the hero's three links in visual order.
    const names = [];
    for (let index = 0; index < 30 && !names.includes("سجّل الدخول"); index += 1) {
      await page.keyboard.press("Tab");
      const current = await focused(page);
      if (current) names.push(current.name);
    }
    const start = names.indexOf(CTA);
    expect(start, `Tab order: ${names.join(" | ")}`).toBeGreaterThan(0);
    expect(names.slice(start)).toEqual([CTA, "شروط السحب", "سجّل الدخول"]);
    // The focus ring shows (the base :focus-visible outline, not removed).
    expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)).not.toBe("none");

    // «شروط السحب» is a link to the section on this page.
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#withdraw$/);
    await expect(page.getByRole("heading", { level: 2, name: "شروط السحب" })).toBeInViewport();

    // A question: Enter opens it, Space closes it again.
    const first = page.locator("details").first();
    await first.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("open", "");
    await expect(first.locator("p")).toBeVisible();
    await page.keyboard.press("Space");
    await expect(first).not.toHaveAttribute("open", "");
    expectClean(guard);
  });

  for (const writerPage of PAGES) {
    test(`${writerPage.name}: reduced motion — nothing animates, the chevron turns at once`, async ({ page, baseURL }) => {
      const guard = await preparePage(page, baseURL, { reducedMotion: "reduce" });
      await open(page, writerPage.path);
      const chevron = page.locator("details summary svg").first();
      const duration = await chevron.evaluate((element) => parseFloat(getComputedStyle(element).transitionDuration));
      expect(duration).toBeLessThanOrEqual(0.01);
      // Opening a question starts only the global reduced-motion stand-ins: 1ms transitions (state layer, chevron).
      await page.locator("details summary").first().click();
      const durations = await page.evaluate(() =>
        document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0)
      );
      expect(durations.every((ms) => ms <= 1), `animation durations: ${durations.join(", ")}`).toBe(true);
      await expect(page.locator("details").first()).toHaveAttribute("open", "");
      expectClean(guard);
    });
  }
});
