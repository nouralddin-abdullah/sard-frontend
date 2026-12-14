/* global Buffer */
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { BLOCKED, MESSAGES, PNG_1X1, accountApi, accountState, tokenIssued } from "./fixtures/account.js";
import {
  VARIANTS,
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

// Phase 4, the account pages (docs/design/page-inventory.md §5.0 and "Phase 4"): /login, /register, /forgot-password,
// /change-password, /auth/success, /auth/error, /settings and /delete-account. C4 screenshots of each state in four
// variants (plus 768 and 1024), C5 a clean console (the refusals' own 4xx lines aside), C7 one h1 per state, C8 real
// links, C10 keyboard (the 13+ sheet, the delete confirm), C11 reduced motion, C12 touch targets; guests and members,
// empty and invalid fields, the API's refusals in its Arabic words, loading and success; and the phase's own checks:
// sign-in, sign-up, the reset emails and Google against mocks (fixtures/account.js answers every write and auth call),
// /auth/success's token and return path (on a build: auth-settings-meta.build.spec.js, which also checks the head
// tags), and /delete-account's meta (tests/seo-meta.build.spec.js).

const TOKEN = "sard-auth-token";
const GOOGLE = "https://accounts.google.com/**";

const signIn = async (context, baseURL, token = "visual-token") => {
  setSession({});
  await context.addCookies([{ name: TOKEN, value: token, url: baseURL }]);
};

/** The visual harness's guard under the account fixtures; returns { guard, state }. */
const prepare = async (page, baseURL, overrides = {}, options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await accountApi(page, accountState(overrides));
  // Google's page: answered here, so leaving for it is seen and never reaches Google.
  await page.route(GOOGLE, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Google</title>" })
  );
  return { guard, state };
};

/** Console and page errors, but for the browser's own line about a refusal the test asked for (its status). */
const expectClean = ({ errors, network }, statuses = []) => {
  const pattern = statuses.length ? new RegExp(`status of (${statuses.join("|")})`) : null;
  expect(errors.filter((error) => !pattern || !pattern.test(error)), "console errors / page errors").toEqual([]);
  expect(network.unmocked, "API calls without a fixture").toEqual([]);
  expect(network.blocked, "requests blocked by the guard").toEqual([]);
};

const open = async (page, path, ready) => {
  await page.goto(path);
  await expect(ready ?? page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

// Links inside a sentence (the consent's privacy policy, the support address in a line of text) are exempt from the
// touch-target size (WCAG 2.5.8, "inline"), as on the legal pages; every other control is checked.
const INLINE_LINKS = /^a «(?:شروط الاستخدام|إرشادات المجتمع|سياسة الخصوصية)[^»]*»|^a «support@sardnovels\.com»/;
const touchTargets = async (page) =>
  (await smallTargets(page, { root: "main" })).filter((entry) => !INLINE_LINKS.test(entry));

/** The structure checks every state gets (C4, C7, C8, C12); returns the h1's text. */
const expectStructure = async (page, variant, h1) => {
  await expectDocument(page, variant.theme);
  expect(await expectOneH1(page)).toBe(h1);
  expect(await badLinks(page), "links without a real href").toEqual([]);
  await expectNoHorizontalScroll(page);
  if (variant.width < 600) expect(await touchTargets(page), "touch targets under 44×44").toEqual([]);
};

// From the top: a full-page capture of a scrolled page draws the fixed skip link (parked above the screen) in the page.
const shot = async (page, name) => {
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  return screenshot(page, name);
};

const alert = (page) => page.locator("main").getByRole("alert");

/** After leaving for Google's (mocked) page: back on the site, whose storage the page set before it left. */
const backFromGoogle = async (page) => {
  await page.goBack();
  await expect(page).not.toHaveURL(/accounts\.google\.com/);
};
const consentStored = (page) => page.evaluate(() => localStorage.getItem("sard-terms-consent"));

/** The 13+ sheet a Google button opens while this browser has no consent on record: checked, then «متابعة». */
const acceptConsentSheet = async (page) => {
  const sheet = page.getByRole("dialog", { name: "قبل المتابعة مع Google" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("checkbox").check();
  await sheet.getByRole("button", { name: "متابعة" }).click();
};
const returnPath = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path"))?.path ?? null);
const field = (page, name) => page.locator("main").getByRole("textbox", { name, exact: true });
const passwordField = (page, label) => page.locator("main").getByLabel(label, { exact: true });

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12: each page and state in the four variants.

for (const variant of VARIANTS) {
  test.describe(`account pages at ${variant.name}`, () => {
    test.use(contextOptions(variant));
    const name = (page) => `account-${page}-${variant.name}`;

    test("/login: the form, empty fields said, a refusal in the API's words, loading", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["login"]), delay: 400 });
      await open(page, "/login");
      await expectStructure(page, variant, "مرحباً بعودتك");
      await expect(page.getByRole("button", { name: "المتابعة مع Google" })).toBeVisible();
      await expect(page.locator("main").getByRole("link", { name: "إنشاء حساب" })).toHaveAttribute("href", "/register");
      await expect(page.locator("main").getByRole("link", { name: "نسيت كلمة المرور؟" })).toHaveAttribute("href", "/forgot-password");
      await shot(page, name("login"));

      await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
      await expect(page.locator("main").getByText("هذا الحقل مطلوب")).toHaveCount(2);
      await expect(field(page, "البريد أو اسم المستخدم")).toBeFocused();
      await expectStructure(page, variant, "مرحباً بعودتك");
      await shot(page, name("login-empty"));

      await field(page, "البريد أو اسم المستخدم").fill("layla@example.com");
      await passwordField(page, "كلمة المرور").fill("wrong-password");
      await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
      await expect(page.getByRole("button", { name: "تسجيل الدخول", exact: true })).toHaveAttribute("aria-busy", "true");
      await expect(alert(page)).toHaveText(MESSAGES.invalidCredentials);
      expect(state.writes).toEqual(["POST /api/identity/Login layla@example.com"]);
      await expectStructure(page, variant, "مرحباً بعودتك");
      await shot(page, name("login-refused"));
      expectClean(guard, [403]);
    });

    test("/register: the form, every rule said, the 13+ consent, the API's refusals under their fields", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL, { refuse: new Set(["registerTaken"]) });
      await open(page, "/register");
      await expectStructure(page, variant, "مرحباً بك");
      await expect(page.locator("main").getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
      await shot(page, name("register"));

      await page.getByRole("button", { name: "إنشاء الحساب" }).click();
      await expect(field(page, "الاسم المعروض")).toBeFocused();
      await expect(page.getByText("أكّد أن عمرك 13 عامًا أو أكثر")).toBeVisible();
      await expectStructure(page, variant, "مرحباً بك");
      await shot(page, name("register-empty"));

      await field(page, "الاسم المعروض").fill("كاتبة جديدة");
      await field(page, "اسم المستخدم").fill("new_writer");
      await field(page, "البريد الإلكتروني").fill("writer@example.com");
      await passwordField(page, "كلمة المرور").fill("secret123");
      await passwordField(page, "تأكيد كلمة المرور").fill("secret123");
      await page.getByRole("checkbox").check();
      await page.getByRole("button", { name: "إنشاء الحساب" }).click();
      await expect(page.getByText(MESSAGES.userNameTaken)).toBeVisible();
      await expect(page.getByText(MESSAGES.emailTaken)).toBeVisible();
      await expect(field(page, "اسم المستخدم")).toBeFocused();
      await expectStructure(page, variant, "مرحباً بك");
      await shot(page, name("register-taken"));
      expectClean(guard, [400]);
    });

    test("/forgot-password: the form, then «تحقق من بريدك»", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/forgot-password");
      await expectStructure(page, variant, "نسيت كلمة المرور؟");
      await shot(page, name("forgot"));
      await page.getByRole("button", { name: "إرسال الرابط" }).click();
      await expect(page.getByText("اكتب بريدك الإلكتروني")).toBeVisible();
      await field(page, "البريد الإلكتروني").fill("layla.noor.long.address@example-mail.com");
      await page.getByRole("button", { name: "إرسال الرابط" }).click();
      await expect(page.locator("main h1")).toHaveText("تحقق من بريدك");
      await expect(page.locator("main h1")).toBeFocused();
      await expectStructure(page, variant, "تحقق من بريدك");
      await shot(page, name("forgot-sent"));
      expectClean(guard);
    });

    test("/change-password: a broken link, the form, then done", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/change-password");
      await expectStructure(page, variant, "الرابط غير صالح");
      await expect(page.locator("main").getByRole("link", { name: "طلب رابط جديد" })).toHaveAttribute("href", "/forgot-password");
      await shot(page, name("reset-invalid"));

      await open(page, "/change-password?UserId=u1&token=abc%2Bdef");
      await expectStructure(page, variant, "كلمة مرور جديدة");
      await passwordField(page, "كلمة المرور الجديدة").fill("short");
      await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
      await expect(page.getByText("يجب أن تحتوي كلمة المرور على 8 أحرف على الأقل")).toBeVisible();
      await shot(page, name("reset-form"));
      await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
      await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
      await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
      await expect(page.locator("main h1")).toHaveText("تم تحديث كلمة المرور");
      await expectStructure(page, variant, "تم تحديث كلمة المرور");
      await shot(page, name("reset-done"));
      expectClean(guard);
    });

    test("/auth/success and /auth/error: the state pages", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      // No token in the address here: the dev server sends a token to port 5173 (the build spec reads it).
      await open(page, "/auth/success#passwordReset=1");
      await expectStructure(page, variant, "تم التوثيق بنجاح!");
      await expect(page.locator("main").getByRole("alert")).toContainText("أزلنا كلمة المرور من حسابك");
      await shot(page, name("auth-success-password-removed"));

      await open(page, "/auth/error?error=account_suspended&until=2026-12-30");
      await expectStructure(page, variant, "تم إيقاف حسابك");
      await shot(page, name("auth-error-suspended"));

      await open(page, "/auth/error?error=access_denied&error_description=The%20user%20denied%20access");
      await expectStructure(page, variant, "فشل في التوثيق");
      await shot(page, name("auth-error"));

      await open(page, "/auth/success");
      await expectStructure(page, variant, "تم التوثيق بنجاح!");
      await shot(page, name("auth-success"));
      await expect(page).toHaveURL(/\/$/, { timeout: 8000 });
      expectClean(guard);
    });

    test("/settings: a member's sections, and a guest's sign-in state", async ({ page, context, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/settings");
      await expectStructure(page, variant, "الإعدادات");
      await shot(page, name("settings-guest"));

      await signIn(context, baseURL);
      await open(page, "/settings", page.getByRole("heading", { level: 2, name: "الملف الشخصي" }));
      await expect(page.getByRole("list", { name: "من حظرتهم" }).getByRole("listitem")).toHaveCount(20);
      await expectStructure(page, variant, "الإعدادات");
      const h2s = await page.locator("main h2").allTextContents();
      expect(h2s).toEqual(["الملف الشخصي", "المظهر", "تغيير كلمة المرور", "المستخدمون المحظورون", "المساعدة والمعلومات", "حذف الحساب"]);
      await page.evaluate(() => window.scrollTo(0, 0));
      await screenshot(page, `${name("settings")}-top`, { fullPage: false });
      await shot(page, name("settings"));

      await page.getByRole("button", { name: "حفظ التعديلات" }).scrollIntoViewIfNeeded();
      await field(page, "اسم المستخدم").fill("ab");
      await field(page, "الاسم المعروض").fill("");
      await page.getByRole("button", { name: "حفظ التعديلات" }).click();
      await expect(page.getByText("يجب أن يحتوي اسم المستخدم على 3 أحرف على الأقل")).toBeVisible();
      await expect(field(page, "الاسم المعروض")).toBeFocused();
      await screenshot(page, name("settings-profile-errors"), { locator: page.locator("section#profile") });
      expectClean(guard);
    });

    test("/settings for an account made with Google: «تعيين كلمة مرور», or Google first", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, tokenIssued(60));
      const { guard } = await prepare(page, baseURL, { me: { ...accountState().me, hasPassword: false } });
      await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
      await expectStructure(page, variant, "الإعدادات");
      await screenshot(page, name("settings-set-password"), { locator: page.locator("section#password") });

      await signIn(context, baseURL, tokenIssued(3600));
      await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
      await expect(page.locator("section#password").getByRole("button", { name: "سجّل الدخول بحساب Google" })).toBeVisible();
      await expectStructure(page, variant, "الإعدادات");
      await screenshot(page, name("settings-set-password-google"), { locator: page.locator("section#password") });
      expectClean(guard);
    });

    test("/settings: loading, and a profile that failed with its retry", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, { fail: new Set(["me"]) });
      let release;
      const held = new Promise((resolve) => {
        release = resolve;
      });
      await page.route("https://api-sareed.runasp.net/api/User/my-profile", async (route) => {
        await held;
        return route.fallback();
      });
      await page.goto("/settings");
      await expect(page.locator('main [aria-busy="true"]')).toBeVisible();
      await expectStructure(page, variant, "الإعدادات");
      await screenshot(page, name("settings-loading"), { fullPage: false });
      release();
      // The API's own Arabic words (its 500 body), else «تعذّر تحميل حسابك».
      await expect(page.locator("main").getByRole("alert")).toContainText(MESSAGES.serverError);
      await expectStructure(page, variant, "الإعدادات");
      await shot(page, name("settings-failed"));
      state.fail.delete("me");
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(page.getByRole("heading", { level: 2, name: "الملف الشخصي" })).toBeVisible();
      expectClean(guard, [500]);
    });

    test("/delete-account: a guest, a member's form, the confirm, done", async ({ page, context, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL);
      await open(page, "/delete-account");
      await expectStructure(page, variant, "حذف حسابك في سرد");
      await expect(page.locator("main").getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
      await shot(page, name("delete-guest"));

      await signIn(context, baseURL);
      await open(page, "/delete-account", page.getByRole("heading", { level: 2, name: "تأكيد حذف الحساب" }));
      await expect(page.getByText("رصيدك الآن 1,250 نقطة، ويسقط كله بحذف الحساب.")).toBeVisible();
      await expectStructure(page, variant, "حذف حسابك في سرد");
      await shot(page, name("delete-member"));

      await page.getByRole("button", { name: "حذف حسابي نهائياً" }).click();
      await expect(page.getByText("أدخل كلمة المرور", { exact: true })).toBeVisible();
      await expect(page.getByText("اكتب كلمة «حذف» كما هي للتأكيد")).toBeVisible();
      await expect(passwordField(page, "كلمة المرور")).toBeFocused();
      await screenshot(page, name("delete-errors"), { locator: page.locator("main section").last() });

      await passwordField(page, "كلمة المرور").fill("secret123");
      await field(page, "اكتب كلمة «حذف» للتأكيد").fill("حذف");
      await page.getByRole("button", { name: "حذف حسابي نهائياً" }).click();
      const dialog = page.getByRole("alertdialog", { name: "حذف حسابك نهائيًا؟" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: "إلغاء" })).toBeFocused();
      await settle(page);
      await screenshot(page, name("delete-confirm"), { fullPage: false });
      expect(state.writes).toEqual([]);
      await dialog.getByRole("button", { name: "حذف", exact: true }).click();
      await expect(page.locator("main h1")).toHaveText("تم حذف حسابك");
      expect(state.writes).toEqual(['DELETE /api/User/me {"password":"secret123"}']);
      await expectStructure(page, variant, "تم حذف حسابك");
      await shot(page, name("delete-done"));
      expectClean(guard);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Behaviour against the mocks: sign-in, sign-up, Google and the 13+ terms, the reset emails and links, the state pages.

test.describe("signing in and up (390)", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("sign-in from a member page: the token is stored and she is back on that page", async ({ page, context, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/settings");
    await page.locator("main").getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await field(page, "البريد أو اسم المستخدم").fill("  layla-noor ");
    await passwordField(page, "كلمة المرور").fill("secret123");
    await passwordField(page, "كلمة المرور").press("Enter");
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole("heading", { level: 2, name: "الملف الشخصي" })).toBeVisible();
    expect(state.writes).toEqual(["POST /api/identity/Login layla-noor"]);
    expect((await context.cookies()).find((cookie) => cookie.name === TOKEN)?.value).toBe("visual-token");
    expectClean(guard);
  });

  test("a suspended account and a locked sign-in: the API's words; a suspension offers the support address", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["suspended"]) });
    await open(page, "/login");
    await field(page, "البريد أو اسم المستخدم").fill("layla-noor");
    await passwordField(page, "كلمة المرور").fill("secret123");
    await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
    await expect(alert(page)).toContainText(MESSAGES.suspended);
    await expect(alert(page).getByRole("link", { name: "مراسلة الدعم" })).toHaveAttribute("href", "mailto:support@sardnovels.com");
    // Editing a field takes the old refusal away.
    await passwordField(page, "كلمة المرور").fill("secret1234");
    await expect(alert(page)).toHaveCount(0);
    state.refuse = new Set(["locked"]);
    await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
    await expect(alert(page)).toHaveText(MESSAGES.locked);
    await expect(alert(page).getByRole("link")).toHaveCount(0);
    expectClean(guard, [403, 429]);
  });

  test("sign-up: each rule under its field, the user name's characters as typed, the consent required", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["register"]) });
    await open(page, "/register");
    await field(page, "اسم المستخدم").fill("ليلى");
    await expect(page.getByText("استخدم الأحرف الإنجليزية (a-z) والأرقام فقط")).toBeVisible();
    await field(page, "اسم المستخدم").fill("ab");
    // Too short waits for the submit.
    await expect(page.locator("main").getByText(/يجب أن يحتوي اسم المستخدم/)).toHaveCount(0);
    await field(page, "البريد الإلكتروني").fill("writer@example");
    await passwordField(page, "كلمة المرور").fill("secret1");
    await passwordField(page, "تأكيد كلمة المرور").fill("secret2");
    await page.getByRole("button", { name: "إنشاء الحساب" }).click();
    const main = page.locator("main");
    await expect(main.getByText("اكتب الاسم الذي سيظهر للقرّاء")).toBeVisible();
    await expect(main.getByText("يجب أن يحتوي اسم المستخدم على 3 أحرف على الأقل")).toBeVisible();
    await expect(main.getByText("اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com")).toBeVisible();
    await expect(main.getByText("يجب أن تحتوي كلمة المرور على 8 أحرف على الأقل")).toBeVisible();
    await expect(main.getByText("كلمتا المرور غير متطابقتين")).toBeVisible();
    await expect(field(page, "الاسم المعروض")).toHaveAttribute("aria-invalid", "true");
    expect(state.writes).toEqual([]);

    await field(page, "الاسم المعروض").fill("كاتبة جديدة");
    await field(page, "اسم المستخدم").fill("new_writer");
    await field(page, "البريد الإلكتروني").fill("writer@example.com");
    await passwordField(page, "كلمة المرور").fill("secret123");
    await passwordField(page, "تأكيد كلمة المرور").fill("secret123");
    await page.getByRole("button", { name: "إنشاء الحساب" }).click();
    // Only the 13+ consent is left: focus on it, its reason under it, nothing sent.
    await expect(page.getByRole("checkbox")).toBeFocused();
    await expect(page.getByRole("checkbox")).toHaveAttribute("aria-invalid", "true");
    expect(state.writes).toEqual([]);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "إنشاء الحساب" }).click();
    await expect(alert(page)).toHaveText(MESSAGES.serverError);
    expect(state.writes).toHaveLength(1);
    expect(state.writes[0]).toContain('"Username":"new_writer","Email":"writer@example.com","DisplayName":"كاتبة جديدة","Password":"secret123"');

    state.refuse.clear();
    await page.getByRole("button", { name: "إنشاء الحساب" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم إنشاء حسابك. أهلًا بك في سرد!" })).toBeVisible();
    expect(await consentStored(page)).toBe("1");
    expectClean(guard, [500]);
  });

  test("the consent links open the legal pages in a new tab, the form kept", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/register");
    const links = page.locator("main form").getByRole("link");
    expect(await links.evaluateAll((all) => all.map((a) => [a.getAttribute("href"), a.target]))).toEqual([
      ["/terms", "_blank"],
      ["/guidelines", "_blank"],
      ["/privacy", "_blank"],
    ]);
    // A click on a link inside the box's label doesn't check the box.
    const [legal] = await Promise.all([page.context().waitForEvent("page"), links.first().click()]);
    await legal.close();
    await expect(page.getByRole("checkbox")).not.toBeChecked();
    expectClean(guard);
  });

  test("Google from /login: the 13+ terms first, once per browser; the sheet traps focus and gives it back", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/login");
    const google = page.getByRole("button", { name: "المتابعة مع Google" });
    await google.click();
    const sheet = page.getByRole("dialog", { name: "قبل المتابعة مع Google" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("checkbox")).toBeFocused();
    const next = sheet.getByRole("button", { name: "متابعة" });
    await expect(next).toBeDisabled();
    await settle(page);
    await screenshot(page, "account-consent-sheet-390-dark", { fullPage: false });
    // Tab stays inside the sheet.
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page))?.inDialog, "focus inside the sheet").toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(google).toBeFocused();
    expect(await consentStored(page)).toBeNull();

    await google.click();
    await sheet.getByRole("checkbox").check();
    await next.click();
    await page.waitForURL(/accounts\.google\.com/);
    const url = new URL(page.url());
    expect(url.searchParams.get("redirect_uri")).toBe("https://api-sareed.runasp.net/api/identity/google-callback");
    expect(url.searchParams.get("prompt")).toBeNull();
    await backFromGoogle(page);
    expect(await consentStored(page)).toBe("1");

    // Asked once: the next time Google opens straight away.
    await open(page, "/login");
    await page.getByRole("button", { name: "المتابعة مع Google" }).click();
    await page.waitForURL(/accounts\.google\.com/);
    expectClean(guard);
  });

  test("Google from /register with the box checked: no sheet, the box counts", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/register");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "المتابعة مع Google" }).click();
    await page.waitForURL(/accounts\.google\.com/);
    await backFromGoogle(page);
    expect(await consentStored(page)).toBe("1");
    expectClean(guard);
  });

  test("forgot password: the API's refusal, the address the link went to, «استخدام بريد آخر» keeps it", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["forgot"]) });
    await open(page, "/forgot-password");
    await field(page, "البريد الإلكتروني").fill(" layla@example.com ");
    await page.getByRole("button", { name: "إرسال الرابط" }).click();
    await expect(alert(page)).toHaveText(MESSAGES.tooManyRequests);
    state.refuse.clear();
    await page.getByRole("button", { name: "إرسال الرابط" }).click();
    await expect(page.locator("main h1")).toHaveText("تحقق من بريدك");
    await expect(page.locator("main")).toContainText("layla@example.com");
    expect(state.writes).toEqual([
      "POST /api/identity/forget-password layla@example.com",
      "POST /api/identity/forget-password layla@example.com",
    ]);
    await page.getByRole("button", { name: "استخدام بريد آخر" }).click();
    await expect(field(page, "البريد الإلكتروني")).toBeFocused();
    // An email field drops the spaces around its value itself.
    await expect(field(page, "البريد الإلكتروني")).toHaveValue("layla@example.com");
    expectClean(guard, [429]);
  });

  test("the reset link: sent with its UserId and token; an expired one says so; done goes to sign-in", async ({ page, baseURL }) => {
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["resetExpired"]) });
    await open(page, "/change-password?UserId=u-42&token=CfDJ8%2Babc%3D%3D");
    await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-2");
    await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
    await expect(page.getByText("كلمتا المرور غير متطابقتين")).toBeVisible();
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
    await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
    await expect(page.locator("main h1")).toHaveText("انتهت صلاحية الرابط");
    await expect(page.locator("main h1")).toBeFocused();
    expect(state.writes).toEqual(["POST /api/identity/reset-password u-42 CfDJ8+abc== 12"]);

    state.refuse.clear();
    await open(page, "/change-password?UserId=u-42&token=CfDJ8%2Babc%3D%3D");
    await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
    await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
    await expect(page.locator("main h1")).toHaveText("تم تحديث كلمة المرور");
    await expect(page.getByText("سيتم توجيهك إلى صفحة تسجيل الدخول خلال 3 ثوانٍ...")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/, { timeout: 6000 });
    expectClean(guard, [400]);
  });

  test("/auth/error: the suspension and error texts as they were", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    const contact = "للاستفسار راسلنا على support@sardnovels.com";
    await open(page, "/auth/error?error=account_suspended&until=2026-12-30");
    await expect(page.locator("main")).toContainText(`تم إيقاف حسابك مؤقتاً حتى 2026/12/30 لمخالفته قواعد سرد. ${contact}`);
    await open(page, "/auth/error?error=account_suspended&permanent=1");
    await expect(page.locator("main")).toContainText(`تم إيقاف حسابك نهائياً لمخالفته قواعد سرد. ${contact}`);
    await open(page, "/auth/error?error=auth_failed");
    await expect(page.locator("main h1")).toHaveText("فشل في التوثيق");
    await expect(page.locator("main")).toContainText("واجهنا مشكلة أثناء محاولة توثيق حسابك. يرجى المحاولة مرة أخرى.");
    await expect(page.locator("main")).toContainText("تفاصيل الخطأ:");
    // Each code the API's Google callback sends has its Arabic reason; the raw value never shows.
    for (const [query, reason] of [
      ["error=auth_failed", "تعذّر علينا إكمال تسجيل دخولك بحساب Google."],
      ["error=access_denied&error_description=The%20user%20denied%20access", "ألغيت تسجيل الدخول بحساب Google قبل أن يكتمل"],
      ["error=no_code", "لم يُكمل Google تسجيل الدخول."],
      ["error=temporarily_unavailable", "خدمة تسجيل الدخول في Google غير متاحة الآن."],
      ["error=consent_required", "يحتاج Google أن تختار حسابك وتوافق من جديد."],
      ["error=redirect_uri_mismatch", "بسبب خلل من جهتنا"],
      ["error=brand_new_code", "تعذّر علينا إكمال تسجيل دخولك بحساب Google."],
    ]) {
      await open(page, `/auth/error?${query}`);
      const main = page.locator("main");
      await expect(main).toContainText(reason);
      await expect(main).not.toContainText(/auth_failed|access_denied|denied access|no_code|temporarily|consent_required|redirect_uri|brand_new/);
    }
    await expect(page.locator("main").getByRole("link", { name: "اتصل بالدعم" })).toHaveAttribute("href", "mailto:support@sardnovels.com");
    await expect(page.locator("main").getByRole("link", { name: "تسجيل الدخول بالبريد" })).toHaveAttribute("href", "/login");
    await open(page, "/auth/error");
    await expect(page.locator("main")).not.toContainText("تفاصيل الخطأ:");
    expectClean(guard);
  });

  test("/auth/success: says where she goes; «المتابعة الآن» goes back to the saved page at once", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await page.addInitScript(() => {
      if (sessionStorage.getItem("sard-test-once")) return;
      sessionStorage.setItem("sard-test-once", "1");
      sessionStorage.setItem("sard-return-path", JSON.stringify({ path: "/library", at: Date.now() }));
    });
    await open(page, "/auth/success");
    await expect(page.getByText("ستعود إلى الصفحة التي كنت فيها خلال 3\u00a0ثوانٍ…")).toBeVisible();
    await expect(page.getByText("ستعود إلى الصفحة التي كنت فيها خلال ثانيتين…")).toBeVisible();
    await page.getByRole("button", { name: "المتابعة الآن" }).click();
    await expect(page).toHaveURL(/\/library$/);

    // Without a saved page: home, said so.
    await open(page, "/auth/success");
    await expect(page.getByText("تنتقل إلى الصفحة الرئيسية خلال 3\u00a0ثوانٍ…")).toBeVisible();
    expectClean(guard);
  });

  test("/auth/success: leaving it another way doesn't leave the saved page for the next sign-in", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await page.addInitScript(() => {
      if (sessionStorage.getItem("sard-test-once")) return;
      sessionStorage.setItem("sard-test-once", "1");
      sessionStorage.setItem("sard-return-path", JSON.stringify({ path: "/settings", at: Date.now() }));
    });
    await open(page, "/auth/success#passwordReset=1");
    await page.locator("main").getByRole("link", { name: "تعيين كلمة مرور جديدة" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    expect(await returnPath(page)).toBeNull();
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The settings against the mocks.

test.describe("settings (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("the profile: only what changed is sent, then her profile opens", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { me: { ...accountState().me, twitterUrl: "https://x.com/layla" } });
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "الملف الشخصي" }));
    // Nothing changed: said, nothing sent.
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "لم يتم تغيير أي شيء" })).toBeVisible();
    await field(page, "الاسم المعروض").fill(" ليلى ن. ");
    await page.getByRole("textbox", { name: "النبذة" }).fill("أكتب.");
    await field(page, "إكس (تويتر)").fill("");
    await field(page, "فيسبوك").fill("javascript:alert(1)");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page.getByText("اكتب رابط صفحة ويب، مثل https://x.com/اسمك")).toBeVisible();
    await expect(field(page, "فيسبوك")).toBeFocused();
    expect(state.writes).toEqual([]);
    // «تراجع عن التعديلات» puts the profile back.
    await page.getByRole("button", { name: "تراجع عن التعديلات" }).click();
    await expect(field(page, "الاسم المعروض")).toHaveValue("ليلى نور");
    await expect(page.getByRole("button", { name: "تراجع عن التعديلات" })).toHaveCount(0);

    await field(page, "الاسم المعروض").fill(" ليلى ن. ");
    await page.getByRole("textbox", { name: "النبذة" }).fill("أكتب.");
    await field(page, "إكس (تويتر)").fill("");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page).toHaveURL(/\/profile\/layla-noor$/);
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم تحديث الملف الشخصي" })).toBeVisible();
    expect(state.writes).toEqual([
      `PATCH /api/User/update-me ${JSON.stringify({ displayName: "ليلى ن.", userBio: "أكتب.", twitterUrl: "" })}`,
    ]);
    expectClean(guard);
  });

  test("the profile: a user name in use under its field; a picture refused here, another one sent", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["updateMeTaken"]) });
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "الملف الشخصي" }));
    await field(page, "اسم المستخدم").fill("taken-name");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page.locator("section#profile").getByText(MESSAGES.updateMeTaken)).toBeVisible();
    await expect(field(page, "اسم المستخدم")).toBeFocused();
    await expect(alert(page)).toHaveCount(0);

    // Too big: refused before any upload.
    await page.locator("#profile-photo-input").setInputFiles({
      name: "big.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(6 * 1024 * 1024),
    });
    await expect(page.getByText("حجم الصورة 6.00 ميغابايت، والحد الأقصى 5 ميغابايت.")).toBeVisible();
    await page.locator("#profile-photo-input").setInputFiles({ name: "cover.gif", mimeType: "image/gif", buffer: Buffer.alloc(10) });
    await expect(page.getByText("الصيغة غير مدعومة. اختر صورة JPEG أو PNG أو WebP.")).toBeVisible();
    // Named .png but not a picture the browser can open: refused too, never sent.
    await page.locator("#profile-photo-input").setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.alloc(2048) });
    await expect(page.getByText("تعذّر فتح هذه الصورة، فقد تكون تالفة. اختر صورة أخرى.")).toBeVisible();
    await expect(page.getByText("صورة جديدة، تُحفظ مع التعديلات")).toHaveCount(0);
    expect(state.writes).toHaveLength(1);

    state.refuse.clear();
    await field(page, "اسم المستخدم").fill("layla-noor");
    await page.locator("#profile-photo-input").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG_1X1 });
    await expect(page.getByText("صورة جديدة، تُحفظ مع التعديلات")).toBeVisible();
    await expect(page.locator("section#profile img[src^='blob:']")).toHaveCount(1);
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page).toHaveURL(/\/profile\/layla-noor$/);
    expect(state.writes[1]).toBe(`PATCH /api/User/update-me ${JSON.stringify({ ProfilePhoto: "file:me.png" })}`);
    expectClean(guard, [400]);
  });

  test("change password: a wrong current one under its field; done, the fields empty", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["passwordMismatch"]) });
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تغيير كلمة المرور" }));
    const section = page.locator("section#password");
    await section.getByRole("button", { name: "تغيير كلمة المرور" }).click();
    await expect(section.getByText("كلمة المرور الحالية مطلوبة")).toBeVisible();
    await expect(passwordField(page, "كلمة المرور الحالية")).toBeFocused();
    await passwordField(page, "كلمة المرور الحالية").fill("wrong");
    await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
    await section.getByRole("button", { name: "تغيير كلمة المرور" }).click();
    await expect(section.getByText("كلمة المرور الحالية غير صحيحة")).toBeVisible();
    await expect(passwordField(page, "كلمة المرور الحالية")).toBeFocused();
    state.refuse.clear();
    await passwordField(page, "كلمة المرور الحالية").fill("secret123");
    await section.getByRole("button", { name: "تغيير كلمة المرور" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم تغيير كلمة المرور" })).toBeVisible();
    await expect(passwordField(page, "كلمة المرور الحالية")).toHaveValue("");
    await expect(passwordField(page, "كلمة المرور الجديدة")).toHaveValue("");
    expect(state.writes).toEqual(["PATCH /api/User/update-password", "PATCH /api/User/update-password"]);
    expectClean(guard, [400]);
  });

  test("a first password (#53): set within 10 minutes of a sign-in, and the card becomes «تغيير كلمة المرور»", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, tokenIssued(120));
    const { guard, state } = await prepare(page, baseURL, { me: { ...accountState().me, hasPassword: false } });
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
    const section = page.locator("section#password");
    await expect(section.getByRole("link", { name: "أرسل رابطًا إلى بريدي بدلًا من ذلك" })).toHaveAttribute("href", "/forgot-password");
    await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
    await section.getByRole("button", { name: "تعيين كلمة المرور" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم تعيين كلمة المرور." })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "تغيير كلمة المرور" })).toBeFocused();
    expect(state.writes).toEqual(['POST /api/User/set-password ["newPassword"]']);
    expectClean(guard);
  });

  test("a first password when the API asks for a new sign-in, or it is set already", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, tokenIssued(120));
    const { guard, state } = await prepare(page, baseURL, {
      me: { ...accountState().me, hasPassword: false },
      refuse: new Set(["setPasswordReauth"]),
    });
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
    const section = page.locator("section#password");
    await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
    await section.getByRole("button", { name: "تعيين كلمة المرور" }).click();
    await expect(section.getByText(MESSAGES.reauthRequired)).toBeVisible();
    await section.getByRole("button", { name: "سجّل الدخول بحساب Google" }).click();
    // Another Google account in the picker could make a new account: the 13+ terms first (none on record here).
    await acceptConsentSheet(page);
    await page.waitForURL(/accounts\.google\.com/);
    expect(new URL(page.url()).searchParams.get("prompt")).toBe("select_account");
    await backFromGoogle(page);
    expect(await returnPath(page)).toBe("/settings");

    state.refuse = new Set(["setPasswordAlreadySet"]);
    state.me = { ...state.me, hasPassword: false };
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
    await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
    await page.locator("section#password").getByRole("button", { name: "تعيين كلمة المرور" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: MESSAGES.passwordAlreadySet })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "تغيير كلمة المرور" })).toBeVisible();
    expectClean(guard, [400, 403]);
  });

  test("blocked members: the next page, an unblock (focus to the next row), a refusal, the empty state", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL);
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "المستخدمون المحظورون" }));
    const rows = page.getByRole("list", { name: "من حظرتهم" }).getByRole("listitem");
    await expect(rows).toHaveCount(20);
    await expect(rows.first().getByRole("link")).toHaveAttribute("href", "/profile/reader1");
    const more = page.locator("section#blocked").getByRole("button", { name: "عرض المزيد" });
    if (await more.isVisible()) await more.click();
    await expect(rows).toHaveCount(23);

    await rows.first().getByRole("button", { name: "إلغاء الحظر عن قارئ 1" }).click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "تم إلغاء حظر قارئ 1" })).toBeVisible();
    await expect(rows).toHaveCount(22);
    await expect(page.getByRole("button", { name: `إلغاء الحظر عن ${BLOCKED[1].displayName}` })).toBeFocused();
    expect(state.writes).toEqual([`DELETE /api/User/block/${BLOCKED[0].userId}`]);

    state.refuse.add("unblock");
    await rows.first().getByRole("button").click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: MESSAGES.serverError })).toBeVisible();
    await expect(rows).toHaveCount(22);

    state.refuse.clear();
    state.blocked = [state.blocked[0]];
    await page.reload();
    await expect(rows).toHaveCount(1);
    await rows.first().getByRole("button").click();
    await expect(page.getByText("لا يوجد مستخدمون محظورون")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "المستخدمون المحظورون" })).toBeFocused();
    expectClean(guard, [500]);
  });

  test("blocked members that failed to load: the error and its retry, never «nobody»", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { fail: new Set(["blocked"]) });
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "المستخدمون المحظورون" }));
    const section = page.locator("section#blocked");
    await expect(section.getByRole("alert")).toContainText("تعذّر تحميل قائمة المحظورين");
    await expect(section.getByText("لا يوجد مستخدمون محظورون")).toHaveCount(0);
    state.fail.clear();
    await section.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(page.getByRole("list", { name: "من حظرتهم" }).getByRole("listitem")).toHaveCount(20);
    expectClean(guard, [503]);
  });

  test("«المظهر»: hidden while theme switching is off; with it, the choice changes the site at once", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "الملف الشخصي" }));
    await page.locator("section#appearance").getByRole("radio", { name: "فاتح" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator("section#appearance").getByRole("radio", { name: "داكن" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // The flag off (no preview in this browser): no «المظهر», and the page stays dark.
    await page.addInitScript(() => localStorage.removeItem("sard-theme-preview"));
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "الملف الشخصي" }));
    await expect(page.locator("section#appearance")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "أقسام الإعدادات" }).getByRole("link", { name: "المظهر" })).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Deleting the account against the mocks.

