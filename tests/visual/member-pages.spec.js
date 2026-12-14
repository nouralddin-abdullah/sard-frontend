import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import {
  EMPTY_LIST_ID,
  GIFT_MESSAGE,
  GIFT_TRANSACTION_ID,
  LIBRARY,
  LISTS,
  LIST_ID,
  NOTIFICATIONS,
  NOTIFICATION_TYPES,
  OTHER_LIST_ID,
  PRIVATE_LIST_ID,
  memberApi,
  memberState,
} from "./fixtures/member.js";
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
import { groupNotifications, monthHeading } from "../../src/pages/notifications/notification-list.js";

// Phase 3A, the member pages (docs/design/page-inventory.md §5.0 and "Phase 3A"): /library, a reading list
// (/reading-list/:id and /profile/:username/list/:id) and /notifications. C4 screenshots in four variants (plus 768 and
// 1024), C5 a clean console, C7 one h1, C8 real links, C10 keyboard (the «⋮» menus, the confirm dialogs, the edit
// sheet), C11 reduced motion, C12 touch targets; guests, empty states, errors with retries, long lists and their next
// pages; every write against mocks (fixtures/member.js records them); and the phase's own checks: marking one
// notification read and marking all read take the unread dot off the header's bell and the bottom nav, and each
// notification type leads where the server's link says (the deep-link matrix). The head tags of these noindex pages are
// checked on a build, where react-helmet-async works as in production: member-pages-meta.build.spec.js.

const TOKEN = "sard-auth-token";
const UNREAD = NOTIFICATIONS.filter((item) => !item.isRead).length;
const FIRST_PAGE = NOTIFICATIONS.slice(0, 20);

