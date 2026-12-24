import { expect, test } from "@playwright/test";
import { mockReports, reportsOf } from "./fixtures/reports.js";
import {
  VARIANTS,
  animationsDone,
  badLinks,
  contextOptions,
  expectClean,
  expectDocument,
  expectNoHorizontalScroll,
  expectOneH1,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

// The reports page (/admin/reports) in the four variants: the list with what matters in it (a long answer of Sardawi's,
// a member, a comment that is gone), each question, and the empty state. What the page does: tests/admin-reports.spec.js.

for (const variant of VARIANTS) {
  test.describe(variant.name, () => {
    test.use(contextOptions(variant));

    const open = async ({ page, context, baseURL }, reports) => {
      await context.addCookies([{ name: "sard-auth-token", value: "visual-token", url: baseURL }]);
      const guards = await preparePage(page, baseURL);
      const state = await mockReports(page, { reports });
      await page.goto("/admin/reports");
      await expect(page.locator("main h1")).toHaveText("البلاغات");
      await settle(page);
      return { guards, state };
    };

    const checkPage = async (page) => {
      await expectDocument(page, variant.theme);
      await expectNoHorizontalScroll(page);
      await expectOneH1(page);
      expect(await badLinks(page)).toEqual([]);
      if (variant.width < 600) expect(await smallTargets(page, { root: "main" })).toEqual([]);
    };

    test("the list, a removed comment and the questions", async ({ page, context, baseURL }) => {
      const { guards } = await open({ page, context, baseURL });
      await checkPage(page);
      await screenshot(page, `reports/list-${variant.name}`);

      const ask = async (card, button, name, prepare) => {
        await card.getByRole("button", { name: button }).click();
        const dialog = page.getByRole("alertdialog");
        await expect(dialog).toBeVisible();
        if (prepare) await prepare(dialog);
        await animationsDone(dialog);
        await expectNoHorizontalScroll(page);
        if (variant.width < 600) expect(await smallTargets(page, { root: "dialog[open]" })).toEqual([]);
        await screenshot(page, `reports/${name}-${variant.name}`, { fullPage: false });
        return dialog;
      };
      const cards = page.getByRole("article");
      const suspend = await ask(cards.first(), "إيقاف الحساب", "suspend", (dialog) =>
        dialog.getByRole("radio", { name: "7 أيام" }).click()
      );
      await suspend.getByRole("button", { name: "إلغاء" }).click();
      const novel = await ask(cards.last(), "حذف الرواية", "remove-novel");
      await novel.getByRole("button", { name: "إلغاء" }).click();
      const remove = await ask(cards.first(), "حذف التعليق", "remove");
      await remove.getByRole("button", { name: "حذف التعليق" }).click();
      await expect(page.getByText("حُذف التعليق").first()).toBeVisible();
      await expect(remove).toBeHidden();
      await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 15_000 });
      await checkPage(page);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await screenshot(page, `reports/removed-${variant.name}`);
      expectClean(guards);
    });

    test("nothing to read", async ({ page, context, baseURL }) => {
      const { guards } = await open({ page, context, baseURL }, reportsOf().slice(0, 0));
      await expect(page.getByText("لا توجد بلاغات مفتوحة")).toBeVisible();
      await checkPage(page);
      await screenshot(page, `reports/empty-${variant.name}`, { fullPage: false });
      expectClean(guards);
    });
  });
}