test.describe("deleting the account (390)", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("a wrong password: the API's words, the form kept; Escape in the confirm gives focus back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["deleteWrongPassword"]) });
    await open(page, "/delete-account", page.getByRole("heading", { level: 2, name: "تأكيد حذف الحساب" }));
    await passwordField(page, "كلمة المرور").fill("wrong");
    await field(page, "اكتب كلمة «حذف» للتأكيد").fill(" حَذْف ");
    const submit = page.getByRole("button", { name: "حذف حسابي نهائياً" });
    await submit.click();
    const dialog = page.getByRole("alertdialog", { name: "حذف حسابك نهائيًا؟" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(submit).toBeFocused();
    expect(state.writes).toEqual([]);

    await submit.click();
    await dialog.getByRole("button", { name: "حذف", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(alert(page)).toHaveText(MESSAGES.deleteWrongPassword);
    await expect(passwordField(page, "كلمة المرور")).toHaveValue("wrong");
    expect(state.writes).toEqual(['DELETE /api/User/me {"password":"wrong"}']);
    expect((await context.cookies()).some((cookie) => cookie.name === TOKEN)).toBe(true);
    expectClean(guard, [403]);
  });

  test("an account made with Google: a recent sign-in deletes without a password", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, tokenIssued(60));
    const { guard, state } = await prepare(page, baseURL, { me: { ...accountState().me, hasPassword: false } });
    await open(page, "/delete-account", page.getByRole("heading", { level: 2, name: "تأكيد حذف الحساب" }));
    await expect(page.getByText("سجّلت الدخول بحساب Google قبل قليل")).toBeVisible();
    await expect(page.locator('main input[type="password"]')).toHaveCount(0);
    await field(page, "اكتب كلمة «حذف» للتأكيد").fill("حذف");
    await page.getByRole("button", { name: "حذف حسابي نهائياً" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true }).click();
    await expect(page.locator("main h1")).toHaveText("تم حذف حسابك");
    await expect(page.locator("main h1")).toBeFocused();
    expect(state.writes).toEqual(["DELETE /api/User/me "]);
    expect((await context.cookies()).some((cookie) => cookie.name === TOKEN)).toBe(false);
    expectClean(guard);
  });

  test("an account made with Google: an old sign-in asks for Google first, and back here", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, tokenIssued(3600));
    const { guard } = await prepare(page, baseURL, { me: { ...accountState().me, hasPassword: false } });
    await open(page, "/delete-account", page.getByRole("heading", { level: 2, name: "تأكيد حذف الحساب" }));
    await expect(page.getByRole("button", { name: "حذف حسابي نهائياً" })).toHaveCount(0);
    await page.getByRole("button", { name: "سجّل الدخول بحساب Google" }).click();
    await acceptConsentSheet(page);
    await page.waitForURL(/accounts\.google\.com/);
    expect(new URL(page.url()).searchParams.get("prompt")).toBe("select_account");
    await backFromGoogle(page);
    expect(await returnPath(page)).toBe("/delete-account");
    expectClean(guard);
  });

  test("a guest's «تسجيل الدخول» remembers the page", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/delete-account");
    await page.locator("main").getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await returnPath(page)).toBe("/delete-account");
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard, C11 reduced motion, and the 768 and 1024 spot checks.

