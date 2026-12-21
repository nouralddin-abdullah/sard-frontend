/* global Buffer */
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import {
  BLOCKED,
  BLOCKED_POST,
  COMMENTS,
  FOLLOWERS,
  GONE_POST_ID,
  MISSING_NAME,
  MY_LISTS,
  MY_WORKS,
  OLD_NAME,
  OTHER,
  OWNER,
  POSTS,
  TRANSACTIONS,
  UNAVAILABLE_POST_ID,
  WITHDRAWALS,
  profileApi,
  profileState,
} from "./fixtures/profile.js";
import {
  VARIANTS,
  animationsDone,
  badLinks,
  contextOptions,
  expectDocument,
  expectNoHorizontalScroll,
  expectOneH1,
  focused,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

// Phases 3B and 3C, the profile and its wallet (docs/design/page-inventory.md §5.0, "Phase 3B: Profile" and "Phase 3C:
// Wallet"): /profile/:username for a guest, a member and the owner; each route tab (?tab=about-me | my-works |
// reading-lists | points) and its states (empty, failed with a retry, loading, long lists and their next pages); a
// profile that doesn't exist, a member she blocked, a renamed member, and a shared post (?post=). C4 screenshots in four
// variants (plus 768 and 1024), C5 a clean console, C7 one h1, C8 real links, C10 keyboard (menus, sheets that trap
// focus and give it back), C11 reduced motion, C12 touch targets; every write against mocks (fixtures/profile.js
// records them). The head tags (title, canonical, robots) are checked on a build, where react-helmet-async works as in
// production: tests/seo-meta.build.spec.js (an author, against the golden capture) and profile-meta.build.spec.js.

const TOKEN = "sard-auth-token";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

const signIn = async (context, baseURL) => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** Prepares the page with the profile fixtures (the visual harness's guard under them); returns { guard, state }. */
const prepare = async (page, baseURL, options = {}, overrides = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await profileApi(page, profileState(overrides));
  return { guard, state };
};

const open = async (page, path, ready = page.locator("main h1")) => {
  await page.goto(path);
  await expect(ready).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

const shot = async (page, name) => {
  await settle(page);
  return screenshot(page, name);
};

/** Console and page errors, but for the browser's own line about a status the test asked for. */
const expectClean = ({ errors, network }, statuses = []) => {
  const pattern = statuses.length ? new RegExp(`status of (${statuses.join("|")})`) : null;
  expect(errors.filter((error) => !pattern || !pattern.test(error)), "console errors / page errors").toEqual([]);
  expect(network.unmocked, "API calls without a fixture").toEqual([]);
  expect(network.blocked, "requests blocked by the guard").toEqual([]);
};

/** The structure checks every state gets (C4, C7, C8, C12). */
const expectStructure = async (page, variant, h1) => {
  await expectDocument(page, variant.theme);
  expect(await expectOneH1(page)).toBe(h1);
  expect(await badLinks(page), "links without a real href").toEqual([]);
  await expectNoHorizontalScroll(page);
  if (variant.width < 600) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44").toEqual([]);
};

const tabsNav = (page) => page.getByRole("navigation", { name: "أقسام الملف الشخصي" });
const posts = (page) => page.locator("main section ul > li > article");
const hrefs = (locator) => locator.evaluateAll((links) => links.map((link) => decodeURI(link.getAttribute("href"))));
const toast = (page, text) => page.locator("[data-sonner-toast]").filter({ hasText: text });
const focusName = (page) => async () => (await focused(page))?.name;
const focusInDialog = (page) => async () => Boolean((await focused(page))?.inDialog);
/** The element that has focus: its tag and its data-post / data-request (null on <body>). */
const focusedTarget = (page) => () =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    return { tag: element.tagName.toLowerCase(), post: element.dataset.post ?? null, request: element.dataset.request ?? null, text: element.textContent.trim() };
  });
/** A time of day as the wallet writes it after the date: «في 3:05 م» (no-break spaces, kept on one line). */
const TIME = /في\s\d{1,2}:\d{2}\s(ص|م)/;
/** A file dragged onto `target` and dropped there, as from the desktop (a DataTransfer with the file). */
const dropFile = async (page, target, { name, mimeType, buffer }, { drop = true } = {}) => {
  const dataTransfer = await page.evaluateHandle(
    ({ name, mimeType, base64 }) => {
      const transfer = new DataTransfer();
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      transfer.items.add(new File([bytes], name, { type: mimeType }));
      return transfer;
    },
    { name, mimeType, base64: buffer.toString("base64") }
  );
  await target.dispatchEvent("dragenter", { dataTransfer });
  await target.dispatchEvent("dragover", { dataTransfer });
  if (drop) await target.dispatchEvent("drop", { dataTransfer });
};
/** The recharge sheet on its second step (the payment and its proof), from the wallet tab. */
const toRechargeProof = async (page) => {
  await page.getByRole("button", { name: "شحن النقاط" }).click();
  const sheet = page.getByRole("dialog", { name: "شحن النقاط" });
  await sheet.getByRole("button", { name: "متابعة" }).click();
  await expect(sheet).toContainText("الخطوة 2 من 2");
  return sheet;
};

/** «عرض المزيد»: pressed by hand when it hasn't pressed itself near the screen's end. */
const loadMore = async (page) => {
  const more = page.locator("main").getByRole("button", { name: "عرض المزيد" });
  if (await more.isVisible()) await more.click();
};

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 for each state, in the four variants.

for (const variant of VARIANTS) {
  test.describe(`profile at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("a guest on an author's profile: the header, the tabs as links, the posts and their next pages", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/profile/layla-noor", posts(page).first());
      await expectStructure(page, variant, "ليلى نور");
      await expect(page.locator("main").getByText("@layla-noor")).toBeVisible();
      await expect(page.locator("main").getByText(OWNER.userBio)).toBeVisible();
      await expect(page.locator("main").getByText("في سرد منذ مايو 2026")).toBeVisible();
      // The links: X opens the page (a new tab), Discord is copied; Facebook isn't set.
      await expect(page.getByRole("link", { name: "إكس" })).toHaveAttribute("href", OWNER.twitterUrl);
      await expect(page.getByRole("link", { name: "إكس" })).toHaveAttribute("target", "_blank");
      await expect(page.getByRole("button", { name: /ديسكورد/ })).toBeVisible();
      // The counts, Western digits; followers and following open the lists.
      const stats = page.getByRole("group", { name: "أرقام الحساب" });
      await expect(stats.getByRole("button", { name: /86\s*المتابِعون/ })).toBeVisible();
      await expect(stats.getByRole("button", { name: /12\s*يتابع/ })).toBeVisible();
      await expect(stats).toContainText("27");
      // A guest can follow (and is asked to sign in), but has no account menu; and no wallet tab.
      await expect(page.locator("main").getByRole("button", { name: "تابع", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "خيارات الحساب" })).toHaveCount(0);
      expect(await hrefs(tabsNav(page).getByRole("link"))).toEqual([
        "/profile/layla-noor",
        "/profile/layla-noor?tab=my-works",
        "/profile/layla-noor?tab=reading-lists",
      ]);
      await expect(tabsNav(page).getByRole("link", { name: "المنشورات" })).toHaveAttribute("aria-current", "page");
      // Ten posts, then the rest by «عرض المزيد» (two more pages).
      await expect(posts(page)).toHaveCount(10);
      await expect(posts(page).first()).toContainText("كتبت اليوم الفصل الأخير");
      await expect(posts(page).first().getByRole("button", { name: "إعجاب، 1,250 إعجابًا" })).toBeVisible();
      await expect(posts(page).nth(1).getByRole("link", { name: "مدينة بلا ساعات" })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `profile-guest-${variant.name}-top`, { fullPage: false });
      await shot(page, `profile-guest-${variant.name}`);
      await loadMore(page);
      await expect(posts(page)).toHaveCount(20);
      await loadMore(page);
      await expect(posts(page)).toHaveCount(25);
      await expect(page.locator("main").getByRole("button", { name: "عرض المزيد" })).toHaveCount(0);
      expect(state.requests).toContain(`/api/posts/user/${OWNER.id}?pageSize=10&pageNumber=3`);
      expect(state.writes).toEqual([]);
      expectClean(guard);
    });

    test("her own profile: «تعديل الملف», the prompt to write, every tab with the wallet", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page, "/profile/layla-noor", posts(page).first());
      await expectStructure(page, variant, "ليلى نور");
      await expect(page.getByRole("link", { name: "تعديل الملف" })).toHaveAttribute("href", "/settings");
      await expect(page.getByRole("button", { name: "تابع", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "اكتب منشورك…" })).toBeVisible();
      // Her comments list is hidden from others (#61): its count keeps a lock, said to a screen reader.
      await expect(page.getByRole("group", { name: "أرقام الحساب" })).toContainText("مخفية عن الآخرين");
      expect(await hrefs(tabsNav(page).getByRole("link"))).toEqual([
        "/profile/layla-noor",
        "/profile/layla-noor?tab=my-works",
        "/profile/layla-noor?tab=reading-lists",
        "/profile/layla-noor?tab=points",
      ]);
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `profile-owner-${variant.name}-top`, { fullPage: false });
      await shot(page, `profile-owner-${variant.name}`);
      expectClean(guard);
    });

    test("her works: a grid of links, the hidden one marked, the way to the studio", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page, "/profile/layla-noor?tab=my-works", page.getByRole("list", { name: "أعمال ليلى نور" }));
      await expectStructure(page, variant, "ليلى نور");
      const tiles = page.getByRole("list", { name: "أعمال ليلى نور" }).getByRole("link");
      expect(await hrefs(tiles)).toEqual(MY_WORKS.map((work) => `/novel/${work.slug}`));
      await expect(tiles.nth(2)).toContainText("مخفية");
      await expect(page.locator("main").getByRole("link", { name: /استوديو الكتابة/ })).toHaveAttribute("href", "/dashboard/works");
      await shot(page, `profile-works-${variant.name}`);
      expectClean(guard);
    });

    test("her reading lists: hers (private marked) with «قائمة جديدة» and the next page, then those she follows", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/profile/layla-noor?tab=reading-lists", page.getByRole("list", { name: "قوائمي" }));
      await expectStructure(page, variant, "ليلى نور");
      expect(await page.locator("main h2").filter({ visible: true }).allTextContents()).toEqual(["قوائمي", "قوائم أتابعها"]);
      const mine = page.getByRole("list", { name: "قوائمي" });
      expect((await hrefs(mine.getByRole("link")))[0]).toBe(`/reading-list/${MY_LISTS[0].id}`);
      await expect(mine.getByRole("listitem").nth(1)).toContainText("خاصة");
      await expect(page.getByRole("list", { name: "قوائم أتابعها" })).toContainText("أفضل الفانتازيا العربية");
      await shot(page, `profile-lists-${variant.name}`);
      // 12 a page; «عرض المزيد» (by hand, or by itself near the screen's end) brings the last two.
      await loadMore(page);
      await expect(mine.getByRole("listitem")).toHaveCount(14);
      expect(state.requests).toContain("/api/readinglist/my-lists?pageNumber=2&pageSize=12");
      expectClean(guard);
    });

    test("her wallet: the balance as the app writes it, the history with its signs, the withdrawals' states", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/profile/layla-noor?tab=points", page.getByRole("list", { name: "سجل المعاملات" }));
      await expectStructure(page, variant, "ليلى نور");
      await expect(page.locator("[data-balance]")).toHaveText("6,500");
      const history = page.getByRole("list", { name: "سجل المعاملات" });
      await expect(history.getByRole("listitem")).toHaveCount(20);
      await expect(history.getByRole("listitem").nth(0)).toContainText("+150");
      await expect(history.getByRole("listitem").nth(0)).toContainText("وردة ×3");
      await expect(history.getByRole("listitem").nth(1)).toContainText("−50");
      await expect(history.getByRole("listitem").nth(2)).toContainText("+5,000");
      // Each movement's time of day and its reference, for support (as the old table had them).
      await expect(history.getByRole("listitem").nth(0)).toContainText(TIME);
      await expect(history.getByRole("listitem").nth(0)).toContainText(`#${TRANSACTIONS[0].id.split("-")[0]}`);
      // No Eastern Arabic digits anywhere in the wallet.
      expect(await page.locator("main").innerText()).not.toMatch(/[٠-٩]/);
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `profile-wallet-${variant.name}-top`, { fullPage: false });
      await shot(page, `profile-wallet-${variant.name}`);
      await page.getByRole("tab", { name: "سجل السحب" }).click();
      const withdrawals = page.getByRole("list", { name: "سجل السحب" });
      await expect(withdrawals.getByRole("listitem")).toHaveCount(WITHDRAWALS.length);
      await expect(withdrawals.getByRole("listitem").nth(0)).toContainText("قيد المراجعة");
      await expect(withdrawals.getByRole("listitem").nth(1)).toContainText("مقبول");
      await expect(withdrawals.getByRole("listitem").nth(2)).toContainText("السبب: رقم المحفظة غير صحيح");
      await expect(withdrawals.getByRole("listitem").nth(3)).toContainText("ملغى");
      await expect(withdrawals.getByRole("button", { name: "إلغاء الطلب" })).toHaveCount(1);
      // The request's day and time, and its reference.
      await expect(withdrawals.getByRole("listitem").nth(0)).toContainText(TIME);
      await expect(withdrawals.getByRole("listitem").nth(0)).toContainText(`رقم الطلب #${WITHDRAWALS[0].id.split("-")[0]}`);
      await shot(page, `profile-wallet-withdrawals-${variant.name}`);
      // «مرفوض» and «ملغى» both ask for Rejected; her own cancel is under «ملغى» only.
      const filters = page.getByRole("radiogroup", { name: "حالة الطلب" });
      await filters.getByRole("radio", { name: "مرفوض" }).click();
      await expect(withdrawals.getByRole("listitem")).toHaveCount(1);
      await expect(withdrawals.getByRole("listitem").first()).toContainText("السبب: رقم المحفظة غير صحيح");
      await filters.getByRole("radio", { name: "ملغى" }).click();
      await expect(withdrawals.getByRole("listitem")).toHaveCount(1);
      await expect(withdrawals.getByRole("listitem").first()).toContainText("ملغى");
      await expect(withdrawals.getByRole("listitem").first()).not.toContainText("السبب");
      expect(state.requests.filter((request) => request.startsWith("/api/wallet/withdraw") && request.includes("status=Rejected"))).toHaveLength(1);
      await shot(page, `profile-wallet-cancelled-${variant.name}`);
      expectClean(guard);
    });

    test("the top-up's proof: chosen, or dropped on its area; an empty file is said as such", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
      const sheet = await toRechargeProof(page);
      const area = sheet.locator("[data-proof-drop]");
      // With a mouse it says a file can be dropped there; a phone only offers the button.
      await expect(sheet.getByText("اسحب وأفلت لقطة الشاشة هنا")).toBeVisible({ visible: variant.width >= 600 });
      await expect(area.getByRole("button", { name: "اختيار ملف" })).toBeVisible();
      await animationsDone(sheet);
      await screenshot(page, `profile-recharge-proof-${variant.name}`, { fullPage: false });
      await dropFile(page, area, { name: "proof.png", mimeType: "image/png", buffer: PNG }, { drop: false });
      await expect(area).toHaveClass(/border-accent/);
      await screenshot(page, `profile-recharge-dragover-${variant.name}`, { fullPage: false });
      await dropFile(page, area, { name: "proof.png", mimeType: "image/png", buffer: PNG });
      await expect(area).not.toHaveClass(/border-accent/);
      await expect(sheet.getByText("proof.png")).toBeVisible();
      await screenshot(page, `profile-recharge-dropped-${variant.name}`, { fullPage: false });
      // Refused as the API refuses them: another type, an empty file (the one kept stays).
      await dropFile(page, area, { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
      await expect(sheet.getByRole("alert")).toHaveText("إثبات الدفع يجب أن يكون صورة JPG أو PNG أو ملف PDF");
      await sheet.locator('input[type="file"]').setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
      await expect(sheet.getByRole("alert")).toHaveText("الملف الذي اخترته فارغ. أرفق لقطة شاشة التحويل.");
      await expect(sheet.getByText("proof.png")).toBeVisible();
      expectClean(guard);
    });

    test("a member on someone else's profile: follow, the account menu, his links, no posts yet, his lists", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page, `/profile/${OTHER.userName}`, page.getByText("لا منشورات بعد"));
      await expectStructure(page, variant, "علي السالم");
      await expect(page.locator("main").getByRole("button", { name: "تابع", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "خيارات الحساب" })).toBeVisible();
      // Facebook is a web page; the X value isn't one and is left out.
      // (In the page: the footer links Sard's own accounts, «سرد على فيسبوك».)
      await expect(page.locator("main").getByRole("link", { name: "فيسبوك" })).toHaveAttribute("href", OTHER.facebookUrl);
      await expect(page.locator("main").getByRole("link", { name: "إكس" })).toHaveCount(0);
      // His reviews are hidden from others (#61): the count stays, with a lock.
      await expect(page.getByRole("group", { name: "أرقام الحساب" })).toContainText("القائمة خاصة");
      await expect(page.getByRole("group", { name: "أرقام الحساب" })).toContainText("1.25");
      await expect(page.getByText("لم يُنشر في هذا الحساب شيء بعد.")).toBeVisible();
      await expect(tabsNav(page).getByRole("link")).toHaveCount(3);
      await shot(page, `profile-member-${variant.name}`);
      await tabsNav(page).getByRole("link", { name: "قوائم القراءة" }).click();
      await expect(page.getByRole("list", { name: "قوائم علي السالم" }).getByRole("listitem")).toHaveCount(2);
      await tabsNav(page).getByRole("link", { name: "الأعمال" }).click();
      await expect(page.getByText("لا توجد روايات منشورة في هذا الحساب بعد.")).toBeVisible();
      expectClean(guard);
    });

    test("someone she blocked: «إلغاء الحظر» in place of follow, and why their posts and lists are hidden", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL);
      await open(page, `/profile/${BLOCKED.userName}`, page.getByText("منشوراته مخفية عنك"));
      await expectStructure(page, variant, "هدى");
      await expect(page.getByText("حظرت هذا الحساب: لا تظهر لك تعليقاته ومراجعاته ومنشوراته.")).toBeVisible();
      await expect(page.locator("main").getByRole("button", { name: "تابع", exact: true })).toHaveCount(0);
      await expect(page.locator("main").getByRole("button", { name: "إلغاء الحظر" })).toHaveCount(2);
      await shot(page, `profile-blocked-${variant.name}`);
      await tabsNav(page).getByRole("link", { name: "قوائم القراءة" }).click();
      await expect(page.getByRole("heading", { level: 2, name: "قوائمه مخفية عنك" })).toBeVisible();
      expectClean(guard);
    });

    test("a profile that doesn't exist, and an old user name that moves to the current one", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, `/profile/${MISSING_NAME}`);
      await expectStructure(page, variant, "المستخدم غير موجود");
      await expect(page.getByText("ربما تغيّر اسم المستخدم أو حُذف الحساب.")).toBeVisible();
      await expect(page.locator("main").getByRole("link", { name: "العودة إلى الرئيسية" })).toHaveAttribute("href", "/");
      await shot(page, `profile-missing-${variant.name}`);
      await page.goto(`/profile/${OLD_NAME}?tab=reading-lists`);
      await expect(page).toHaveURL(new RegExp(`/profile/${OTHER.userName}\\?tab=reading-lists$`));
      await expect(page.locator("main h1")).toHaveText("علي السالم");
      expectClean(guard, [404]);
    });

    test("failures: the posts and the profile say so with a retry, never an empty page", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL, {}, { fail: new Set(["posts"]) });
      await open(page, "/profile/layla-noor", page.getByRole("alert"));
      await expectStructure(page, variant, "ليلى نور");
      await expect(page.getByRole("alert")).toContainText("تعذّر تحميل المنشورات");
      await expect(page.getByText("لا منشورات بعد")).toHaveCount(0);
      await shot(page, `profile-posts-failed-${variant.name}`);
      state.fail.clear();
      await page.getByRole("alert").getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(posts(page)).toHaveCount(10);

      state.fail.add("profile");
      await page.goto(`/profile/${OTHER.userName}`);
      await expect(page.locator("main h1")).toHaveText("الملف الشخصي", { timeout: 20000 });
      await expectStructure(page, variant, "الملف الشخصي");
      await expect(page.getByRole("alert")).toContainText("تعذّر تحميل الملف الشخصي");
      await shot(page, `profile-failed-${variant.name}`);
      state.fail.clear();
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(page.locator("main h1")).toHaveText("علي السالم");
      expectClean(guard, [503]);
    });

    test("loading: the profile's shape, busy for screen readers", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL, {}, { delay: { profile: 2500 } });
      await page.goto(`/profile/${OTHER.userName}`);
      // The profile's own skeleton (not the shell's wait for the page's code).
      const busy = page.locator('main [aria-busy="true"]').filter({ has: page.locator(".skeleton") });
      await expect(busy).toBeVisible();
      await expect(busy).toContainText("جارٍ التحميل");
      await expect(page.locator("header").first()).toBeVisible();
      await expectNoHorizontalScroll(page);
      await screenshot(page, `profile-loading-${variant.name}`, { fullPage: false });
      await expect(page.locator("main h1")).toHaveText("علي السالم", { timeout: 20000 });
      expectClean(guard);
    });

    test("?post= by someone she blocked: hidden, with «إلغاء الحظر»; unblocked, the post and its discussion", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL);
      await open(page, `/profile/${BLOCKED.userName}?post=${BLOCKED_POST.id}`, page.getByRole("dialog", { name: "المنشور" }));
      const sheet = page.getByRole("dialog", { name: "المنشور" });
      // The app's post page: hidden as their posts are on their profile; nothing she could like or comment on (the API
      // refuses both, #52).
      await expect(sheet.getByRole("heading", { name: "منشوراته مخفية عنك" })).toBeVisible();
      await expect(sheet).toContainText("حظرت هذا الحساب، فلا تظهر لك منشوراته.");
      await expect(sheet).not.toContainText(BLOCKED_POST.content);
      await expect(sheet.getByRole("textbox")).toHaveCount(0);
      await expect(sheet.getByRole("button", { name: /^إعجاب/ })).toHaveCount(0);
      expect(state.requests.filter((request) => request.startsWith(`/api/comment/post/${BLOCKED_POST.id}`))).toEqual([]);
      await animationsDone(sheet);
      await screenshot(page, `profile-post-blocked-${variant.name}`, { fullPage: false });
      await sheet.getByRole("button", { name: "إلغاء الحظر" }).click();
      await expect(toast(page, "تم إلغاء حظر المستخدم")).toBeVisible();
      expect(state.writes).toEqual([`DELETE /api/User/block/${BLOCKED.id}`]);
      await expect(sheet.getByRole("article").first()).toContainText(BLOCKED_POST.content);
      await expect(sheet.getByRole("textbox", { name: "اكتب تعليقًا…" })).toBeVisible();
      // «إلغاء الحظر» went with the notice: focus is on the post now shown.
      await expect.poll(focusedTarget(page)).toMatchObject({ tag: "article", post: BLOCKED_POST.id });
      // The profile behind is unblocked too.
      await expect(page.locator("main").getByRole("button", { name: "تابع", exact: true })).toBeVisible();
      await animationsDone(sheet);
      await screenshot(page, `profile-post-unblocked-${variant.name}`, { fullPage: false });
      expectClean(guard);
    });

    test("?post= opens that post over the profile, with its discussion", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, `/profile/layla-noor?post=${POSTS[0].id}`, page.getByRole("dialog", { name: "المنشور" }));
      const sheet = page.getByRole("dialog", { name: "المنشور" });
      await expect(sheet.getByRole("article").first()).toContainText("كتبت اليوم الفصل الأخير");
      await expect(sheet.getByText(COMMENTS[0].content)).toBeVisible();
      await animationsDone(sheet);
      await screenshot(page, `profile-post-sheet-${variant.name}`, { fullPage: false });
      await sheet.getByRole("button", { name: "إغلاق" }).click();
      await expect(sheet).toBeHidden();
      await expect(page).toHaveURL(/\/profile\/layla-noor$/);
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// What she does (every write is mocked and recorded).