const signIn = async (context, baseURL) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** Prepares the page with the member fixtures (the visual harness's network guard under them); returns { guard, state }. */
const prepare = async (page, baseURL, options = {}, overrides = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await memberApi(page, memberState(overrides));
  return { guard, state };
};

const open = async (page, path, ready) => {
  await page.goto(path);
  if (ready) await expect(ready).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

const shot = async (page, name) => {
  await settle(page);
  return screenshot(page, name);
};

const hrefs = (locator) => locator.evaluateAll((links) => links.map((link) => decodeURI(link.getAttribute("href"))));

/** The shell's notifications link: the header's bell from 1024, the bottom nav's below. */
const bell = (page) => page.locator('header a[href="/notifications"], [data-bottom-nav] a[href="/notifications"]').filter({ visible: true });
/** The shell's unread dots (the bell's, the bottom nav's), as drawn. */
const shellDots = (page) => page.locator("header span.bg-accent.ring-surface, [data-bottom-nav] span.bg-accent.ring-surface").filter({ visible: true });
const bellLabel = (count) => (count > 0 ? `الإشعارات، ${count} غير مقروءة` : "الإشعارات");

/** The structure checks every page gets (C4, C7, C8, C12). */
const expectStructure = async (page, variant, h1) => {
  await expectDocument(page, variant.theme);
  expect(await expectOneH1(page)).toBe(h1);
  expect(await badLinks(page), "links without a real href").toEqual([]);
  await expectNoHorizontalScroll(page);
  if (variant.width < 600) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44").toEqual([]);
};

/** What has focus, read again until it matches: Menu moves focus in the popover's async toggle event. */
const focusName = (page) => async () => (await focused(page))?.name;
const focusInDialog = (page) => async () => Boolean((await focused(page))?.inDialog);

const libraryRows = (page) => page.getByRole("list", { name: "روايات مكتبتك" }).getByRole("listitem");
const notificationLinks = (page) => page.locator("main section ul > li a[href]");

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 for each page and state, in the four variants.

for (const variant of VARIANTS) {
  test.describe(`member pages at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("/library: «أكمل القراءة», then every novel with her progress; «عرض المزيد» loads the rest", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/library", libraryRows(page).first());
      await expect(page).toHaveTitle("مكتبتي | سرد");
      await expectStructure(page, variant, "مكتبتي");
      expect(await page.locator("main h2").filter({ visible: true }).allTextContents()).toEqual(["أكمل القراءة", "كل الروايات في مكتبتك"]);
      const first = LIBRARY[0];
      const chapter = `/novel/${first.slug}/chapter/${first.lastReadChapterId}`;
      expect(await hrefs(page.getByRole("link", { name: "أكمل القراءة", exact: true }))).toEqual([chapter]);
      await expect(page.getByText("24 رواية")).toBeVisible();
      await expect(libraryRows(page)).toHaveCount(20);
      // Each row is one link to the chapter she stopped at, with her progress; new chapters and a muted novel show.
      expect((await hrefs(libraryRows(page).locator("a[href]:not([role])").first()))[0]).toBe(chapter);
      await expect(libraryRows(page).nth(0)).toContainText("فصل جديد");
      await expect(libraryRows(page).nth(4)).toContainText("3 فصول جديدة");
      await expect(libraryRows(page).nth(8)).toContainText("12 فصلًا جديدًا");
      await expect(libraryRows(page).nth(1).getByRole("img", { name: "إشعارات الفصول الجديدة متوقفة" })).toBeVisible();
      await expect(libraryRows(page).nth(0).getByRole("button", { name: `خيارات «${first.title}»` })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `member-library-${variant.name}-top`, { fullPage: false });
      await shot(page, `member-library-${variant.name}`);
      // The rest (page 2 of 2): «عرض المزيد» presses itself near the screen's end, or by a click.
      const more = page.getByRole("button", { name: "عرض المزيد" });
      if (await more.isVisible()) await more.click();
      await expect(libraryRows(page)).toHaveCount(24);
      await expect(more).toHaveCount(0);
      expect(state.requests).toContain("/api/library/reading-progress?pageNumber=2&pageSize=20");
      expectClean(guard);
    });

    test("/library as a guest: the sign-in state, and nothing is asked", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/library", page.getByRole("heading", { level: 1 }));
      await expect(page).toHaveTitle("مكتبتي | سرد");
      await expectStructure(page, variant, "المكتبة");
      await expect(page.getByText("سجّل الدخول لترى مكتبتك")).toBeVisible();
      await expect(page.locator("main").getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
      expect(state.requests).toEqual([]);
      await shot(page, `member-library-guest-${variant.name}`);
      expectClean(guard);
    });

    test("/library, empty and failed: never an empty library for a failure; the retry loads it", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, {}, { library: [] });
      await open(page, "/library", page.getByText("لم تبدأ بقراءة أي رواية بعد"));
      await expectStructure(page, variant, "مكتبتي");
      await expect(page.getByRole("link", { name: "اكتشف الروايات" })).toHaveAttribute("href", "/search");
      await shot(page, `member-library-empty-${variant.name}`);

      state.library = LIBRARY.slice(0, 3);
      state.fail.add("library");
      await page.reload();
      // The request's own Arabic message (useGetReadingHistory), else the page's.
      const failure = page.getByRole("alert").filter({ hasText: "تعذّر تحميل سجل القراءة" });
      await expect(failure).toBeVisible({ timeout: 20000 });
      await expect(page.getByText("لم تبدأ بقراءة أي رواية بعد")).toHaveCount(0);
      await expectStructure(page, variant, "مكتبتي");
      await shot(page, `member-library-error-${variant.name}`);
      state.fail.delete("library");
      await failure.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(libraryRows(page)).toHaveCount(3);
      // Errors are expected here: the two 503s.
      expect(guard.errors.filter((error) => !error.includes("503"))).toEqual([]);
    });

    test("/notifications: grouped by date, unread marked, the gift's message, «عرض المزيد»", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/notifications", notificationLinks(page).first());
      await expect(page).toHaveTitle("الإشعارات | سرد");
      await expectStructure(page, variant, "الإشعارات");
      const headings = groupNotifications(FIRST_PAGE).map((group) =>
        ({ today: "اليوم", yesterday: "أمس", week: "آخر 7 أيام" })[group.key] ?? monthHeading(group.key)
      );
      expect(await page.locator("main h2").filter({ visible: true }).allTextContents()).toEqual(headings);
      await expect(notificationLinks(page)).toHaveCount(20);
      // Unread rows say so to screen readers (and show the dot); the header's bell says how many.
      await expect(page.locator("main a").filter({ hasText: "غير مقروء" })).toHaveCount(FIRST_PAGE.filter((item) => !item.isRead).length);
      await expect(bell(page)).toHaveAttribute("aria-label", bellLabel(UNREAD));
      await expect(page.getByText(GIFT_MESSAGE)).toHaveAttribute("dir", "auto");
      await expect(page.getByRole("button", { name: "إبلاغ عن الرسالة" })).toHaveCount(1);
      await expect(page.getByRole("button", { name: "تحديد الكل كمقروء" })).toBeEnabled();
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `member-notifications-${variant.name}-top`, { fullPage: false });
      await shot(page, `member-notifications-${variant.name}`);
      const more = page.getByRole("button", { name: "عرض المزيد" });
      if (await more.isVisible()) await more.click();
      await expect(notificationLinks(page)).toHaveCount(25);
      expect(state.requests).toContain("/api/notifications?pageNumber=2&pageSize=20");
      expectClean(guard);
    });

    test("/notifications as a guest: the sign-in state, and nothing is asked", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/notifications", page.getByRole("heading", { level: 1 }));
      await expect(page).toHaveTitle("الإشعارات | سرد");
      await expectStructure(page, variant, "الإشعارات");
      await expect(page.getByText("سجّل الدخول لترى إشعاراتك")).toBeVisible();
      expect(state.requests).toEqual([]);
      await shot(page, `member-notifications-guest-${variant.name}`);
      expectClean(guard);
    });

    test("/notifications, empty and failed, then a next page that fails", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, {}, { notifications: [] });
      await open(page, "/notifications", page.getByText("لا إشعارات بعد"));
      await expectStructure(page, variant, "الإشعارات");
      await expect(page.getByRole("button", { name: "تحديد الكل كمقروء" })).toHaveCount(0);
      await shot(page, `member-notifications-empty-${variant.name}`);

      state.notifications = NOTIFICATIONS.map((item) => ({ ...item }));
      state.fail.add("notifications");
      await page.reload();
      const failure = page.getByRole("alert").filter({ hasText: "تعذّر تحميل الإشعارات" });
      await expect(failure).toBeVisible({ timeout: 20000 });
      await expect(page.getByText("لا إشعارات بعد")).toHaveCount(0);
      await expectStructure(page, variant, "الإشعارات");
      await shot(page, `member-notifications-error-${variant.name}`);
      state.fail.delete("notifications");
      state.failNext.add("notifications");
      await failure.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(notificationLinks(page)).toHaveCount(20);
      // Page 2 fails: the rows stay, with the error and its retry under them.
      const more = page.getByRole("button", { name: "عرض المزيد" });
      if (await more.isVisible()) await more.click();
      const nextFailure = page.getByRole("alert").filter({ hasText: "تعذّر تحميل الإشعارات" });
      await expect(nextFailure).toBeVisible({ timeout: 20000 });
      await expect(notificationLinks(page)).toHaveCount(20);
      state.failNext.delete("notifications");
      await nextFailure.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(notificationLinks(page)).toHaveCount(25);
      expect(guard.errors.filter((error) => !error.includes("503"))).toEqual([]);
    });

    test("a reading list, her own: the header, edit and delete, six novels with their «⋮»", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      const list = LISTS[LIST_ID];
      await open(page, `/reading-list/${LIST_ID}`, page.getByRole("heading", { level: 1 }));
      await expectStructure(page, variant, list.name);
      await expect(page.getByRole("button", { name: "تعديل القائمة" })).toBeVisible();
      await expect(page.getByRole("button", { name: "حذف القائمة" })).toBeVisible();
      await expect(page.getByRole("button", { name: "متابعة القائمة" })).toHaveCount(0);
      await expect(page.locator("main header").getByText("عامة", { exact: true })).toBeVisible();
      await expect(page.getByText("6 روايات").first()).toBeVisible();
      await expect(page.getByRole("link", { name: `صاحب القائمة: ${list.ownerDisplayName}` })).toHaveAttribute("href", `/profile/${list.ownerUserName}`);
      const rows = page.getByRole("list", { name: `روايات قائمة «${list.name}»` }).getByRole("listitem");
      await expect(rows).toHaveCount(6);
      expect(await hrefs(rows.locator("a[href]:not([role])"))).toEqual(list.novels.map((novel) => `/novel/${novel.slug}`));
      await expect(rows.first().getByRole("img", { name: "التقييم 4.5 من 5" })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `member-list-owner-${variant.name}-top`, { fullPage: false });
      await shot(page, `member-list-owner-${variant.name}`);
      expectClean(guard);
    });

    test("someone else's list, opened from a profile: back to the profile, follow", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      const list = LISTS[OTHER_LIST_ID];
      await open(page, `/profile/noor_reads/list/${OTHER_LIST_ID}`, page.getByRole("heading", { level: 1 }));
      await expectStructure(page, variant, list.name);
      await expect(page.getByRole("link", { name: "العودة إلى الملف الشخصي" })).toHaveAttribute("href", "/profile/noor_reads");
      await expect(page.getByRole("button", { name: "متابعة القائمة" })).toBeVisible();
      await expect(page.getByRole("button", { name: "تعديل القائمة" })).toHaveCount(0);
      await expect(page.getByText("1,250 متابعًا")).toBeVisible();
      await expect(page.getByRole("img", { name: `غلاف قائمة «${list.name}»` })).toBeVisible();
      await shot(page, `member-list-other-${variant.name}`);
      expectClean(guard);
    });

    test("a reading list as a guest: following asks her to sign in", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, `/reading-list/${OTHER_LIST_ID}`, page.getByRole("heading", { level: 1 }));
      await expectStructure(page, variant, LISTS[OTHER_LIST_ID].name);
      await page.getByRole("button", { name: "متابعة القائمة" }).click();
      const sheet = page.getByRole("dialog", { name: "يجب تسجيل الدخول" });
      await expect(sheet).toBeVisible();
      await expect(sheet).toContainText("لمتابعة قائمة القراءة");
      await animationsDone(sheet);
      await screenshot(page, `member-list-guest-follow-${variant.name}`, { fullPage: false });
      expect(state.writes).toEqual([]);
      expectClean(guard);
    });

    test("a reading list: empty, not found, failed", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL);
      await open(page, `/reading-list/${EMPTY_LIST_ID}`, page.getByText("لا روايات في هذه القائمة بعد"));
      await expectStructure(page, variant, LISTS[EMPTY_LIST_ID].name);
      await expect(page.locator("main header").getByText("خاصة", { exact: true })).toBeVisible();
      await shot(page, `member-list-empty-${variant.name}`);

      await open(page, "/reading-list/7a1c2e3f-0000-4000-8000-0000000000ff", page.getByRole("heading", { level: 1 }));
      await expectStructure(page, variant, "القائمة غير موجودة");
      await shot(page, `member-list-not-found-${variant.name}`);

      // An id that can't be one (400) is not found too, asked once, never retried.
      await open(page, "/reading-list/abc", page.getByRole("heading", { level: 1, name: "القائمة غير موجودة" }));
      await expect(page.getByRole("button", { name: "إعادة المحاولة" })).toHaveCount(0);
      expect(state.requests.filter((request) => request === "/api/readinglist/abc")).toHaveLength(1);

      // Someone else's private list (403 ReadingListPrivate): its own state at once, the ways home and to the library,
      // no retry, asked once.
      const started = Date.now();
      await open(page, `/reading-list/${PRIVATE_LIST_ID}`, page.getByRole("heading", { level: 1, name: "هذه القائمة خاصة" }));
      expect(Date.now() - started, "no retries before it shows").toBeLessThan(4000);
      await expectStructure(page, variant, "هذه القائمة خاصة");
      await expect(page.getByText("لا يراها إلا صاحبها.")).toBeVisible();
      await expect(page.locator("main").getByRole("link", { name: "الصفحة الرئيسية", exact: true })).toHaveAttribute("href", "/");
      await expect(page.locator("main").getByRole("link", { name: "مكتبتي" })).toHaveAttribute("href", "/library");
      await expect(page.getByRole("button", { name: "إعادة المحاولة" })).toHaveCount(0);
      expect(state.requests.filter((request) => request === `/api/readinglist/${PRIVATE_LIST_ID}`)).toHaveLength(1);
      await shot(page, `member-list-private-${variant.name}`);

      state.fail.add("list");
      await open(page, `/reading-list/${OTHER_LIST_ID}`, page.getByRole("alert").filter({ hasText: "تعذّر تحميل القائمة" }));
      await expectStructure(page, variant, "قائمة القراءة");
      await shot(page, `member-list-error-${variant.name}`);
      state.fail.delete("list");
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(LISTS[OTHER_LIST_ID].name);
      expect(guard.errors.filter((error) => !/status of (503|404|403|400)/.test(error))).toEqual([]);
    });

    test("a private list, for a guest: the same state, and the sign-in isn't asked for", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, `/reading-list/${PRIVATE_LIST_ID}`, page.getByRole("heading", { level: 1, name: "هذه القائمة خاصة" }));
      await expectStructure(page, variant, "هذه القائمة خاصة");
      await shot(page, `member-list-private-guest-${variant.name}`);
      expect(guard.errors.filter((error) => !error.includes("status of 403"))).toEqual([]);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The notifications' deep links (each type against the server's actionUrl) and the unread dot of the shell.

test.describe("notifications: where each leads, and the unread dot", () => {
  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test.describe(variant.name, () => {
      test.use(contextOptions(variant));

      test("every type links to its target (the server's link, the novel's current slug)", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL);
        await open(page, "/notifications", notificationLinks(page).first());
        for (const { item, expected } of NOTIFICATION_TYPES) {
          const link = page.locator("main a[href]").filter({ hasText: item.message });
          await expect(link, item.type).toHaveCount(1);
          expect((await hrefs(link))[0], `${item.type} (${item.id})`).toBe(expected);
        }
        expectClean(guard);
      });

      test("opening one marks it read: the shell's count goes at once; «تحديد الكل كمقروء» clears every dot", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL);
        await open(page, "/notifications", notificationLinks(page).first());
        await expect(bell(page)).toHaveAttribute("aria-label", bellLabel(UNREAD));
        await expect(shellDots(page)).toHaveCount(1);
        // A row opens where it leads (the followed list) and is read: one PATCH, and one less on the bell.
        const followed = NOTIFICATION_TYPES.find((entry) => entry.item.type === "ReadingListFollowed").item;
        const row = () => page.locator("main a[href]").filter({ hasText: followed.message });
        await expect(row()).toContainText("غير مقروء");
        await row().click();
        await expect(page).toHaveURL(new RegExp(`/reading-list/${LIST_ID}$`));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(LISTS[LIST_ID].name);
        await expect(bell(page)).toHaveAttribute("aria-label", bellLabel(UNREAD - 1));
        expect(state.writes).toEqual([`PATCH /api/notifications/${followed.id}/read`]);
        await screenshot(page, `member-notifications-one-read-${variant.name}`, { fullPage: false });
        await page.goBack();
        await expect(row()).toBeVisible();
        await expect(row()).not.toContainText("غير مقروء");

        await page.getByRole("button", { name: "تحديد الكل كمقروء" }).click();
        await expect(bell(page)).toHaveAttribute("aria-label", bellLabel(0));
        await expect(page.locator("main a").filter({ hasText: "غير مقروء" })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "تحديد الكل كمقروء" })).toBeDisabled();
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم تحديد كل الإشعارات كمقروءة" })).toBeVisible();
        expect(state.writes).toEqual([`PATCH /api/notifications/${followed.id}/read`, "PATCH /api/notifications/read-all"]);
        // The dot is gone from the bell (the header's from 1024, the bottom nav's below).
        await expect(shellDots(page)).toHaveCount(0);
        await page.evaluate(() => window.scrollTo(0, 0));
        await screenshot(page, `member-notifications-all-read-${variant.name}`, { fullPage: false });
        expectClean(guard);
      });

      test("refused: the dots come back and the reason is said, with a retry", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        // The read's refusal comes 1.5 s later, once the opened list has replaced the notifications: still said.
        const { guard, state } = await prepare(page, baseURL, {}, { refuse: new Set(["read", "readAll"]), readDelay: 1500 });
        await open(page, "/notifications", notificationLinks(page).first());
        const followed = NOTIFICATION_TYPES.find((entry) => entry.item.type === "ReadingListFollowed").item;
        await page.locator("main a[href]").filter({ hasText: followed.message }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(LISTS[LIST_ID].name);
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تعذّر تحديد الإشعار كمقروء." })).toBeVisible();
        await expect(bell(page)).toHaveAttribute("aria-label", bellLabel(UNREAD));
        state.readDelay = 0;
        await page.goBack();
        await expect(page.locator("main a[href]").filter({ hasText: followed.message })).toContainText("غير مقروء");

        await page.getByRole("button", { name: "تحديد الكل كمقروء" }).click();
        const toast = page.locator("[data-sonner-toast]").filter({ hasText: "تعذّر تحديد الإشعارات كمقروءة." });
        await expect(toast).toBeVisible();
        await expect(toast.getByRole("button", { name: "إعادة المحاولة" })).toBeVisible();
        await expect(page.locator("main a").filter({ hasText: "غير مقروء" })).toHaveCount(FIRST_PAGE.filter((item) => !item.isRead).length);
        await expect(bell(page)).toHaveAttribute("aria-label", bellLabel(UNREAD));
        await screenshot(page, `member-notifications-refused-${variant.name}`, { fullPage: false });
        // The retry goes through once the server agrees.
        state.refuse.clear();
        await toast.getByRole("button", { name: "إعادة المحاولة" }).click();
        await expect(bell(page)).toHaveAttribute("aria-label", bellLabel(0));
        expect(state.writes.filter((write) => write.endsWith("read-all"))).toHaveLength(2);
        expect(guard.errors.filter((error) => !error.includes("500"))).toEqual([]);
      });

      test("a notification that arrives before «عرض المزيد» doesn't repeat a row; year-old ones are dated in Arabic", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const arrival = { ...NOTIFICATIONS[6], id: "e0000000-0000-4000-8000-000000000999", message: "سلمى بدأ بمتابعتك", actorDisplayName: "سلمى" };
        const { guard } = await prepare(page, baseURL, {}, { arrival });
        await open(page, "/notifications", notificationLinks(page).first());
        await expect(notificationLinks(page)).toHaveCount(20);
        const more = page.getByRole("button", { name: "عرض المزيد" });
        if (await more.isVisible()) await more.click();
        // Page 2 (by offset) starts with page 1's last again: it is listed once (25 rows, the 25 there were).
        await expect(notificationLinks(page)).toHaveCount(25);
        const messages = await notificationLinks(page).allTextContents();
        expect(new Set(messages).size, "no row twice").toBe(messages.length);
        // The two oldest (over a year): a date with an Arabic month, no Latin letters.
        const oldest = page.locator("main section ul > li").last();
        await expect(oldest.locator("time")).toHaveText(/^\d{1,2}\s[\u0600-\u06FF]+\s\d{4}$/);
        await expect(oldest).not.toContainText(/[A-Za-z]/);
        await screenshot(page, `member-notifications-old-dates-${variant.name}`, { locator: page.locator("main section").last(), margin: 8 });
        // No "two children with the same key" from React, nothing else on the console.
        expectClean(guard);
      });

      test("the gift's message is reported by the gift's id, without opening the notification", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL);
        const reports = [];
        await page.route("https://api-sareed.runasp.net/api/reports", (route) => {
          reports.push(route.request().postDataJSON());
          return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: "r1", status: "Open" }) });
        });
        await open(page, "/notifications", notificationLinks(page).first());
        await page.getByRole("button", { name: "إبلاغ عن الرسالة" }).click();
        const report = page.getByRole("dialog", { name: "الإبلاغ عن رسالة هدية" });
        await expect(report).toBeVisible();
        await report.getByText("محتوى مزعج أو إعلاني").click();
        await report.getByRole("button", { name: "إرسال البلاغ" }).click();
        await expect(page.getByText("تم إرسال البلاغ، شكراً لك. سيراجعه فريق سرد.")).toBeVisible();
        expect(reports).toEqual([{ targetType: "GiftMessage", targetId: GIFT_TRANSACTION_ID, reason: "Spam", details: null }]);
        await expect(page).toHaveURL(/\/notifications$/);
        expectClean(guard);
      });
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Writes: the library's «⋮», the list's owner and a follower. Every one against fixtures/member.js.

test.describe("library and list actions", () => {
  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test.describe(variant.name, () => {
      test.use(contextOptions(variant));

      test("removing a novel from the library is confirmed, then the row goes", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL);
        await open(page, "/library", libraryRows(page).first());
        const item = LIBRARY[3];
        const trigger = libraryRows(page).nth(3).getByRole("button", { name: `خيارات «${item.title}»` });
        await trigger.click();
        const menu = page.getByRole("menu", { name: `خيارات «${item.title}»` });
        await expect(menu).toBeVisible();
        expect(await hrefs(menu.getByRole("menuitem", { name: "أكمل القراءة" }))).toEqual([`/novel/${item.slug}/chapter/${item.lastReadChapterId}`]);
        expect(await hrefs(menu.getByRole("menuitem", { name: "صفحة الرواية" }))).toEqual([`/novel/${item.slug}`]);
        await animationsDone(menu);
        await screenshot(page, `member-library-menu-${variant.name}`, { fullPage: false });
        await menu.getByRole("menuitem", { name: "إزالة من المكتبة" }).click();
        const dialog = page.getByRole("alertdialog", { name: "إزالة من المكتبة؟" });
        await expect(dialog).toBeVisible();
        await expect(dialog).toContainText(`ستُزال «${item.title}» من مكتبتك`);
        await expect.poll(focusName(page)).toBe("إلغاء");
        await animationsDone(dialog);
        await screenshot(page, `member-library-remove-confirm-${variant.name}`, { fullPage: false });
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        expect(state.writes).toEqual([]);

        await trigger.click();
        await menu.getByRole("menuitem", { name: "إزالة من المكتبة" }).click();
        await dialog.getByRole("button", { name: "إزالة" }).click();
        await expect(dialog).toBeHidden();
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: `أُزيلت «${item.title}» من مكتبتك` })).toBeVisible();
        expect(state.writes).toEqual([`DELETE /api/library/novel/${item.novelId}`]);
        await expect(page.getByText("23 رواية")).toBeVisible();
        await expect(libraryRows(page).filter({ hasText: item.title })).toHaveCount(0);
        // Its «⋮» is gone with it: focus is on the list's heading, not lost to the page.
        await expect.poll(focusName(page)).toBe("كل الروايات في مكتبتك");
        expectClean(guard);
      });

      test("new-chapter notifications: turned off and on from the «⋮», at once; a refusal flips back and says why", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL);
        await open(page, "/library", libraryRows(page).first());
        const item = LIBRARY[0];
        const row = libraryRows(page).first();
        const trigger = row.getByRole("button", { name: `خيارات «${item.title}»` });
        const muted = row.getByRole("img", { name: "إشعارات الفصول الجديدة متوقفة" });
        await expect(muted).toHaveCount(0);

        // Off: the crossed bell shows at once, the PATCH says false, and a toast says what it means.
        await trigger.click();
        await page.getByRole("menuitem", { name: "إيقاف إشعارات الفصول الجديدة" }).click();
        await expect(muted).toBeVisible();
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: `لن تصلك إشعارات فصول «${item.title}» الجديدة` })).toBeVisible();
        expect(state.writes).toEqual([`PATCH /api/library/novel/${item.novelId} {"notifyNewChapters":false}`]);
        await screenshot(page, `member-library-muted-${variant.name}`, { fullPage: false });

        // The «⋮» now offers to turn them back on.
        await trigger.click();
        const unmute = page.getByRole("menuitem", { name: "تشغيل إشعارات الفصول الجديدة" });
        await expect(unmute).toBeVisible();
        await animationsDone(page.getByRole("menu", { name: `خيارات «${item.title}»` }));
        await screenshot(page, `member-library-unmute-menu-${variant.name}`, { fullPage: false });

        // Refused (500): the bell flips back to muted, and the toast says what failed, with a retry.
        state.refuse.add("notify");
        await unmute.click();
        const failed = page.locator("[data-sonner-toast]").filter({ hasText: "تعذّر تشغيل إشعارات الفصول الجديدة. حاول مرة أخرى." });
        await expect(failed).toBeVisible();
        await expect(muted).toBeVisible();
        await screenshot(page, `member-library-unmute-refused-${variant.name}`, { fullPage: false });
        state.refuse.delete("notify");
        await failed.getByRole("button", { name: "إعادة المحاولة" }).click();
        await expect(muted).toHaveCount(0);
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: `ستصلك إشعارات فصول «${item.title}» الجديدة` })).toBeVisible();
        expect(state.writes.slice(1)).toEqual([
          `PATCH /api/library/novel/${item.novelId} {"notifyNewChapters":true}`,
          `PATCH /api/library/novel/${item.novelId} {"notifyNewChapters":true}`,
        ]);

        // Not in her library any more (404 NotInLibrary): the API's reason, and no retry.
        state.refuse.add("notInLibrary");
        await trigger.click();
        await page.getByRole("menuitem", { name: "إيقاف إشعارات الفصول الجديدة" }).click();
        const gone = page.locator("[data-sonner-toast]").filter({ hasText: "هذه الرواية ليست في مكتبتك." });
        await expect(gone).toBeVisible();
        await expect(gone.getByRole("button", { name: "إعادة المحاولة" })).toHaveCount(0);
        expect(guard.errors.filter((error) => !/status of (500|404)/.test(error))).toEqual([]);
        expect(guard.network.unmocked).toEqual([]);
      });

      test("the last novel removed: the empty state, with focus on its heading; a year-old read is dated in Arabic", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL, {}, { library: [LIBRARY[23]] });
        const item = LIBRARY[23];
        await open(page, "/library", libraryRows(page).first());
        const facts = libraryRows(page).first();
        await expect(facts).toContainText(/آخر قراءة \d{1,2}\s[\u0600-\u06FF]+\s\d{4}/);
        await expect(facts).not.toContainText(/[A-Za-z]/);
        await screenshot(page, `member-library-old-date-${variant.name}`, { locator: facts, margin: 8 });
        await facts.getByRole("button", { name: `خيارات «${item.title}»` }).click();
        await page.getByRole("menuitem", { name: "إزالة من المكتبة" }).click();
        await page.getByRole("alertdialog", { name: "إزالة من المكتبة؟" }).getByRole("button", { name: "إزالة" }).click();
        await expect(page.getByRole("heading", { level: 2, name: "لم تبدأ بقراءة أي رواية بعد" })).toBeVisible();
        await expect.poll(focusName(page)).toBe("لم تبدأ بقراءة أي رواية بعد");
        expectClean(guard);
      });

      test("«أضف إلى قائمة» from the library opens the add-to-list sheet and adds the novel", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL);
        await open(page, "/library", libraryRows(page).first());
        const item = LIBRARY[0];
        await libraryRows(page).first().getByRole("button", { name: `خيارات «${item.title}»` }).click();
        await page.getByRole("menuitem", { name: "أضف إلى قائمة" }).click();
        const sheet = page.getByRole("dialog", { name: "إضافة إلى قائمة قراءة" });
        await expect(sheet).toBeVisible();
        await sheet.getByRole("radio").first().check();
        await sheet.getByRole("button", { name: "إضافة", exact: true }).click();
        await expect(sheet).toBeHidden();
        expect(state.writes).toEqual([`POST /api/readinglist/${LIST_ID}/novels/${item.novelId}`]);
        expectClean(guard);
      });

      test("her list: edit (name, privacy) in the sheet, a refused name said in it; remove a novel; delete", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL);
        await open(page, `/reading-list/${LIST_ID}`, page.getByRole("heading", { level: 1 }));
        const edit = page.getByRole("button", { name: "تعديل القائمة" });
        await edit.click();
        const sheet = page.getByRole("dialog", { name: "تعديل قائمة القراءة" });
        await expect(sheet).toBeVisible();
        const name = sheet.getByRole("textbox", { name: "اسم القائمة" });
        await expect(name).toHaveValue(LISTS[LIST_ID].name);
        await expect(name).toBeFocused();
        const save = sheet.getByRole("button", { name: "حفظ التغييرات" });
        await expect(save).toBeDisabled();
        await name.fill("روايات لا تُنسى");
        await sheet.getByRole("radio", { name: "خاصة" }).click();
        await expect(sheet.getByText("القائمة الخاصة لا يراها غيرك")).toBeVisible();
        await expect(save).toBeEnabled();
        await animationsDone(sheet);
        await screenshot(page, `member-list-edit-${variant.name}`, { fullPage: false });
        // Refused (a list of hers has the name): said in the sheet, which keeps what she typed.
        state.refuse.add("update");
        await save.click();
        await expect(sheet.getByRole("alert")).toHaveText("لديك قائمة بنفس الاسم بالفعل.");
        await expect(name).toHaveValue("روايات لا تُنسى");
        state.refuse.delete("update");
        await save.click();
        await expect(sheet).toBeHidden();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("روايات لا تُنسى");
        await expect(page.locator("main header").getByText("خاصة", { exact: true })).toBeVisible();
        const patches = state.writes.filter((write) => write.startsWith("PATCH"));
        expect(patches).toHaveLength(2);
        expect(JSON.parse(patches[1].slice(patches[1].indexOf("{")))).toEqual({ name: "روايات لا تُنسى", isPublic: "false" });
        await expect.poll(focusName(page)).toBe("تعديل القائمة");

        // Remove a novel (confirmed).
        const novel = LISTS[LIST_ID].novels[2];
        await page.getByRole("button", { name: `خيارات «${novel.title}»` }).click();
        await page.getByRole("menuitem", { name: "إزالة من القائمة" }).click();
        const confirm = page.getByRole("alertdialog", { name: "إزالة الرواية من القائمة؟" });
        await confirm.getByRole("button", { name: "إزالة" }).click();
        await expect(confirm).toBeHidden();
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: "أُزيلت الرواية من القائمة" })).toBeVisible();
        await expect(page.getByRole("link", { name: new RegExp(novel.title) })).toHaveCount(0);
        await expect.poll(focusName(page)).toBe("الروايات في هذه القائمة");
        expect(state.writes.at(-1)).toBe(`DELETE /api/readinglist/${LIST_ID}/novels/${novel.novelId}`);

        // Delete the list (confirmed): back to her profile.
        await page.getByRole("button", { name: "حذف القائمة" }).click();
        const remove = page.getByRole("alertdialog", { name: "حذف القائمة؟" });
        await expect(remove).toContainText("ستُحذف قائمة «روايات لا تُنسى» ومتابعوها نهائيًا");
        await animationsDone(remove);
        await screenshot(page, `member-list-delete-confirm-${variant.name}`, { fullPage: false });
        // Clean up to here (but the refused save's 400); the (legacy) profile page it leads to asks for what these
        // fixtures don't serve.
        expect(guard.errors.filter((error) => !error.includes("status of 400"))).toEqual([]);
        expect(guard.network.unmocked).toEqual([]);
        await remove.getByRole("button", { name: "حذف" }).click();
        await expect(page).toHaveURL(/\/profile\/layla-noor$/);
        expect(state.writes.at(-1)).toBe(`DELETE /api/readinglist/${LIST_ID}`);
      });

      test("someone else's list: follow, unfollow; a refusal is said", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL);
        await open(page, `/reading-list/${OTHER_LIST_ID}`, page.getByRole("heading", { level: 1 }));
        await page.getByRole("button", { name: "متابعة القائمة" }).click();
        await expect(page.getByRole("button", { name: "إلغاء المتابعة" })).toBeVisible();
        await expect(page.getByText("1,251 متابعًا")).toBeVisible();
        await page.getByRole("button", { name: "إلغاء المتابعة" }).click();
        await expect(page.getByRole("button", { name: "متابعة القائمة" })).toBeVisible();
        await expect(page.getByText("1,250 متابعًا")).toBeVisible();
        expect(state.writes).toEqual([
          `POST /api/readinglist/${OTHER_LIST_ID}/follow`,
          `DELETE /api/readinglist/${OTHER_LIST_ID}/unfollow`,
        ]);
        state.refuse.add("follow");
        await page.getByRole("button", { name: "متابعة القائمة" }).click();
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تعذّرت متابعة القائمة. حاول مرة أخرى." })).toBeVisible();
        await expect(page.getByRole("button", { name: "متابعة القائمة" })).toBeVisible();
        // The follow goes through but the list's refetch after it fails: the list on screen stays (never the error).
        // Waits for that failed refetch itself: networkidle was reached long before, so waiting for it returned at once
        // and the check below sometimes ran before the refetch was sent (3 requests, not 4).
        state.refuse.delete("follow");
        state.fail.add("list");
        const refetchFailed = page.waitForResponse(
          (response) => new URL(response.url()).pathname === `/api/readinglist/${OTHER_LIST_ID}` && response.status() === 503
        );
        await page.getByRole("button", { name: "متابعة القائمة" }).click();
        await expect.poll(() => state.writes.filter((write) => write.endsWith("/follow"))).toHaveLength(3);
        await refetchFailed;
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(LISTS[OTHER_LIST_ID].name);
        await expect(page.getByRole("list", { name: `روايات قائمة «${LISTS[OTHER_LIST_ID].name}»` }).getByRole("listitem")).toHaveCount(3);
        await expect(page.getByText("تعذّر تحميل القائمة")).toHaveCount(0);
        expect(state.requests.filter((request) => request === `/api/readinglist/${OTHER_LIST_ID}`).length).toBeGreaterThan(3);
        expect(guard.errors.filter((error) => !/status of (500|503)/.test(error))).toEqual([]);
      });
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard, C11 reduced motion, and the 768 and 1024 spot checks.

test.describe("keyboard (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a library row's «⋮»: Enter opens it on the first item, arrows move, Escape closes and gives focus back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/library", libraryRows(page).first());
    const item = LIBRARY[0];
    const trigger = libraryRows(page).first().getByRole("button", { name: `خيارات «${item.title}»` });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu", { name: `خيارات «${item.title}»` });
    await expect(menu).toBeVisible();
    await expect.poll(focusName(page)).toBe("أكمل القراءة");
    await page.keyboard.press("ArrowDown");
    await expect.poll(focusName(page)).toBe("صفحة الرواية");
    await page.keyboard.press("End");
    await expect.poll(focusName(page)).toBe("إزالة من المكتبة");
    await page.keyboard.press("ArrowDown");
    await expect.poll(focusName(page)).toBe("أكمل القراءة");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect.poll(focusName(page)).toBe(`خيارات «${item.title}»`);
    // The confirm: focus on «إلغاء», Escape closes it and focus is back on the «⋮».
    await page.keyboard.press("ArrowUp");
    await expect.poll(focusName(page)).toBe("إزالة من المكتبة");
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("alertdialog", { name: "إزالة من المكتبة؟" });
    await expect(dialog).toBeVisible();
    await expect.poll(focusName(page)).toBe("إلغاء");
    await page.keyboard.press("Tab");
    await expect.poll(focusName(page)).toBe("إزالة");
    await page.keyboard.press("Tab");
    await expect.poll(focusInDialog(page)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect.poll(focusName(page)).toBe(`خيارات «${item.title}»`);
    expectClean(guard);
  });

  test("Tab reaches «تحديد الكل كمقروء» and the rows in order; Enter on a row opens it and marks it read", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/notifications", notificationLinks(page).first());
    const markAll = page.getByRole("button", { name: "تحديد الكل كمقروء" });
    await markAll.focus();
    await page.keyboard.press("Tab");
    const first = NOTIFICATION_TYPES[0];
    await expect.poll(focusName(page)).toContain(first.item.message);
    // The row shows the focus ring (the link's ::before, around the row).
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement, "::before").outlineStyle);
    expect(ring).toBe("solid");
    await page.keyboard.press("Tab");
    await expect.poll(focusName(page)).toContain(NOTIFICATION_TYPES[1].item.message);
    // Enter on a row opens it and marks it read (the followed list: a page with fixtures).
    const followed = NOTIFICATION_TYPES.find((entry) => entry.item.type === "ReadingListFollowed").item;
    await page.locator("main a[href]").filter({ hasText: followed.message }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/reading-list/${LIST_ID}$`));
    expect(state.writes).toEqual([`PATCH /api/notifications/${followed.id}/read`]);
    expectClean(guard);
  });

  test("the edit sheet: focus in the name, Escape closes it and gives focus back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, `/reading-list/${LIST_ID}`, page.getByRole("heading", { level: 1 }));
    await page.getByRole("button", { name: "تعديل القائمة" }).focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "تعديل قائمة القراءة" });
    await expect(sheet.getByRole("textbox", { name: "اسم القائمة" })).toBeFocused();
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press("Tab");
      await expect.poll(focusInDialog(page), "Tab stays in the sheet").toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect.poll(focusName(page)).toBe("تعديل القائمة");
    expectClean(guard);
  });
});