test.describe("keyboard (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("/login in visual order: Google, the fields, the eye, «نسيت كلمة المرور؟», the submit, «إنشاء حساب»; focus shows", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    await open(page, "/login");
    await page.locator("main").focus();
    const order = [];
    for (let step = 0; step < 7; step += 1) {
      await page.keyboard.press("Tab");
      const current = await page.evaluate(() => {
        const element = document.activeElement;
        const style = getComputedStyle(element);
        const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
        const inset = style.boxShadow !== "none" || getComputedStyle(element.parentElement).boxShadow !== "none";
        return {
          name: (element.getAttribute("aria-label") || element.labels?.[0]?.textContent || element.textContent).trim(),
          visible: ring || inset,
        };
      });
      order.push(current.name);
      expect(current.visible, `focus shows on «${current.name}»`).toBe(true);
    }
    expect(order).toEqual([
      "المتابعة مع Google",
      "البريد أو اسم المستخدم",
      "كلمة المرور",
      "إظهار كلمة المرور",
      "نسيت كلمة المرور؟",
      "تسجيل الدخول",
      "إنشاء حساب",
    ]);
    expectClean(guard);
  });

  test("/settings: the list of sections takes her to each one", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "الملف الشخصي" }));
    const nav = page.getByRole("navigation", { name: "أقسام الإعدادات" });
    await expect(nav.getByRole("link")).toHaveText(["الملف الشخصي", "المظهر", "تغيير كلمة المرور", "المستخدمون المحظورون", "المساعدة والمعلومات", "حذف الحساب"]);
    await nav.getByRole("link", { name: "حذف الحساب" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#delete$/);
    await expect.poll(() => page.evaluate(() => Math.round(document.getElementById("delete").getBoundingClientRect().top))).toBeLessThan(200);
    expectClean(guard);
  });
});

