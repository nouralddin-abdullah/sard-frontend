import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import { accountApi, accountState } from "./fixtures/account.js";
import { contextOptions, expectClean, preparePage, VARIANTS } from "./harness.js";
import { diffLines, settledHead, sortKeys } from "../seo-meta/harness.js";

// Phase 4 on a production build (the dev server's StrictMode drops react-helmet-async's tags, and sends a token on
// /auth/success to port 5173): the head of the account pages, and /auth/success reading the token.
//
// - /forgot-password, /change-password, /auth/success, /auth/error and /settings: their own title and noindex, no
//   canonical (decision D10; public/_headers sends the same noindex).
// - /login and /register: indexable with the site's default head, as before (docs/seo/indexing-decisions.md; their
//   golden values are in tests/seo-meta). /delete-account keeps its own tags in every state (also tests/seo-meta).
// - /auth/success stores the token from the URL fragment (or the older query form), strips it from the address bar and
//   goes back to the page that sent the reader to sign in.
// - Phase 7: /login and /register set that default head themselves (DefaultMeta), so after an in-app move from a page
//   with its own tags (the studio sending a guest to /login, «العودة لتسجيل الدخول» from /forgot-password) the head is
//   the golden one again, not the last page's title, and not without the defaults that page had replaced.

const TOKEN = "sard-auth-token";

/** The tags react-helmet-async manages: title, robots, canonical, og:url. */
const head = (page) =>
  page.evaluate(() => ({
    title: document.title,
    robots: [...document.querySelectorAll('meta[name="robots"]')].map((meta) => meta.content),
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((link) => link.href),
    ogUrl: [...document.querySelectorAll('meta[property="og:url"]')].map((meta) => meta.content),
  }));

const expectHead = async (page, expected) => {
  await expect.poll(() => head(page).then((tags) => tags.title)).toBe(expected.title);
  const tags = await head(page);
  expect(tags.robots, "one robots tag").toEqual([expected.robots]);
  expect(tags.canonical).toEqual(expected.canonical ?? []);
  expect(tags.ogUrl).toEqual(expected.canonical ?? []);
};

test.use(contextOptions(VARIANTS[2]));

const prepare = async (page, baseURL) => {
  const guard = await preparePage(page, baseURL);
  const state = await accountApi(page, accountState());
  return { guard, state };
};

test("the sign-in pages: their titles and noindex; /login and /register keep the site's indexable head", async ({ page, baseURL }) => {
  setSession({});
  const { guard } = await prepare(page, baseURL);
  for (const [path, title] of [
    ["/forgot-password", "نسيت كلمة المرور | سرد"],
    ["/change-password?UserId=u1&token=t", "كلمة مرور جديدة | سرد"],
    ["/change-password", "كلمة مرور جديدة | سرد"],
    ["/auth/error?error=account_suspended&permanent=1", "تعذّر تسجيل الدخول | سرد"],
    ["/auth/success#passwordReset=1", "تم تسجيل الدخول | سرد"],
  ]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await test.step(path, () => expectHead(page, { title, robots: "noindex" }));
  }
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await test.step(path, () => expectHead(page, { title: "سرد - منصة القراءة والكتابة العربية", robots: "index, follow" }));
  }
  expectClean(guard);
});

// The golden head of /login and /register (tests/seo-meta/golden.json, compared there on a fresh load), field by field.
const GOLDEN = JSON.parse(readFileSync(new URL("../seo-meta/golden.json", import.meta.url), "utf8"));
const ASSERTED = ["title", "description", "canonical", "robots", "og", "twitter", "jsonLd", "otherHelmetTags", "html"];
const pick = (head) => sortKeys(Object.fromEntries(ASSERTED.map((field) => [field, head[field] ?? null])));

const expectGoldenHead = async (page, route) => {
  await expect.poll(() => page.title()).toBe(GOLDEN[route].title);
  const now = pick(await settledHead(page));
  const want = pick(GOLDEN[route]);
  expect(diffLines(want, now), `${route}: the head differs from the golden one`).toEqual([]);
};