test.describe("actions (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("follow and unfollow; a guest is asked to sign in", async ({ page, context, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, `/profile/${OTHER.userName}`);
    await page.locator("main").getByRole("button", { name: "تابع", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "يجب تسجيل الدخول" })).toContainText("لمتابعة المستخدم");
    expect(state.writes).toEqual([]);

    await signIn(context, baseURL);
    await page.reload();
    await expect(page.locator("main h1")).toHaveText("علي السالم");
    await page.locator("main").getByRole("button", { name: "تابع", exact: true }).click();
    await expect(page.locator("main").getByRole("button", { name: "متابع", exact: true })).toBeVisible();
    expect(state.writes).toEqual([`POST /api/User/follow ${JSON.stringify({ userIdToFollow: OTHER.id })}`]);
    await page.locator("main").getByRole("button", { name: "متابع", exact: true }).click();
    await expect(page.locator("main").getByRole("button", { name: "تابع", exact: true })).toBeVisible();
    expect(state.writes[1]).toBe(`DELETE /api/User/unfollow ${JSON.stringify({ userToUnFollowId: OTHER.id })}`);
    expectClean(guard);
  });

  test("block from the menu (confirmed), then unblock from the hidden posts", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, `/profile/${OTHER.userName}`);
    await page.getByRole("button", { name: "خيارات الحساب" }).click();
    await page.getByRole("menuitem", { name: "حظر علي السالم" }).click();
    const confirm = page.getByRole("alertdialog", { name: "حظر علي السالم؟" });
    await expect(confirm).toContainText("ستُلغى المتابعة بينكما");
    await animationsDone(confirm);
    await screenshot(page, "profile-block-confirm-1440-dark", { fullPage: false });
    await confirm.getByRole("button", { name: "حظر" }).click();
    await expect(toast(page, "تم حظر المستخدم")).toBeVisible();
    await expect(page.getByText("منشوراته مخفية عنك")).toBeVisible();
    expect(state.writes).toEqual([`POST /api/User/block ${OTHER.id}`]);
    await page.locator("main section").getByRole("button", { name: "إلغاء الحظر" }).click();
    await expect(toast(page, "تم إلغاء حظر المستخدم")).toBeVisible();
    await expect(page.locator("main").getByRole("button", { name: "تابع", exact: true })).toBeVisible();
    expect(state.writes[1]).toBe(`DELETE /api/User/block/${OTHER.id}`);
    expectClean(guard);
  });

  test("a post: like and unlike, a refused like turns back, share, and deleting her own (confirmed)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor", posts(page).first());
    const first = posts(page).first();
    await first.getByRole("button", { name: /^إعجاب،/ }).click();
    await expect(first.getByRole("button", { name: "إعجاب، 1,251 إعجابًا" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => state.writes).toEqual([`POST /api/posts/${POSTS[0].id}/like`]);
    await first.getByRole("button", { name: /^إعجاب،/ }).click();
    await expect.poll(() => state.writes.at(-1)).toBe(`DELETE /api/posts/${POSTS[0].id}/unlike`);
    await expect(first.getByRole("button", { name: /^إعجاب،/ })).toHaveAttribute("aria-pressed", "false");

    state.refuse.add("like");
    await first.getByRole("button", { name: /^إعجاب،/ }).click();
    await expect(toast(page, "لا يمكنك التفاعل مع هذا المستخدم.")).toBeVisible();
    await expect(first.getByRole("button", { name: /^إعجاب،/ })).toHaveAttribute("aria-pressed", "false");
    state.refuse.clear();

    // Share: the system's share sheet where there is one, else the site's, with the post's own link.
    await page.evaluate(() => {
      delete Navigator.prototype.share;
    });
    await first.getByRole("button", { name: "خيارات المنشور" }).click();
    await page.getByRole("menuitem", { name: "مشاركة المنشور" }).click();
    const share = page.getByRole("dialog", { name: "مشاركة المنشور" });
    await expect(share.getByRole("textbox", { name: "رابط المشاركة" })).toHaveValue(new RegExp(`/profile/layla-noor\\?post=${POSTS[0].id}$`));
    await share.getByRole("button", { name: "إغلاق" }).click();

    await first.getByRole("button", { name: "خيارات المنشور" }).click();
    await page.getByRole("menuitem", { name: "حذف المنشور" }).click();
    const confirm = page.getByRole("alertdialog", { name: "حذف المنشور؟" });
    await confirm.getByRole("button", { name: "حذف" }).click();
    await expect(toast(page, "حُذف المنشور")).toBeVisible();
    await expect(posts(page).first()).not.toContainText("كتبت اليوم الفصل الأخير");
    expect(state.writes.at(-1)).toBe(`DELETE /api/posts/${POSTS[0].id}`);
    // Its «⋮» went with it: focus is on the next post, not on <body>.
    await expect.poll(focusedTarget(page)).toMatchObject({ tag: "article", post: POSTS[1].id });
    expectClean(guard, [403]);
  });

  test("deleting her post from its own sheet (?post=): the sheet closes on the page's h1, and the post isn't asked for again", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, `/profile/layla-noor?post=${POSTS[0].id}`, page.getByRole("dialog", { name: "المنشور" }));
    const sheet = page.getByRole("dialog", { name: "المنشور" });
    await sheet.getByRole("button", { name: "خيارات المنشور" }).click();
    await page.getByRole("menuitem", { name: "حذف المنشور" }).click();
    await page.getByRole("alertdialog", { name: "حذف المنشور؟" }).getByRole("button", { name: "حذف" }).click();
    await expect(toast(page, "حُذف المنشور")).toBeVisible();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/profile\/layla-noor$/);
    await expect.poll(focusedTarget(page)).toMatchObject({ tag: "h1", text: "ليلى نور" });
    await expect(posts(page).first()).not.toContainText("كتبت اليوم الفصل الأخير");
    expect(state.writes).toEqual([`DELETE /api/posts/${POSTS[0].id}`]);
    // Once, to open it: never again after the delete (no 404 in the console).
    expect(state.requests.filter((request) => request === `/api/posts/${POSTS[0].id}`)).toHaveLength(1);
    expectClean(guard);
  });

  test("a post's comments: replies, a comment, a like, deleting hers (confirmed), reporting someone's", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor", posts(page).first());
    await posts(page).first().getByRole("button", { name: /^التعليقات،/ }).click();
    // Named by its count, which follows the comments she adds and deletes.
    const sheet = page.getByRole("dialog", { name: /^\d+ تعليقات$/ });
    await expect(sheet).toHaveAccessibleName("3 تعليقات");
    await expect(sheet.getByRole("article")).toHaveCount(3);
    await sheet.getByRole("button", { name: "عرض ردّين" }).click();
    await expect(sheet.getByRole("list", { name: `الردود على ${COMMENTS[0].user.displayName}` }).getByRole("article")).toHaveCount(2);
    await animationsDone(sheet);
    await screenshot(page, "profile-comments-1440-dark", { fullPage: false });

    await sheet.getByRole("button", { name: /^إعجاب/ }).first().click();
    await expect.poll(() => state.writes).toEqual([`POST /api/comment/${COMMENTS[0].id}/like`]);
    await sheet.getByRole("textbox", { name: "اكتب تعليقًا…" }).fill("تعليق جديد");
    await sheet.getByRole("button", { name: "إرسال" }).click();
    await expect(toast(page, "نُشر تعليقك")).toBeVisible();
    expect(state.writes.at(-1)).toBe(`POST /api/comment/post/${POSTS[0].id}`);
    await expect(sheet).toHaveAccessibleName("4 تعليقات");

    // Her own comment: «⋮» deletes it, after asking.
    const mine = sheet.getByRole("article").filter({ hasText: COMMENTS[1].content });
    await mine.getByRole("button", { name: "خيارات التعليق" }).click();
    await page.getByRole("menuitem", { name: "حذف التعليق" }).click();
    await page.getByRole("alertdialog", { name: "حذف التعليق؟" }).getByRole("button", { name: "حذف التعليق" }).click();
    await expect(toast(page, "حُذف التعليق")).toBeVisible();
    expect(state.writes.at(-1)).toBe(`DELETE /api/comment/${COMMENTS[1].id}`);

    // Someone else's: «⋮» reports it.
    const theirs = sheet.getByRole("article").filter({ hasText: COMMENTS[2].content });
    await theirs.getByRole("button", { name: "خيارات التعليق" }).click();
    await page.getByRole("menuitem", { name: "الإبلاغ عن التعليق" }).click();
    const report = page.getByRole("dialog", { name: "الإبلاغ عن تعليق" });
    await report.getByRole("radio").first().check();
    await report.getByRole("button", { name: "إرسال البلاغ" }).click();
    await expect(report).toBeHidden();
    expect(state.writes.at(-1)).toContain("POST /api/reports");
    expect(state.writes.at(-1)).toContain(COMMENTS[2].id);
    expectClean(guard);
  });

  test("the composer: writes a post with a novel from her works, then it's at the top", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor", posts(page).first());
    await page.getByRole("button", { name: "اكتب منشورك…" }).click();
    const dialog = page.getByRole("dialog", { name: "ماذا يدور في ذهنك؟" });
    await expect(dialog.getByRole("textbox", { name: "نص المنشور" })).toBeFocused();
    await dialog.getByRole("textbox", { name: "نص المنشور" }).fill("منشور جديد");
    // The picker replaces the post: focus goes to «رجوع», and back to «إرفاق رواية» after, both ways.
    await dialog.getByRole("button", { name: "إرفاق رواية" }).click();
    const picker = page.getByRole("dialog", { name: "اختر رواية" });
    await expect(picker.getByRole("button", { name: "رجوع" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("button", { name: "إرفاق رواية" })).toBeFocused();
    await page.keyboard.press("Enter");
    await picker.getByRole("button", { name: MY_WORKS[0].title }).click();
    await expect(dialog.getByText(MY_WORKS[0].title)).toBeVisible();
    await expect(dialog.getByRole("button", { name: "إرفاق رواية" })).toBeFocused();
    await expect(dialog.getByRole("textbox", { name: "نص المنشور" })).toHaveValue("منشور جديد");
    await animationsDone(dialog);
    await screenshot(page, "profile-composer-1440-dark", { fullPage: false });
    await dialog.getByRole("button", { name: "نشر" }).click();
    await expect(dialog).toBeHidden();
    await expect(toast(page, "نُشر منشورك")).toBeVisible();
    expect(state.writes).toEqual(["POST /api/posts"]);
    await expect(posts(page).first()).toContainText("منشور جديد");
    expectClean(guard);
  });

  test("followers and following: a sheet with both lists, the next page, and focus back on the count", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor", posts(page).first());
    const count = page.getByRole("button", { name: /86\s*المتابِعون/ });
    await count.click();
    const sheet = page.getByRole("dialog", { name: "ليلى نور" });
    await expect(sheet.getByRole("tab", { name: "المتابِعون، 86" })).toHaveAttribute("aria-selected", "true");
    const list = sheet.getByRole("list", { name: "قائمة المتابِعون" });
    await expect(list.getByRole("listitem")).toHaveCount(20);
    // Her own row has no follow button.
    await expect(list.getByRole("listitem").nth(3).getByRole("button")).toHaveCount(0);
    expect((await hrefs(list.getByRole("link")))[0]).toBe(`/profile/${FOLLOWERS[0].userName}`);
    await animationsDone(sheet);
    await screenshot(page, "profile-followers-1440-dark", { fullPage: false });
    const more = sheet.getByRole("button", { name: "عرض المزيد" });
    if (await more.isVisible()) await more.click();
    await expect(list.getByRole("listitem")).toHaveCount(23);
    await sheet.getByRole("tab", { name: "يتابع، 12" }).click();
    await expect(sheet.getByRole("list", { name: "قائمة يتابع" }).getByRole("listitem")).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(count).toBeFocused();
    expectClean(guard);
  });

  test("a new reading list from her lists tab", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor?tab=reading-lists", page.getByRole("list", { name: "قوائمي" }));
    await page.getByRole("button", { name: "قائمة جديدة" }).click();
    const sheet = page.getByRole("dialog", { name: "قائمة قراءة جديدة" });
    await sheet.getByRole("textbox", { name: "اسم القائمة" }).fill("قائمة جديدة");
    await sheet.getByRole("button", { name: "إنشاء القائمة" }).click();
    await expect(sheet).toBeHidden();
    expect(state.writes).toEqual(["POST /api/readinglist"]);
    await expect(page.getByRole("list", { name: "قوائمي" }).getByRole("listitem").first()).toContainText("قائمة جديدة");
    expectClean(guard);
  });

  test("a top-up in two steps: the amount and method, then the payment and its proof", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
    const trigger = page.getByRole("button", { name: "شحن النقاط" });
    await trigger.click();
    const sheet = page.getByRole("dialog", { name: "شحن النقاط" });
    await expect(sheet).toContainText("الخطوة 1 من 2");
    const amount = sheet.getByRole("textbox", { name: "عدد النقاط" });
    await expect(amount).toBeFocused();
    await amount.fill("300");
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(sheet.getByText("الحد الأدنى للشحن 500 نقطة")).toBeVisible();
    await sheet.getByRole("radio", { name: "2,000" }).click();
    await expect(amount).toHaveValue("2000");
    await sheet.getByText("إنستاباي").click();
    await expect(sheet).toContainText("220.00 جنيه");
    await sheet.getByText("باي بال").click();
    await expect(sheet).toContainText("4.68 دولار");
    await animationsDone(sheet);
    await screenshot(page, "profile-recharge-step1-1440-dark", { fullPage: false });
    await sheet.getByText("فودافون كاش").click();
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(sheet).toContainText("الخطوة 2 من 2");
    await expect(sheet).toContainText("01008396119");
    await sheet.getByRole("button", { name: "إرسال للتحقق" }).click();
    await expect(sheet.getByRole("alert")).toHaveText("أرفق إثبات الدفع");
    await sheet.locator('input[type="file"]').setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(6 * 1024 * 1024) });
    await expect(sheet.getByRole("alert")).toHaveText("يجب ألا يتجاوز حجم إثبات الدفع 5 ميغابايت");
    await sheet.locator('input[type="file"]').setInputFiles({ name: "proof.png", mimeType: "image/png", buffer: PNG });
    await expect(sheet.getByText("proof.png")).toBeVisible();
    await screenshot(page, "profile-recharge-step2-1440-dark", { fullPage: false });
    state.refuse.add("recharge");
    await sheet.getByRole("button", { name: "إرسال للتحقق" }).click();
    await expect(sheet.getByRole("alert")).toHaveText("تعذّر رفع إثبات الدفع. حاول مرة أخرى.");
    state.refuse.clear();
    await sheet.getByRole("button", { name: "إرسال للتحقق" }).click();
    await expect(sheet).toBeHidden();
    await expect(toast(page, "أُرسل طلب الشحن")).toBeVisible();
    await expect(trigger).toBeFocused();
    expect(state.writes).toEqual([
      "POST /api/wallet/recharge PointsRequested,PaymentMethod,PaymentProof",
      "POST /api/wallet/recharge PointsRequested,PaymentMethod,PaymentProof",
    ]);
    expectClean(guard, [400]);
  });

  test("a withdrawal in two steps: no more than can be withdrawn, then where to send it", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
    await page.getByRole("button", { name: "سحب النقاط" }).click();
    const sheet = page.getByRole("dialog", { name: "سحب النقاط" });
    await expect(sheet).toContainText("القابل للسحب الآن");
    await expect(sheet).toContainText("2,500");
    await expect(sheet).toContainText("أرباح قيد الانتظار: 750 نقطة");
    // The ready amounts out of reach (3,000 and 5,000) aren't offered.
    await expect(sheet.getByRole("radio", { name: "3,000" })).toHaveCount(0);
    await sheet.getByRole("textbox", { name: "عدد النقاط" }).fill("3000");
    await expect(sheet.getByText("يمكنك سحب 2,500 نقطة فقط الآن")).toBeVisible();
    await sheet.getByRole("radio", { name: "2,000" }).click();
    await expect(sheet).toContainText("180.00 جنيه");
    await expect(sheet).toContainText("\u221220.00");
    await animationsDone(sheet);
    await screenshot(page, "profile-withdraw-step1-1440-dark", { fullPage: false });
    // InstaPay takes an address or a phone number: both examples, each kept left to right.
    await sheet.getByText("إنستاباي").click();
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(sheet.getByRole("textbox", { name: "بريد إنستاباي أو رقم الهاتف" })).toBeVisible();
    await expect(sheet).toContainText("مثال: \u2066example@instapay\u2069 أو \u206601XXXXXXXXX\u2069.");
    await sheet.getByRole("button", { name: "رجوع" }).click();
    await sheet.getByText("فودافون كاش").click();
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await sheet.getByRole("button", { name: "تأكيد طلب السحب" }).click();
    await expect(sheet.getByText("اكتب بيانات الاستلام: رقم الهاتف أو البريد الإلكتروني")).toBeVisible();
    await sheet.getByRole("textbox", { name: "رقم فودافون كاش" }).fill("01012345678");
    state.refuse.add("withdraw");
    await sheet.getByRole("button", { name: "تأكيد طلب السحب" }).click();
    await expect(sheet.getByRole("alert")).toHaveText("يمكنك سحب 2500 نقطة فقط الآن.");
    state.refuse.clear();
    await sheet.getByRole("button", { name: "تأكيد طلب السحب" }).click();
    await expect(sheet).toBeHidden();
    await expect(toast(page, "أُرسل طلب السحب")).toBeVisible();
    const body = { pointsRequested: 2000, withdrawalMethod: "VodafoneCash", paymentDetails: "01012345678" };
    expect(state.writes).toEqual([`POST /api/wallet/withdraw ${JSON.stringify(body)}`, `POST /api/wallet/withdraw ${JSON.stringify(body)}`]);
    expectClean(guard, [400]);
  });

  test("cancelling a withdrawal: focus on its row, now «ملغى», or on «سجل السحب» when the filter takes it away", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const second = { ...WITHDRAWALS[0], id: "a1b2c009-0000-4000-8000-000000000009", pointsRequested: 3000 };
    const { guard, state } = await prepare(page, baseURL, {}, { withdrawals: [{ ...WITHDRAWALS[0] }, second, ...WITHDRAWALS.slice(1)] });
    await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
    await page.getByRole("tab", { name: "سجل السحب" }).click();
    const withdrawals = page.getByRole("list", { name: "سجل السحب" });
    await withdrawals.getByRole("listitem").first().getByRole("button", { name: "إلغاء الطلب" }).focus();
    await page.keyboard.press("Enter");
    const confirm = page.getByRole("alertdialog", { name: "إلغاء طلب السحب؟" });
    await confirm.getByRole("button", { name: "إلغاء الطلب" }).focus();
    await page.keyboard.press("Enter");
    await expect(confirm).toBeHidden();
    await expect(toast(page, "أُلغي طلب السحب")).toBeVisible();
    // The button that opened it is gone; the row stays, now «ملغى», and has focus.
    await expect.poll(focusedTarget(page)).toMatchObject({ tag: "li", request: WITHDRAWALS[0].id });
    await expect(withdrawals.getByRole("listitem").first()).toContainText("ملغى");

    // Under «قيد المراجعة» the cancelled request leaves the list: focus goes to the history's tab.
    await page.getByRole("radiogroup", { name: "حالة الطلب" }).getByRole("radio", { name: "قيد المراجعة" }).click();
    await expect(withdrawals.getByRole("listitem")).toHaveCount(1);
    await withdrawals.getByRole("button", { name: "إلغاء الطلب" }).focus();
    await page.keyboard.press("Enter");
    await confirm.getByRole("button", { name: "إلغاء الطلب" }).focus();
    await page.keyboard.press("Enter");
    await expect(confirm).toBeHidden();
    await expect(page.getByText("لا طلبات بهذه الحالة")).toBeVisible();
    await expect.poll(focusedTarget(page)).toMatchObject({ tag: "button", text: "سجل السحب" });
    expect(state.writes).toEqual([`DELETE /api/wallet/withdraw/${WITHDRAWALS[0].id}`, `DELETE /api/wallet/withdraw/${second.id}`]);
    expectClean(guard);
  });

  // A second press (a double click, two fast clicks, Enter twice) can come before the button shows it is busy: the
  // request is sent once. The answer is held back 800 ms, so a second request would be sent while the first waits.
  for (const how of ["dblclick", "two clicks", "Enter twice"]) {
    const press = async (page, button) => {
      if (how === "dblclick") await button.dblclick();
      else if (how === "two clicks") {
        const box = await button.boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      } else {
        await button.focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("Enter");
      }
    };
    /** The POSTs the page sent to `path`, counted as they leave the browser. */
    const sent = (page, path) => {
      const requests = [];
      page.on("request", (request) => {
        if (request.method() === "POST" && new URL(request.url()).pathname === path) requests.push(request.url());
      });
      return requests;
    };

    test(`one withdrawal request for ${how} on «تأكيد طلب السحب»`, async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, {}, { delay: { withdraw: 800 } });
      const requests = sent(page, "/api/wallet/withdraw");
      await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
      await page.getByRole("button", { name: "سحب النقاط" }).click();
      const sheet = page.getByRole("dialog", { name: "سحب النقاط" });
      await sheet.getByRole("button", { name: "متابعة" }).click();
      await sheet.getByRole("textbox", { name: "رقم فودافون كاش" }).fill("01012345678");
      await press(page, sheet.getByRole("button", { name: "تأكيد طلب السحب" }));
      await expect(sheet).toBeHidden();
      await expect(toast(page, "أُرسل طلب السحب")).toBeVisible();
      expect(requests).toHaveLength(1);
      expect(state.writes).toHaveLength(1);
      expectClean(guard);
    });

    test(`one top-up request for ${how} on «إرسال للتحقق»`, async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, {}, { delay: { recharge: 800 } });
      const requests = sent(page, "/api/wallet/recharge");
      await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
      const sheet = await toRechargeProof(page);
      await sheet.locator('input[type="file"]').setInputFiles({ name: "proof.png", mimeType: "image/png", buffer: PNG });
      await press(page, sheet.getByRole("button", { name: "إرسال للتحقق" }));
      await expect(sheet).toBeHidden();
      await expect(toast(page, "أُرسل طلب الشحن")).toBeVisible();
      expect(requests).toHaveLength(1);
      expect(state.writes).toHaveLength(1);
      expectClean(guard);
    });

    test(`one post for ${how} on «نشر»`, async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, {}, { delay: { createPost: 800 } });
      const requests = sent(page, "/api/posts");
      await open(page, "/profile/layla-noor", posts(page).first());
      await page.getByRole("button", { name: "اكتب منشورك…" }).click();
      const sheet = page.getByRole("dialog", { name: "ماذا يدور في ذهنك؟" });
      await sheet.getByRole("textbox", { name: "نص المنشور" }).fill("منشور جديد");
      await press(page, sheet.getByRole("button", { name: "نشر" }));
      await expect(sheet).toBeHidden();
      await expect(toast(page, "نُشر منشورك")).toBeVisible();
      expect(requests).toHaveLength(1);
      expect(state.writes).toEqual(["POST /api/posts"]);
      expectClean(guard);
    });
  }

  test("a balance below zero: «−150» with its true minus sign, left to right, and why", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const state = profileState();
    const { guard } = await prepare(page, baseURL, {}, { wallet: { ...state.wallet, currentBalance: -150, withdrawable: 0, pendingEarnings: 0, nextReleaseAt: null } });
    await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
    await expect(page.locator("[data-balance]")).toHaveText("\u2212150");
    await expect(page.locator("[data-balance]")).toHaveAttribute("dir", "ltr");
    await expect(page.getByText("رصيدك تحت الصفر لأن عملية استُردت")).toBeVisible();
    await screenshot(page, "profile-wallet-negative-1440-dark", { locator: page.locator("main [data-balance]").locator("xpath=ancestor::div[contains(@class, 'rounded-card')][1]"), margin: 8 });
    expectClean(guard);
  });

  test("a visitor's ?tab=points shows the posts: the wallet is the owner's alone", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor?tab=points", posts(page).first());
    await expect(tabsNav(page).getByRole("link", { name: "المنشورات" })).toHaveAttribute("aria-current", "page");
    await expect(tabsNav(page).getByRole("link", { name: "المحفظة" })).toHaveCount(0);
    expect(state.requests.filter((request) => request.startsWith("/api/wallet"))).toEqual([]);
    expectClean(guard);
  });

  test("a shared post that is gone, one she can't see, and an id that can't be one", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    for (const [postId, title] of [
      [GONE_POST_ID, "هذا المنشور لم يعد موجودًا"],
      [UNAVAILABLE_POST_ID, "هذا المنشور غير متاح"],
      ["not-a-post", "هذا المنشور لم يعد موجودًا"],
    ]) {
      await open(page, `/profile/layla-noor?post=${postId}`, page.getByRole("dialog", { name: "المنشور" }));
      await expect(page.getByRole("dialog", { name: "المنشور" })).toContainText(title);
      await expect(page.getByRole("dialog", { name: "المنشور" }).getByRole("textbox")).toHaveCount(0);
    }
    expectClean(guard, [404]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard, C11 reduced motion, and the 768 and 1024 spot checks.

test.describe("keyboard (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("the route tabs are links in order; the account menu opens with Enter and Escape gives focus back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, `/profile/${OTHER.userName}`);
    await tabsNav(page).getByRole("link", { name: "المنشورات" }).focus();
    await page.keyboard.press("Tab");
    await expect.poll(focusName(page)).toBe("الأعمال");
    await page.keyboard.press("Tab");
    await expect.poll(focusName(page)).toBe("قوائم القراءة");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\?tab=reading-lists$/);
    const trigger = page.getByRole("button", { name: "خيارات الحساب" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu", { name: "خيارات الحساب" })).toBeVisible();
    await expect.poll(focusName(page)).toBe("حظر علي السالم");
    await page.keyboard.press("Escape");
    await expect.poll(focusName(page)).toBe("خيارات الحساب");
    // The confirm keeps focus inside and gives it back.
    await page.keyboard.press("Enter");
    await expect.poll(focusName(page)).toBe("حظر علي السالم");
    await page.keyboard.press("Enter");
    const confirm = page.getByRole("alertdialog", { name: "حظر علي السالم؟" });
    await expect(confirm).toBeVisible();
    await expect.poll(focusName(page)).toBe("إلغاء");
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press("Tab");
      await expect.poll(focusInDialog(page), "Tab stays in the dialog").toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(confirm).toBeHidden();
    await expect.poll(focusName(page)).toBe("خيارات الحساب");
    expectClean(guard);
  });

  test("the withdrawal sheet traps Tab, moves focus with its steps, and gives it back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/profile/layla-noor?tab=points", page.locator("[data-balance]"));
    const trigger = page.getByRole("button", { name: "سحب النقاط" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "سحب النقاط" });
    await expect(sheet.getByRole("textbox", { name: "عدد النقاط" })).toBeFocused();
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press("Tab");
      await expect.poll(focusInDialog(page), "Tab stays in the sheet").toBe(true);
    }
    await sheet.getByRole("button", { name: "متابعة" }).focus();
    await page.keyboard.press("Enter");
    await expect.poll(focusName(page)).toContain("الخطوة 2 من 2");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
    expectClean(guard);
  });
});