test.describe("reduced motion", () => {
  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test.describe(variant.name, () => {
      test.use(contextOptions(variant));

      test("the settings' skeleton doesn't shimmer; the 13+ sheet and the delete confirm don't slide", async ({ page, context, baseURL }) => {
        const longest = () =>
          page.evaluate(() =>
            Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
          );
        const { guard } = await prepare(page, baseURL, {}, { reducedMotion: "reduce" });
        await open(page, "/login");
        await page.getByRole("button", { name: "المتابعة مع Google" }).click();
        await expect(page.getByRole("dialog", { name: "قبل المتابعة مع Google" })).toBeVisible();
        expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
        await page.keyboard.press("Escape");

        await signIn(context, baseURL);
        let release;
        const held = new Promise((resolve) => {
          release = resolve;
        });
        await page.route("https://api-sareed.runasp.net/api/User/my-profile", async (route) => {
          await held;
          return route.fallback();
        });
        await page.goto("/settings");
        const skeleton = page.locator('main [aria-busy="true"] .skeleton').first();
        await expect(skeleton).toBeVisible();
        expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
        release();
        await page.goto("/delete-account");
        await passwordField(page, "كلمة المرور").fill("secret123");
        await field(page, "اكتب كلمة «حذف» للتأكيد").fill("حذف");
        await page.getByRole("button", { name: "حذف حسابي نهائياً" }).click();
        await expect(page.getByRole("alertdialog")).toBeVisible();
        expect(await longest(), "no animation longer than 1ms").toBeLessThanOrEqual(1);
        expectClean(guard);
      });
    });
  }
});