test("/login and /register after an in-app move from a page with its own tags: the site's default head, as on a fresh load", async ({
  page,
  baseURL,
}) => {
  setSession({});
  const { guard } = await prepare(page, baseURL);

  // A guest opens the studio (its title, noindex), which sends her to /login.
  await page.goto("/dashboard/works");
  await expect(page).toHaveURL(`${baseURL}/login`);
  await expect(page.locator("main h1")).toHaveText("مرحباً بعودتك");
  await test.step("/login after the studio", () => expectGoldenHead(page, "login"));

  // «إنشاء حساب»: an in-app move to /register.
  await page.locator("main").getByRole("link", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(`${baseURL}/register`);
  await test.step("/register after /login", () => expectGoldenHead(page, "register"));

  // /forgot-password has its own title and noindex; its «العودة لتسجيل الدخول» comes back to /login.
  await page.goto("/forgot-password");
  await expect.poll(() => page.title()).toBe("نسيت كلمة المرور | سرد");
  await page.locator("main").getByRole("link", { name: "العودة لتسجيل الدخول" }).click();
  await expect(page).toHaveURL(`${baseURL}/login`);
  await test.step("/login after /forgot-password", () => expectGoldenHead(page, "login"));
  expectClean(guard);
});

for (const signedIn of [false, true]) {
  test(`/settings ${signedIn ? "for a member" : "for a guest"}: its title and noindex; /delete-account keeps its tags`, async ({
    page,
    context,
    baseURL,
  }) => {
    setSession({});
    if (signedIn) await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
    const { guard } = await prepare(page, baseURL);
    await page.goto("/settings");
    await expect(page.locator("main h1")).toHaveText("الإعدادات");
    await expectHead(page, { title: "الإعدادات | سرد", robots: "noindex" });
    await page.goto("/delete-account");
    await expect(page.locator("main h1")).toHaveText("حذف حسابك في سرد");
    await page.waitForLoadState("networkidle");
    await expect.poll(() => head(page).then((tags) => tags.title)).toBe("حذف الحساب | سرد");
    const tags = await head(page);
    expect(tags.robots).toEqual([]);
    expect(tags.canonical).toEqual(["https://www.sardnovels.com/delete-account"]);
    expect(tags.ogUrl).toEqual(["https://www.sardnovels.com/delete-account"]);
    expectClean(guard);
  });
}

for (const [form, suffix] of [
  ["the fragment", "#token=visual-token"],
  ["the older query", "?token=visual-token"],
]) {
  test(`/auth/success: the token from ${form} is stored, taken off the address bar, and she is back on the page she left`, async ({
    page,
    context,
    baseURL,
  }) => {
    setSession({});
    const { guard } = await prepare(page, baseURL);
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("sard-test-once")) {
        sessionStorage.setItem("sard-test-once", "1");
        sessionStorage.setItem("sard-return-path", JSON.stringify({ path: "/settings", at: Date.now() }));
      }
    });
    await page.goto(`/auth/success${suffix}`);
    await expect(page.locator("main h1")).toHaveText("تم التوثيق بنجاح!");
    await expect.poll(() => page.evaluate(() => window.location.href)).toBe(`${baseURL}/auth/success`);
    expect((await context.cookies()).find((cookie) => cookie.name === TOKEN)?.value).toBe("visual-token");
    await expect(page).toHaveURL(/\/settings$/, { timeout: 8000 });
    await expect(page.getByRole("heading", { level: 2, name: "الملف الشخصي" })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("sard-return-path"))).toBeNull();
    expectClean(guard);
  });
}

test("/auth/success after a sign-in that removed a password: it says so and waits for «متابعة»", async ({ page, context, baseURL }) => {
  setSession({});
  const { guard } = await prepare(page, baseURL);
  await page.goto("/auth/success#token=visual-token&passwordReset=1");
  await expect(page.locator("main").getByRole("alert")).toContainText("أزلنا كلمة المرور من حسابك");
  await page.waitForTimeout(4000);
  await expect(page).toHaveURL(`${baseURL}/auth/success`);
  expect((await context.cookies()).find((cookie) => cookie.name === TOKEN)?.value).toBe("visual-token");
  await expect(page.locator("main").getByRole("link", { name: "تعيين كلمة مرور جديدة" })).toHaveAttribute("href", "/forgot-password");
  await page.getByRole("button", { name: "متابعة" }).click();
  await expect(page).toHaveURL(`${baseURL}/`);
  expectClean(guard);
});