test.describe("reduced motion", () => {
  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test.describe(variant.name, () => {
      test.use(contextOptions(variant));

      test("skeletons don't shimmer, and the menu and the confirm appear without sliding", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL, { reducedMotion: "reduce" });
        // Hold the library back, to see its skeleton.
        let release;
        const held = new Promise((resolve) => {
          release = resolve;
        });
        await page.route("https://api-sareed.runasp.net/api/library/reading-progress*", async (route) => {
          await held;
          return route.fallback();
        });
        await page.goto("/library");
        const skeleton = page.locator('main [aria-busy="true"] .skeleton').first();
        await expect(skeleton).toBeVisible();
        expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
        await screenshot(page, `member-library-loading-${variant.name}`, { fullPage: false });
        release();
        await expect(libraryRows(page).first()).toBeVisible();
        const item = LIBRARY[0];
        await libraryRows(page).first().getByRole("button", { name: `خيارات «${item.title}»` }).click();
        await page.getByRole("menuitem", { name: "إزالة من المكتبة" }).click();
        await expect(page.getByRole("alertdialog", { name: "إزالة من المكتبة؟" })).toBeVisible();
        const longest = await page.evaluate(() =>
          Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
        );
        expect(longest, "no animation longer than 1ms").toBeLessThanOrEqual(1);
        const transitions = await page.evaluate(() =>
          [...document.querySelectorAll("dialog[open], dialog[open] *")]
            .map((element) => getComputedStyle(element).transitionDuration.split(",").map((value) => parseFloat(value) * 1000))
            .flat()
            .filter((ms) => ms > 1)
        );
        expect(transitions, "no transition longer than 1ms").toEqual([]);
        expectClean(guard);
      });

      test("the notifications' skeleton doesn't shimmer either", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL, { reducedMotion: "reduce" });
        let release;
        const held = new Promise((resolve) => {
          release = resolve;
        });
        await page.route("https://api-sareed.runasp.net/api/notifications?*", async (route) => {
          await held;
          return route.fallback();
        });
        await page.goto("/notifications");
        const skeleton = page.locator('main [aria-busy="true"] .skeleton').first();
        await expect(skeleton).toBeVisible();
        expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
        await screenshot(page, `member-notifications-loading-${variant.name}`, { fullPage: false });
        release();
        await expect(notificationLinks(page).first()).toBeVisible();
        expectClean(guard);
      });
    });
  }
});

for (const width of [768, 1024]) {
  test.describe(`spot check at ${width}`, () => {
    test.use(contextOptions({ width, height: 1000, theme: width === 768 ? "dark" : "light" }));
    for (const [name, path, ready] of [
      ["library", "/library", (page) => libraryRows(page).first()],
      ["notifications", "/notifications", (page) => notificationLinks(page).first()],
      ["list", `/reading-list/${LIST_ID}`, (page) => page.getByRole("heading", { level: 1 })],
    ]) {
      test(`${name}: no horizontal scroll, one h1, real links`, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL);
        await open(page, path, ready(page));
        await expectNoHorizontalScroll(page);
        await expectOneH1(page);
        expect(await badLinks(page)).toEqual([]);
        await page.evaluate(() => window.scrollTo(0, 0));
        await screenshot(page, `member-${name}-${width}`, { fullPage: false });
        expectClean(guard);
      });
    }
  });
}