test.describe("reduced motion", () => {
  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test.describe(variant.name, () => {
      test.use(contextOptions(variant));

      test("the skeleton doesn't shimmer, and the sheets appear without sliding", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL, { reducedMotion: "reduce" }, { delay: { profile: 2000 } });
        await page.goto(`/profile/${OTHER.userName}`);
        const skeleton = page.locator('main [aria-busy="true"] .skeleton').first();
        await expect(skeleton).toBeVisible();
        expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
        await expect(page.locator("main h1")).toHaveText("علي السالم", { timeout: 20000 });
        await page.getByRole("button", { name: /2\s*المتابِعون/ }).click();
        await expect(page.getByRole("dialog", { name: "علي السالم" })).toBeVisible();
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
    });
  }
});

for (const width of [768, 1024]) {
  test.describe(`spot check at ${width}`, () => {
    test.use(contextOptions({ width, height: 1000, theme: width === 768 ? "dark" : "light" }));
    for (const [name, path] of [
      ["posts", "/profile/layla-noor"],
      ["works", "/profile/layla-noor?tab=my-works"],
      ["wallet", "/profile/layla-noor?tab=points"],
    ]) {
      test(`${name}: no horizontal scroll, one h1, real links`, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL);
        await open(page, path);
        await expectNoHorizontalScroll(page);
        await expectOneH1(page);
        expect(await badLinks(page)).toEqual([]);
        await settle(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await screenshot(page, `profile-${name}-${width}`, { fullPage: false });
        expectClean(guard);
      });
    }
  });
}
