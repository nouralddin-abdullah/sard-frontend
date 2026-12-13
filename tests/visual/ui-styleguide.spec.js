import { expect, test } from "@playwright/test";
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

// The /__ui style guide (dev builds only): every src/ui primitive in every state. Phase 0B's checks
// (docs/design/page-inventory.md): C4 screenshots in four variants and inside each reader theme, C5 a clean console, C7
// one h1, C8 real links, C11 reduced motion, C12 touch targets, and the keyboard paths of the menu, sheet, tabs, star
// input, switch and segmented control, also inside each reader theme.

const READER_THEMES = ["light", "sepia", "dark"];
// The reader page colours (theme.css block 3), as getComputedStyle reports them.
const READER_SURFACE = { light: "rgb(255, 255, 255)", sepia: "rgb(244, 236, 216)", dark: "rgb(27, 27, 27)" };
const SECTIONS = 18;

const uiPath = (reader) => (reader ? `/__ui?reader=${reader}` : "/__ui");

const openUi = async (page, baseURL, reader = "", options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  await page.goto(uiPath(reader));
  await expect(page.getByRole("heading", { level: 1, name: "دليل المكوّنات" })).toBeVisible();
  return guard;
};

/** The structural checks shared by every full-page run. */
const checkPage = async (page, { phone }) => {
  expect(await expectOneH1(page)).toBe("دليل المكوّنات");
  await expect(page.locator("[data-section]")).toHaveCount(SECTIONS);
  await expectNoHorizontalScroll(page);
  expect(await badLinks(page), "links without a real href").toEqual([]);
  if (phone) expect(await smallTargets(page), "touch targets under 44×44").toEqual([]);
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 in the four variants.

for (const variant of VARIANTS) {
  test.describe(`/__ui at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("renders every primitive, clean, in RTL", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL);
      await settle(page);
      await expectDocument(page, variant.theme);
      await checkPage(page, { phone: variant.width < 600 });

      // format.js, as the page prints it.
      const format = (call) => page.locator(`[data-format="${call}"]`);
      await expect(format("formatNumber(1250)")).toHaveText("1,250");
      await expect(format("formatCompact(1200)")).toHaveText("1.2\u00A0ألف");
      await expect(format("formatScore(4.5)")).toHaveText("4.5");
      await expect(format("formatDate(2025-12-25)")).toHaveText("25 ديسمبر 2025");

      await screenshot(page, `ui-${variant.name}`);
      expectClean(guard);
    });
  });
}

// Inside each reader page theme (the data-reader-theme wrapper), on the dark site theme.
for (const reader of READER_THEMES) {
  for (const width of [390, 1440]) {
    test.describe(`/__ui in the ${reader} reader theme at ${width}`, () => {
      test.use(contextOptions({ width, height: width < 600 ? 844 : 900, theme: "dark" }));

      test("renders on the reader's page colours, clean", async ({ page, baseURL }) => {
        const guard = await openUi(page, baseURL, reader);
        await settle(page);
        const wrapper = page.locator(`[data-reader-theme="${reader}"]`);
        await expect(wrapper).toHaveCount(1);
        await expect(wrapper).toHaveCSS("background-color", READER_SURFACE[reader]);
        await expectDocument(page, "dark");
        await checkPage(page, { phone: width < 600 });
        await screenshot(page, `ui-reader-${reader}-${width}`);
        expectClean(guard);
      });
    });
  }
}

// Spot checks where the layouts change (C4).
for (const width of [768, 1024]) {
  test.describe(`/__ui at ${width}`, () => {
    test.use(contextOptions({ width, height: 900, theme: "dark" }));

    test("has no horizontal scroll", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL);
      await settle(page);
      await expectNoHorizontalScroll(page);
      await screenshot(page, `ui-${width}-dark`);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// C11: reduced motion. Nothing slides or shimmers.

for (const width of [390, 1440]) {
  test.describe(`/__ui with reduced motion at ${width}`, () => {
    test.use(contextOptions({ width, height: width < 600 ? 844 : 900, theme: "dark" }));

    test("stops the shimmer, the spinners and the sheet's slide", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, "", { reducedMotion: "reduce" });
      expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
      await settle(page);

      const skeleton = page.locator(".skeleton").first();
      await expect(skeleton).toHaveCSS("animation-name", "none");
      await expect(skeleton).toHaveCSS("background-image", "none");
      await expect(page.locator(".animate-spin").first()).toHaveCSS("animation-duration", "0.001s");

      await page.getByTestId("open-form-sheet").click();
      const dialog = page.getByRole("dialog", { name: "قائمة قراءة جديدة" });
      await expect(dialog).toBeVisible();
      const durations = await dialog.evaluate((element) => getComputedStyle(element).transitionDuration.split(", "));
      for (const duration of durations) expect(duration).toBe("0.001s");
      await screenshot(page, `ui-reduced-motion-sheet-${width}`, { fullPage: false });
      await page.keyboard.press("Escape");
      expectClean(guard);
    });
  });
}

test.describe("/__ui with motion", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

  test("shimmers and slides when motion is allowed (the reduced-motion run is a real difference)", async ({
    page,
    baseURL,
  }) => {
    const guard = await openUi(page, baseURL);
    await expect(page.locator(".skeleton").first()).toHaveCSS("animation-name", "sard-shimmer");
    await page.getByTestId("open-form-sheet").click();
    const dialog = page.getByRole("dialog", { name: "قائمة قراءة جديدة" });
    await expect(dialog).toBeVisible();
    const durations = await dialog.evaluate((element) => getComputedStyle(element).transitionDuration);
    expect(durations).toContain("0.2s");
    await page.keyboard.press("Escape");
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Fixes from the Phase 0B review (made in Phase 0C).

test.describe("0B review fixes on a desktop", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "light" }));

  test("a menu still shows, beside its trigger, when the positioning library fails to load", async ({ page, baseURL }) => {
    const guard = await openUi(page, baseURL);
    // The dev server serves the library as a pre-bundled dependency; a build as a chunk named after it.
    await page.route(/floating-ui|@floating-ui_dom/, (route) => route.abort("failed"));
    const trigger = page.getByRole("button", { name: "خيارات التعليق" });
    const menu = page.getByRole("menu", { name: "خيارات التعليق" });
    await trigger.click();
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute("data-placed", "");
    await expect(menu).toHaveCSS("opacity", "1");
    const box = await menu.boundingBox();
    const triggerBox = await trigger.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(triggerBox.y + triggerBox.height + 7);
    expect(box.x).toBeGreaterThanOrEqual(7);
    expect(box.x + box.width).toBeLessThanOrEqual(1440 - 7);
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    // The failed download is forgotten: once the library can load, menus are placed by it again.
    await page.unroute(/floating-ui|@floating-ui_dom/);
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    // The aborted request is the test's own doing.
    const unrelated = (error) => !/floating-ui|Failed to fetch dynamically imported module|Failed to load resource/i.test(error);
    expect(guard.errors.filter(unrelated)).toEqual([]);
  });

  test("an icon button's tooltip never shows over the menu it opened", async ({ page, baseURL }) => {
    const guard = await openUi(page, baseURL);
    const trigger = page.getByRole("button", { name: "خيارات التعليق" });
    const menu = page.getByRole("menu", { name: "خيارات التعليق" });
    const tip = page.locator('[popover="manual"]:popover-open');
    // By keyboard: focus shows the tooltip; opening the menu hides it.
    await trigger.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(tip).toHaveText("خيارات التعليق");
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
    await expect(tip).toHaveCount(0);
    // By mouse: hovering the trigger of an open menu shows no tooltip.
    await trigger.hover();
    await page.waitForTimeout(700);
    await expect(tip).toHaveCount(0);
    await page.keyboard.press("Escape");
    expectClean(guard);
  });

  test("the text area scrolls under its label's strip, never behind the label", async ({ page, baseURL }) => {
    const guard = await openUi(page, baseURL);
    const field = page.getByLabel("نبذة عنك");
    await field.fill(Array.from({ length: 30 }, (_, i) => `سطر ${i + 1} من النبذة`).join("\n"));
    await field.evaluate((element) => {
      element.style.setProperty("max-height", "160px");
      element.scrollTop = 80;
    });
    const label = await page.locator("label", { hasText: "نبذة عنك" }).boundingBox();
    const area = await field.boundingBox();
    expect(area.y).toBeGreaterThanOrEqual(label.y + label.height - 0.5);
    // A press on the strip above the text still focuses the field.
    await field.blur();
    const strip = field.locator("xpath=..");
    await strip.scrollIntoViewIfNeeded();
    const box = await strip.boundingBox();
    await page.mouse.click(box.x + 20, box.y + 4);
    await expect(field).toBeFocused();
    await screenshot(page, "ui-textarea-scrolled-1440-light", { locator: field.locator("xpath=.."), margin: 16 });
    expectClean(guard);
  });

  test("a disabled checked box keeps a visible mark in light", async ({ page, baseURL }) => {
    const guard = await openUi(page, baseURL);
    const box = page.getByRole("checkbox", { name: "معطّل" });
    await expect(box).toBeDisabled();
    await expect(box).toBeChecked();
    // on-surface at 38% under a surface-coloured check (not a white check on a 12% grey).
    const fill = await box.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(fill).toMatch(/0\.38\)$|oklab|color-mix|rgba\(18, 18, 18, 0\.38\)/);
    const mark = await box.evaluate((element) => getComputedStyle(element.nextElementSibling).color);
    expect(mark).toBe("rgb(255, 255, 255)");
    await screenshot(page, "ui-checkbox-disabled-1440-light", { locator: box.locator("xpath=../.."), margin: 12 });
    expectClean(guard);
  });

  test("a menu opened as a sheet doesn't stay «expanded» after a resize makes it a popover", async ({ page, baseURL }) => {
    const guard = await openUi(page, baseURL);
    await page.setViewportSize({ width: 600, height: 900 });
    const trigger = page.getByRole("button", { name: "خيارات التعليق" });
    await trigger.click();
    await expect(page.getByRole("dialog", { name: "خيارات التعليق" })).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("dialog", { name: "خيارات التعليق" })).toHaveCount(0);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Keyboard paths (C10 and Phase 0B's extra checks), on the site theme and inside each reader theme.

for (const reader of ["", ...READER_THEMES]) {
  const where = reader ? ` (${reader} reader theme)` : "";

  test.describe(`keyboard on desktop${where}`, () => {
    test.use(contextOptions({ width: 1440, height: 900, theme: "dark" }));

    test("Menu: arrows with wrap, Home/End, Escape returns focus, Tab and light dismiss close it", async ({
      page,
      baseURL,
    }) => {
      const guard = await openUi(page, baseURL, reader);
      const trigger = page.getByRole("button", { name: "خيارات التعليق" });
      const menu = page.getByRole("menu", { name: "خيارات التعليق" });
      const items = menu.getByRole("menuitem");

      await trigger.focus();
      await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
      await page.keyboard.press("Enter");
      await expect(menu).toBeVisible();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      await expect(items).toHaveCount(6);
      await expect(items.first()).toBeFocused();

      await page.keyboard.press("ArrowDown");
      await expect(items.nth(1)).toBeFocused();
      await page.keyboard.press("End");
      await expect(items.last()).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("ArrowUp");
      await expect(items.last()).toBeFocused();
      await page.keyboard.press("Home");
      await expect(items.first()).toBeFocused();

      // Placed under the trigger, 8 away, inside the viewport.
      await animationsDone(menu);
      const triggerBox = await trigger.boundingBox();
      const menuBox = await menu.boundingBox();
      expect(menuBox.y).toBeGreaterThanOrEqual(triggerBox.y + triggerBox.height + 7);
      expect(menuBox.x).toBeGreaterThanOrEqual(7);
      expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(1440 - 7);
      await screenshot(page, `ui-menu-open-1440${reader ? `-reader-${reader}` : ""}`, { fullPage: false });

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveAttribute("aria-expanded", "false");

      // ArrowUp on the trigger opens on the last item; choosing with Enter acts, closes and gives focus back.
      await page.keyboard.press("ArrowUp");
      await expect(items.last()).toBeFocused();
      await page.keyboard.press("Home");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(menu).toBeHidden();
      await expect(page.getByTestId("menu-result")).toHaveText("آخر اختيار: مشاركة");
      await expect(trigger).toBeFocused();

      // Tab closes it and moves on.
      await page.keyboard.press("ArrowDown");
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(menu).toBeHidden();
      expect((await focused(page))?.inMenu).toBe(false);

      // A click outside closes it; a second click on the trigger closes it too (no re-open).
      await trigger.click();
      await expect(menu).toBeVisible();
      await page.mouse.click(4, 4);
      await expect(menu).toBeHidden();
      await trigger.click();
      await expect(menu).toBeVisible();
      await trigger.click();
      await expect(menu).toBeHidden();
      expectClean(guard);
    });

    test("Sheet: focus to the first field, Tab trapped, scroll locked, Escape closes and returns focus", async ({
      page,
      baseURL,
    }) => {
      const guard = await openUi(page, baseURL, reader);
      const opener = page.getByTestId("open-form-sheet");
      await opener.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "قائمة قراءة جديدة" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByLabel("اسم القائمة")).toBeFocused();
      await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");

      for (let i = 0; i < 7; i += 1) {
        await page.keyboard.press("Tab");
        expect((await focused(page))?.inDialog, `Tab ${i + 1} stays in the dialog`).toBe(true);
      }
      for (let i = 0; i < 7; i += 1) {
        await page.keyboard.press("Shift+Tab");
        expect((await focused(page))?.inDialog, `Shift+Tab ${i + 1} stays in the dialog`).toBe(true);
      }

      // A form with input: the backdrop doesn't close it.
      await page.mouse.click(4, 4);
      await expect(dialog).toBeVisible();
      await animationsDone(dialog);
      await screenshot(page, `ui-sheet-open-1440${reader ? `-reader-${reader}` : ""}`, { fullPage: false });

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
      await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");

      // A read-only sheet: focus on its title; the backdrop closes it; focus returns.
      const info = page.getByTestId("open-info-sheet");
      await info.click();
      const infoDialog = page.getByRole("dialog", { name: "كيف تعمل النقاط؟" });
      await expect(infoDialog).toBeVisible();
      await expect(infoDialog.getByRole("heading", { name: "كيف تعمل النقاط؟" })).toBeFocused();
      await page.mouse.click(4, 4);
      await expect(infoDialog).toBeHidden();
      await expect(info).toBeFocused();

      // The × closes it too.
      await info.click();
      await infoDialog.getByRole("button", { name: "إغلاق" }).click();
      await expect(infoDialog).toBeHidden();
      await expect(info).toBeFocused();
      expectClean(guard);
    });

    test("ConfirmDialog: centered, focus on «إلغاء», Escape and confirm close it", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, reader);
      const opener = page.getByTestId("open-confirm");
      await opener.click();
      const dialog = page.getByRole("alertdialog", { name: "حذف التعليق؟" });
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleDescription("سيُحذف التعليق وكل الردود عليه نهائيًا.");
      await expect(dialog.getByRole("button", { name: "إلغاء" })).toBeFocused();
      await page.mouse.click(4, 4);
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();

      await opener.click();
      await animationsDone(dialog);
      await screenshot(page, `ui-confirm-1440${reader ? `-reader-${reader}` : ""}`, { fullPage: false });
      await dialog.getByRole("button", { name: "حذف" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByTestId("menu-result")).toHaveText("آخر اختيار: حذف");
      expectClean(guard);
    });

    test("Tabs: in RTL ArrowLeft goes to the next tab, Enter/Space choose, Home/End jump", async ({
      page,
      baseURL,
    }) => {
      const guard = await openUi(page, baseURL, reader);
      const tablist = page.getByRole("tablist", { name: "أقسام الرواية" });
      // A tab with a count is named «الفصول، 14» (the badge itself is decorative).
      const tab = (name) => tablist.getByRole("tab", { name: new RegExp(`^${name}(،|$)`) });
      const panel = page.getByRole("tabpanel");

      await tab("الفصول").focus();
      await expect(tablist.getByRole("tab", { name: "الفصول، 14", exact: true })).toHaveCount(1);
      await expect(tab("الفصول")).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("ArrowLeft");
      await expect(tab("المراجعات")).toBeFocused();
      // The next tab is the one to the left: the row reads right to left.
      expect((await tab("المراجعات").boundingBox()).x).toBeLessThan((await tab("الفصول").boundingBox()).x);
      // Manual activation: moving focus doesn't choose.
      await expect(tab("الفصول")).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("Enter");
      await expect(tab("المراجعات")).toHaveAttribute("aria-selected", "true");
      await expect(panel).toHaveText("مراجعات القرّاء تظهر هنا.");
      await expect(panel).toHaveAttribute("aria-labelledby", await tab("المراجعات").getAttribute("id"));

      await page.keyboard.press("ArrowRight");
      await expect(tab("الفصول")).toBeFocused();
      await page.keyboard.press(" ");
      await expect(tab("الفصول")).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("End");
      await expect(tab("موسوعة الرواية")).toBeFocused();
      await page.keyboard.press("ArrowLeft");
      await expect(tab("نبذة")).toBeFocused(); // wraps
      await page.keyboard.press("Home");
      await expect(tab("نبذة")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(panel).toHaveText("قصة عن أمير يعيش في الظل، وعن مدينة لا تنام.");

      // One tab stop: Tab leaves the row for the panel.
      await page.keyboard.press("Tab");
      await expect(panel).toBeFocused();

      // The indicator sits under the chosen label once it has slid.
      await page.waitForTimeout(300);
      const label = await tab("نبذة").locator("span").first().boundingBox();
      const bar = await tablist.locator("span.bg-accent").boundingBox();
      expect(Math.abs(bar.x - label.x)).toBeLessThan(1.5);
      expect(Math.abs(bar.width - label.width)).toBeLessThan(1.5);
      expectClean(guard);
    });

    test("StarRating input: in RTL ArrowLeft raises the value, Home/End, click", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, reader);
      const group = page.getByRole("radiogroup", { name: "تقييمك" });
      const star = (name) => group.getByRole("radio", { name, exact: true });

      await expect(star("4 نجوم")).toHaveAttribute("aria-checked", "true");
      await expect(group.getByRole("radio")).toHaveCount(5);
      expect((await star("5 نجوم").boundingBox()).x).toBeLessThan((await star("4 نجوم").boundingBox()).x);

      await star("4 نجوم").focus();
      await page.keyboard.press("ArrowLeft");
      await expect(star("5 نجوم")).toHaveAttribute("aria-checked", "true");
      await expect(star("5 نجوم")).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(star("3 نجوم")).toHaveAttribute("aria-checked", "true");
      await expect(star("3 نجوم")).toBeFocused();
      await page.keyboard.press("Home");
      await expect(star("نجمة واحدة")).toHaveAttribute("aria-checked", "true");
      await page.keyboard.press("End");
      await expect(star("5 نجوم")).toHaveAttribute("aria-checked", "true");
      await star("نجمتان").click();
      await expect(star("نجمتان")).toHaveAttribute("aria-checked", "true");
      await expect(group.locator('[aria-checked="true"]')).toHaveCount(1);
      await expect(page.getByText("إدخال (الأسهم تغيّر القيمة): 2")).toBeVisible();

      // Display stars: one image with the score in words.
      await expect(page.getByRole("img", { name: "التقييم 4.5 من 5" })).toBeVisible();
      expectClean(guard);
    });

    test("Switch and SegmentedControl: Space/Enter toggle, the row toggles, arrows choose (RTL)", async ({
      page,
      baseURL,
    }) => {
      const guard = await openUi(page, baseURL, reader);
      const toggle = page.getByRole("switch", { name: "الانتقال التلقائي للفصل التالي" });
      await expect(toggle).toHaveAttribute("aria-checked", "false");
      await toggle.focus();
      await page.keyboard.press(" ");
      await expect(toggle).toHaveAttribute("aria-checked", "true");
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-checked", "false");
      await page.getByText("الانتقال التلقائي للفصل التالي", { exact: true }).click();
      await expect(toggle).toHaveAttribute("aria-checked", "true");

      // On, the thumb sits at the inline end: the left in RTL.
      const track = await toggle.locator("span[aria-hidden]").boundingBox();
      await page.waitForTimeout(250);
      const thumb = await toggle.locator("span[aria-hidden] > span").boundingBox();
      expect(thumb.x + thumb.width / 2).toBeLessThan(track.x + track.width / 2);

      await expect(page.getByRole("switch", { name: "إشعارات الفصول الجديدة" })).toHaveAccessibleDescription(
        "نخبرك حين ينشر الكاتب فصلًا."
      );

      const period = page.getByRole("radiogroup", { name: "الفترة" });
      const option = (name) => period.getByRole("radio", { name, exact: true });
      await option("أسبوعي").focus();
      await page.keyboard.press("ArrowLeft");
      await expect(option("شهري")).toHaveAttribute("aria-checked", "true");
      await expect(option("شهري")).toBeFocused();
      expect((await option("شهري").boundingBox()).x).toBeLessThan((await option("أسبوعي").boundingBox()).x);
      await page.keyboard.press("ArrowRight");
      await expect(option("أسبوعي")).toHaveAttribute("aria-checked", "true");
      await page.keyboard.press("End");
      await expect(option("الكل")).toHaveAttribute("aria-checked", "true");
      await page.keyboard.press("ArrowDown");
      await expect(option("أسبوعي")).toHaveAttribute("aria-checked", "true"); // wraps
      await expect(period.locator('[tabindex="0"]')).toHaveCount(1);

      // The theme picker is the same control.
      const theme = page.getByRole("radiogroup", { name: "المظهر" });
      await theme.getByRole("radio", { name: "فاتح" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await page.keyboard.press("ArrowLeft");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(theme.getByRole("radio", { name: "داكن" })).toBeFocused();
      expectClean(guard);
    });

    test("Tooltip: an icon button's label shows on keyboard focus and hover", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, reader);
      const button = page.getByRole("button", { name: "الإشعارات" }).first();
      await button.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      const tip = page.locator('[popover="manual"]:popover-open');
      await expect(tip).toHaveText("الإشعارات");
      await animationsDone(tip);
      const tipBox = await tip.boundingBox();
      const buttonBox = await button.boundingBox();
      expect(tipBox.y).toBeGreaterThanOrEqual(buttonBox.y + buttonBox.height + 7);
      await screenshot(page, `ui-tooltip-1440${reader ? `-reader-${reader}` : ""}`, {
        locator: page.locator("[data-section=icon-buttons]"),
        margin: 48,
      });
      await page.keyboard.press("Escape");
      await expect(tip).toHaveCount(0);
      expectClean(guard);
    });
  });

  test.describe(`keyboard on a phone${where}`, () => {
    test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

    test("Menu as an action sheet: arrows, Home/End, Escape returns focus", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, reader);
      const trigger = page.getByRole("button", { name: "خيارات التعليق" });
      await trigger.click();
      const sheet = page.getByRole("dialog", { name: "خيارات التعليق" });
      await expect(sheet).toBeVisible();
      const items = sheet.getByRole("menu").getByRole("menuitem");
      await expect(items).toHaveCount(6);
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(items.nth(1)).toBeFocused();
      await page.keyboard.press("End");
      await expect(items.last()).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("Home");
      await expect(items.first()).toBeFocused();
      await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
      // A bottom sheet: it touches the bottom of the screen (once it has slid in).
      await animationsDone(sheet);
      const box = await sheet.boundingBox();
      expect(Math.round(box.y + box.height)).toBe(844);
      await screenshot(page, `ui-menu-sheet-390${reader ? `-reader-${reader}` : ""}`, { fullPage: false });

      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();

      // In the sheet the items are in the tab order: Tab moves through them (× included) and never leaves the dialog.
      await trigger.click();
      await expect(items.first()).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(items.nth(1)).toBeFocused();
      for (let i = 0; i < 8; i += 1) {
        await page.keyboard.press("Tab");
        expect((await focused(page))?.inDialog, `Tab ${i + 2} stays in the sheet`).toBe(true);
      }
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();

      await trigger.click();
      await sheet.getByRole("menuitem", { name: "مشاركة" }).click();
      await expect(sheet).toBeHidden();
      await expect(page.getByTestId("menu-result")).toHaveText("آخر اختيار: مشاركة");
      expectClean(guard);
    });

    test("Sheet as a bottom sheet: focus trap, scroll lock, Escape returns focus", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, reader);
      const opener = page.getByTestId("open-form-sheet");
      await opener.click();
      const dialog = page.getByRole("dialog", { name: "قائمة قراءة جديدة" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByLabel("اسم القائمة")).toBeFocused();
      await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press("Tab");
        expect((await focused(page))?.inDialog).toBe(true);
      }
      await animationsDone(dialog);
      const box = await dialog.boundingBox();
      expect(Math.round(box.y + box.height)).toBe(844);
      expect(Math.round(box.width)).toBe(390);
      expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
      await screenshot(page, `ui-sheet-open-390${reader ? `-reader-${reader}` : ""}`, { fullPage: false });
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
      expectClean(guard);
    });

    test("ConfirmDialog stays a centered dialog on a phone", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, reader);
      await page.getByTestId("open-confirm").click();
      const dialog = page.getByRole("alertdialog", { name: "حذف التعليق؟" });
      await expect(dialog).toBeVisible();
      await animationsDone(dialog);
      const box = await dialog.boundingBox();
      expect(Math.abs(box.y + box.height / 2 - 844 / 2)).toBeLessThan(2);
      expect(Math.round(box.width)).toBe(390 - 32);
      expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
      await screenshot(page, `ui-confirm-390${reader ? `-reader-${reader}` : ""}`, { fullPage: false });
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      expectClean(guard);
    });

    test("Tooltip never shows on touch", async ({ page, baseURL }) => {
      const guard = await openUi(page, baseURL, reader);
      const button = page.getByRole("button", { name: "الإشعارات" }).first();
      await button.tap();
      await page.waitForTimeout(700);
      await expect(page.locator('[popover="manual"]')).toHaveCount(0);
      expectClean(guard);
    });
  });
}