for (const width of [768, 1024]) {
  test.describe(`spot check at ${width}`, () => {
    test.use(contextOptions({ width, height: 1000, theme: width === 768 ? "dark" : "light" }));
    for (const [pageName, path, h1, member] of [
      ["login", "/login", "مرحباً بعودتك"],
      ["register", "/register", "مرحباً بك"],
      ["settings", "/settings", "الإعدادات", true],
      ["delete", "/delete-account", "حذف حسابك في سرد", true],
    ]) {
      test(`${pageName}: no horizontal scroll, one h1, real links`, async ({ page, context, baseURL }) => {
        if (member) await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL);
        await open(page, path, member ? page.locator("main form, main section h2").last() : undefined);
        await expectNoHorizontalScroll(page);
        expect(await expectOneH1(page)).toBe(h1);
        expect(await badLinks(page)).toEqual([]);
        await page.evaluate(() => window.scrollTo(0, 0));
        await screenshot(page, `account-${pageName}-${width}`, { fullPage: false });
        expectClean(guard);
      });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The Phase 4 fix round: a device clock set fast, a session that ended, Google's error codes in Arabic, the 13+ terms
// before the re-sign-in buttons; at 390 and 1440.

for (const variant of [VARIANTS[0], VARIANTS[3]]) {
  test.describe(`fix round at ${variant.name}`, () => {
    test.use(contextOptions(variant));
    const name = (page) => `account-fix-${page}-${variant.name}`;

    test("a clock 15 minutes fast: right after a sign-in a first password can be set, and a Google account deleted", async ({
      page,
      baseURL,
    }) => {
      // The device's clock runs 15 minutes ahead of the server's (the token's iat is the server's).
      await page.addInitScript(() => {
        const realNow = Date.now.bind(Date);
        Date.now = () => realNow() + 15 * 60 * 1000;
      });
      const { guard } = await prepare(page, baseURL, {
        token: tokenIssued(5),
        me: { ...accountState().me, hasPassword: false },
      });
      await open(page, "/login");
      await field(page, "البريد أو اسم المستخدم").fill("layla-noor");
      await passwordField(page, "كلمة المرور").fill("secret123");
      await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
      await expect(page).toHaveURL(/\/$/);

      await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
      const section = page.locator("section#password");
      await expect(passwordField(page, "كلمة المرور الجديدة")).toBeVisible();
      await expect(section.getByRole("button", { name: "سجّل الدخول بحساب Google" })).toHaveCount(0);
      await screenshot(page, name("clock-fast-set-password"), { locator: section });

      await open(page, "/delete-account", page.getByRole("heading", { level: 2, name: "تأكيد حذف الحساب" }));
      await expect(page.getByText("سجّلت الدخول بحساب Google قبل قليل")).toBeVisible();
      await expect(page.getByRole("button", { name: "حذف حسابي نهائياً" })).toBeVisible();
      expectClean(guard);
    });

    test("a session that ended on /settings: the sign-in state says so, and this browser is signed out", async ({
      page,
      context,
      baseURL,
    }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, { fail: new Set(["meExpired"]) });
      await open(page, "/settings", page.getByText("انتهت جلستك. سجّل الدخول مرة أخرى لتعديل إعداداتك."));
      await expectStructure(page, variant, "الإعدادات");
      await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
      await expect(page.locator("main").getByRole("button", { name: "إعادة المحاولة" })).toHaveCount(0);
      expect((await context.cookies()).some((cookie) => cookie.name === TOKEN)).toBe(false);
      await shot(page, name("settings-session-ended"));
      await page.locator("main").getByRole("link", { name: "تسجيل الدخول" }).click();
      await expect(page).toHaveURL(/\/login$/);
      expect(await returnPath(page)).toBe("/settings");
      expect(state.writes).toEqual([]);
      // The shell's own read of the profile (useGetLoggedInUser, shared and unchanged in this phase) can't parse the
      // empty 401 body: it logs that and returns nothing, which TanStack Query logs too. Every page logs both for a
      // session that ended; only those two lines are let through here.
      const shellLogs = /Unexpected end of JSON input|Query data cannot be undefined[^"]*"me"/;
      expectClean({ ...guard, errors: guard.errors.filter((error) => !shellLogs.test(error)) }, [401]);
    });

    test("/auth/error with Google's code: the reason in Arabic, never the code", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/auth/error?error=access_denied&error_description=The%20user%20denied%20access");
      await expectStructure(page, variant, "فشل في التوثيق");
      await expect(page.locator("main")).toContainText("ألغيت تسجيل الدخول بحساب Google قبل أن يكتمل");
      await expect(page.locator("main")).not.toContainText(/access_denied|denied/);
      await shot(page, name("auth-error-access-denied"));
      expectClean(guard);
    });

    test("the re-sign-in Google button on /settings asks the 13+ terms first", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL, tokenIssued(3600));
      const { guard } = await prepare(page, baseURL, { me: { ...accountState().me, hasPassword: false } });
      await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
      await page.locator("section#password").getByRole("button", { name: "سجّل الدخول بحساب Google" }).click();
      const sheet = page.getByRole("dialog", { name: "قبل المتابعة مع Google" });
      await expect(sheet).toBeVisible();
      await settle(page);
      await screenshot(page, name("settings-google-consent"), { fullPage: false });
      await page.keyboard.press("Escape");
      await expect(page.locator("section#password").getByRole("button", { name: "سجّل الدخول بحساب Google" })).toBeFocused();
      // With the terms on record, it goes straight to Google.
      await page.evaluate(() => localStorage.setItem("sard-terms-consent", "1"));
      await page.locator("section#password").getByRole("button", { name: "سجّل الدخول بحساب Google" }).click();
      await page.waitForURL(/accounts\.google\.com/);
      expectClean(guard);
    });
  });
}

