import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { MY_LISTS, setSession } from "./fixtures/api.js";
import { VARIANTS, contextOptions, expectClean, focused, preparePage, screenshot } from "./harness.js";

// The sign-in and add-to-list sheets of Phase 1A (Sheet-based AuthRequiredModal, AddNovelToReadingListModal and
// CreateReadingListModal), opened from the novel page's «أضف لقائمة القراءة» now that the home (1A-b) no longer has
// an add-to-list button. C10 by keyboard, C11 without motion, and 1A-b's M3 (the create answer's real shape: the new
// list comes back chosen) and L3 (an empty name puts focus in the name field). Every write is answered here; the
// harness refuses any other non-GET.

const NOVEL = JSON.parse(readFileSync(new URL("../seo-meta/fixtures/novel.json", import.meta.url), "utf8"));
const NOVEL_PATH = `/novel/${encodeURIComponent(NOVEL.slug)}`;
const TOKEN = "sard-auth-token";
const API = "https://api-sareed.runasp.net";
const ADD = "أضف لقائمة القراءة";

const signIn = async (context, baseURL) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

const openNovel = async (page) => {
  await page.goto(NOVEL_PATH);
  await expect(page.getByRole("heading", { level: 1, name: NOVEL.title })).toBeVisible();
  await page.waitForLoadState("networkidle");
};

test.describe("reading-list sheets on the novel page", () => {
  test.use(contextOptions(VARIANTS[2])); // 1440 dark (the novel page is still legacy and dark)

  test("guest: «أضف لقائمة القراءة» opens the sign-in sheet; Escape closes it and gives focus back", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL);
    await openNovel(page);
    const add = page.getByRole("button", { name: ADD });
    await add.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "يجب تسجيل الدخول" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("لإضافة رواية إلى قائمة القراءة");
    await expect(sheet.getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
    await expect(sheet.getByRole("link", { name: "إنشاء حساب جديد" })).toHaveAttribute("href", "/register");
    expect((await focused(page)).inDialog).toBe(true);
    await screenshot(page, "reading-lists-auth-sheet-1440", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    expect((await focused(page)).name).toBe(ADD);
    expectClean(guard);
  });

  test("member: make a new list from the sheet (it comes back chosen) and add the novel to it", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const guard = await preparePage(page, baseURL);
    const created = {
      id: "7a1c2e3f-0000-4000-8000-000000000003",
      name: "قائمة جديدة للاختبار",
      description: null,
      isPublic: true,
      coverImageUrl: null,
      novelsCount: 0,
      followersCount: 0,
      createdAt: "2026-12-13T12:00:00Z",
    };
    let lists = MY_LISTS;
    const writes = [];
    // Her lists, with the new one once it exists (the sheet asks again after the create).
    await page.route(`${API}/api/readinglist/my-lists*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: lists, totalPages: 1, totalItemsCount: lists.length, itemsFrom: 1, itemsTo: lists.length }),
      })
    );
    await page.route(`${API}/api/readinglist/*/novels/*`, (route) => {
      writes.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
      return route.fulfill({ status: 200, contentType: "application/json", body: '{"success":true}' });
    });
    // POST /api/readinglist answers as the API does: { success, message, readingList } (1A-b, M3).
    await page.route(`${API}/api/readinglist`, (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      writes.push("POST /api/readinglist");
      lists = [...MY_LISTS, created];
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Reading list created successfully", readingList: created }),
      });
    });
    await openNovel(page);

    await page.getByRole("button", { name: ADD }).click();
    const sheet = page.getByRole("dialog", { name: "إضافة إلى قائمة قراءة" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("radio")).toHaveCount(MY_LISTS.length);
    const add = sheet.getByRole("button", { name: "إضافة", exact: true });
    await expect(add).toBeDisabled();
    await expect(sheet).toContainText("اختر قائمة لتضيف إليها الرواية.");
    await screenshot(page, "reading-lists-list-sheet-1440", { fullPage: false });

    // The create sheet opens over it, focus in its name field. An empty name says so under the field and puts focus
    // back in it (L3).
    await sheet.getByRole("button", { name: "قائمة جديدة" }).click();
    const create = page.getByRole("dialog", { name: "قائمة قراءة جديدة" });
    const nameField = create.getByRole("textbox", { name: "اسم القائمة" });
    await expect(create).toBeVisible();
    await expect(nameField).toBeFocused();
    await create.getByRole("button", { name: "إنشاء القائمة" }).click();
    await expect(create.getByText("اكتب اسم القائمة.")).toBeVisible();
    await expect(nameField).toBeFocused();
    await nameField.fill(created.name);
    await screenshot(page, "reading-lists-create-sheet-1440", { fullPage: false });
    await create.getByRole("button", { name: "إنشاء القائمة" }).click();
    await expect(create).toBeHidden();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم إنشاء القائمة" })).toBeVisible();

    // The new list is listed and chosen (M3: the id comes from readingList), so «إضافة» adds to it at once.
    await expect(sheet.getByRole("radio")).toHaveCount(MY_LISTS.length + 1);
    await expect(sheet.getByRole("radio", { name: new RegExp(created.name) })).toBeChecked();
    await expect(add).toBeEnabled();
    await add.click();
    await expect(sheet).toBeHidden();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تمت إضافة الرواية" })).toBeVisible();
    expect(writes).toEqual(["POST /api/readinglist", `POST /api/readinglist/${created.id}/novels/${NOVEL.id}`]);
    expectClean(guard);
  });
});

test.describe("reading-list sheets with reduced motion", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("the sign-in sheet appears without its slide", async ({ page, baseURL }) => {
    const guard = await preparePage(page, baseURL, { reducedMotion: "reduce" });
    await openNovel(page);
    await page.getByRole("button", { name: ADD }).click();
    await expect(page.getByRole("dialog", { name: "يجب تسجيل الدخول" })).toBeVisible();
    const longest = await page.evaluate(() =>
      Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
    );
    expect(longest, "no animation longer than 1ms").toBeLessThanOrEqual(1);
    expectClean(guard);
  });
});