test.describe("a session that ended during a write (390)", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("set-password answering 401: says the session ended, and offers to sign in back to /settings", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL, tokenIssued(60));
    const { guard } = await prepare(page, baseURL, {
      me: { ...accountState().me, hasPassword: false },
      refuse: new Set(["setPasswordExpired"]),
    });
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "تعيين كلمة مرور" }));
    const section = page.locator("section#password");
    await passwordField(page, "كلمة المرور الجديدة").fill("new-secret-1");
    await passwordField(page, "تأكيد كلمة المرور الجديدة").fill("new-secret-1");
    await section.getByRole("button", { name: "تعيين كلمة المرور" }).click();
    await expect(section.getByRole("alert")).toContainText("انتهت جلستك. سجّل الدخول مرة أخرى.");
    await screenshot(page, "account-fix-set-password-401-390-dark", { locator: section });
    await section.getByRole("alert").getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await returnPath(page)).toBe("/settings");
    expectClean(guard, [401]);
  });

  test("delete answering 401: signed out here, the reason kept above «تسجيل الدخول»", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { refuse: new Set(["deleteExpired"]) });
    await open(page, "/delete-account", page.getByRole("heading", { level: 2, name: "تأكيد حذف الحساب" }));
    await passwordField(page, "كلمة المرور").fill("secret123");
    await field(page, "اكتب كلمة «حذف» للتأكيد").fill("حذف");
    await page.getByRole("button", { name: "حذف حسابي نهائياً" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true }).click();
    await expect(page.getByRole("heading", { level: 2, name: "سجّل الدخول لحذف حسابك" })).toBeVisible();
    await expect(alert(page)).toHaveText("انتهت جلستك، سجّل الدخول مرة أخرى ثم أعد المحاولة");
    await expect(page.locator("main").getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
    expect((await context.cookies()).some((cookie) => cookie.name === TOKEN)).toBe(false);
    await screenshot(page, "account-fix-delete-401-390-dark", { locator: page.locator("main section").last() });
    expectClean(guard, [401]);
  });
});

test.describe("settings extras (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("«عرض ملفي», and the list of sections marks the one being read", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/settings", page.getByRole("heading", { level: 2, name: "الملف الشخصي" }));
    await expect(page.locator("section#profile").getByRole("link", { name: "عرض ملفي" })).toHaveAttribute("href", "/profile/layla-noor");
    const nav = page.getByRole("navigation", { name: "أقسام الإعدادات" });
    const current = () => nav.locator('[aria-current="location"]');
    await expect(current()).toHaveText("الملف الشخصي");
    await nav.getByRole("link", { name: "المساعدة والمعلومات" }).click();
    await expect(current()).toHaveText(/المساعدة والمعلومات|حذف الحساب/);
    await nav.getByRole("link", { name: "تغيير كلمة المرور" }).click();
    await expect(current()).toHaveText("تغيير كلمة المرور");
    await expect(current()).toHaveCount(1);
    await screenshot(page, "account-fix-settings-nav-1440-dark", { fullPage: false });
    expectClean(guard);
  });
});
