/* global Buffer */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { tokenIssued } from "./visual/fixtures/account.js";
import { setSession } from "./visual/fixtures/api.js";
import { MY_NAME, badgesApi, badgesState, rulesOf, wearBadges } from "./visual/fixtures/badges.js";
import { FILES, PHOTO, frameRows, framesApi, framesState, photoApi, wornFrame } from "./visual/fixtures/frames.js";
import { PLACES } from "./visual/fixtures/places.js";
import { OTHER, OWNER, profileApi, profileState } from "./visual/fixtures/profile.js";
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
} from "./visual/harness.js";

// Avatar frames (docs/design/web-design-system.md §11.18): nothing of them while GET /api/app/config doesn't say there are
// any; the shop, buying and wearing; the frame round every picture; and the admins' page. The API is a stand-in with the
// server's rules and words (tests/visual/fixtures/frames.js). The titles and robots tags: tests/frames.build.spec.js.

const signIn = (context, baseURL, value = "test-token") => {
  setSession({});
  return context.addCookies([{ name: "sard-auth-token", value, url: baseURL }]);
};

/** An admin's token, as the server makes it. */
const adminToken = () => tokenIssued(60, { "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": "Admin" });

/** Opens a page over the profile's fixtures, signed in unless told otherwise; returns { state, guards, badges }. */
const open = async ({ page, context, baseURL }, path, { state = {}, profile = {}, badges = {}, signedIn = true, token, frames, reducedMotion } = {}) => {
  if (signedIn) await signIn(context, baseURL, token);
  const guards = await preparePage(page, baseURL, { reducedMotion });
  await photoApi(page);
  if (frames) await wearBadges(page, frames, "frame");
  await profileApi(page, profileState(profile));
  const badgesSeen = await badgesApi(page, badgesState({ enabled: false, ...badges }));
  const seen = await framesApi(page, framesState(state));
  if (path) await page.goto(path);
  return { state: seen, guards, badges: badgesSeen };
};

const main = (page) => page.locator("main");
const item = (page, key) => page.locator(`[data-frame="${key}"]`);
const dialog = (page) => page.locator("dialog[open]");
const question = (page) => page.getByRole("alertdialog");
const stage = (page) => page.getByRole("region").filter({ has: page.locator("#frame-name") });
const frameReads = (state) => state.reads.filter((path) => path !== "/api/app/config");
const moving = (key) => `img[src="${FILES}${key}.webp"]`;
const still = (key) => `img[src="${FILES}${key}-still.webp"]`;
/** Presses the button of the open question, once she can have read it: a press before that is ignored. */
const pay = async (page, points = 600, action = "click") => {
  const button = dialog(page).getByRole("button", { name: `اشترِه مقابل ${points} نقطة` });
  await expect(button).toBeVisible();
  await page.waitForTimeout(700);
  await button[action]();
};
const buying = (state) => state.writes.filter((write) => write.name.endsWith("/buy"));

test.describe("Off", () => {
  for (const [why, state] of [
    ["the server says there are none", { enabled: false }],
    ["an older server says nothing of them", { enabled: null }],
    ["the config can't be read", { configStatus: 503 }],
  ]) {
    test(`${why}: pictures and profiles are as before, and nothing is asked for`, async ({ page, context, baseURL }) => {
      const me = { ...OWNER, frame: wornFrame("cat") };
      const { state: seen } = await open({ page, context, baseURL }, `/profile/${OWNER.userName}`, { state, profile: { me }, frames: { "*": wornFrame("cat") } });
      await expect(main(page).locator("h1")).toHaveText(OWNER.displayName);
      await page.waitForLoadState("networkidle");
      await expect(main(page)).not.toContainText(/إطار/);
      await page.goto(`/profile/${OTHER.userName}`);
      await expect(main(page).locator("h1")).toHaveText(OTHER.displayName);
      await page.waitForLoadState("networkidle");
      await expect(page.locator(`img[src^="${FILES}"]`)).toHaveCount(0);
      expect(frameReads(seen)).toEqual([]);
      expect(seen.files).toEqual([]);
    });
  }

  test("the shop's address is one that isn't there", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/nothing-here", { state: { enabled: false } });
    const seen = async () => ({ title: await page.title(), text: await main(page).innerText() });
    await expect(main(page).locator("h1")).toBeVisible();
    const unknown = await seen();
    await page.goto("/frames?frame=cat");
    await expect.poll(seen).toEqual(unknown);
    expect(frameReads(state)).toEqual([]);
  });

  test("the page says so and tries again when the config can't be read", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames", { state: { configStatus: 503 } });
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 15_000 });
    state.configStatus = 200;
    await page.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(item(page, "cat")).toBeVisible();
  });
});

test.describe("The shop", () => {
  test("all frames with their price, whose they are and which is worn; the shelves; her balance", async ({ page, context, baseURL }) => {
    const { state, guards } = await open({ page, context, baseURL }, "/frames", { state: { owned: ["cat", "moon"], worn: "cat" } });
    await expect(main(page).locator("h1")).toHaveText("الإطارات");
    await expect(page.locator("[data-frame]")).toHaveCount(12);
    await expect(item(page, "cat")).toHaveAccessibleName(/^قطة المكتبة ?، ترتديه$/);
    await expect(item(page, "moon")).toHaveAccessibleName(/^حُلي القمر ?، ملكي$/);
    await expect(item(page, "cloud")).toHaveAccessibleName(/^الغيمة النعسانة ?، 600 نقطة$/);
    await expect(item(page, "dragon")).toHaveAccessibleName(/^التنين ?، بشارة «حتى النهاية»$/);
    // What she wears is on the large picture to begin with.
    await expect(stage(page).getByRole("heading")).toHaveText("قطة المكتبة");
    await expect(item(page, "cat")).toHaveAttribute("aria-pressed", "true");
    await expect(main(page).getByRole("link", { name: "رصيدك: 1,240 نقطة، افتح المحفظة" })).toHaveAttribute("href", `/profile/${MY_NAME}?tab=points`);

    const chips = page.getByRole("radiogroup", { name: "أقسام الإطارات" }).getByRole("radio");
    await expect(chips).toHaveText(["الكل", "إطاراتي", "ناعمة", "حكايات الليل", "حبر وورق", "كنوز", "تُكسب بالشارات"]);
    await chips.filter({ hasText: "ناعمة" }).click();
    await expect(page.locator("[data-frame]")).toHaveCount(3);
    await expect(page.getByRole("list", { name: "ناعمة" })).toBeVisible();
    await chips.filter({ hasText: "إطاراتي" }).click();
    await expect(page.locator("[data-frame]")).toHaveCount(2);
    await chips.filter({ hasText: "تُكسب بالشارات" }).click();
    await expect(page.locator("[data-frame]")).toHaveCount(1);
    await page.waitForLoadState("networkidle");
    expect(frameReads(state)).toEqual(["/api/frames"]);
    expectClean(guards);
  });

  test("she has none yet: her own shelf says so", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, "/frames");
    await page.getByRole("radio", { name: "إطاراتي" }).click();
    await expect(main(page).getByText("لا إطارات لك بعد")).toBeVisible();
  });

  test("a press puts a frame on the large picture, buys nothing, and is in the address", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=moon");
    await expect(stage(page).getByRole("heading")).toHaveText("حُلي القمر");
    await item(page, "rose").click();
    await expect(stage(page).getByRole("heading")).toHaveText("الورد والشوك");
    await expect(stage(page)).toContainText("تسقط بتلة، فتلتقطها شوكة.");
    await expect(stage(page).locator(still("rose"))).toBeVisible();
    await expect(page).toHaveURL("/frames?frame=rose");
    await expect(item(page, "rose")).toBeFocused();
    expect(state.writes).toEqual([]);
    await page.reload();
    await expect(stage(page).getByRole("heading")).toHaveText("الورد والشوك");
  });

  test("on a phone the large picture comes back into view when a frame far down is pressed", async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open({ page, context, baseURL }, "/frames");
    await item(page, "fangs").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await item(page, "fangs").click();
    await expect(stage(page).getByRole("heading")).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("buying: what it costs and leaves, one press one purchase, then it is hers and put on", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose", {
      state: { delay: { "POST /api/frames/rose/buy": 600 } },
      profile: { me: { ...OWNER, frame: null } },
    });
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    const sheet = dialog(page);
    await expect(sheet.getByRole("heading")).toHaveText("شراء «الورد والشوك»");
    await expect(sheet.getByText("رصيدك بعد الشراء").locator("..")).toContainText("640 نقطة");
    await expect(sheet).toContainText("لا تُستردّ، والإطار لا يُهدى ولا يُباع");
    // Focus is on the question, never on what pays.
    await expect(sheet.getByRole("heading")).toBeFocused();
    await pay(page, 600, "dblclick");
    await page.keyboard.press("Enter");
    await expect(sheet.getByText("صار لك")).toBeFocused();
    expect(buying(state)).toEqual([{ name: "POST /api/frames/rose/buy", body: { price: 600 } }]);
    // Bought isn't worn.
    expect(state.worn).toBe(null);
    await sheet.getByRole("button", { name: "ارتدِه الآن" }).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(state.worn).toBe("rose");
    await expect(page.getByRole("button", { name: "اخلعه" })).toBeVisible();
    await expect(item(page, "rose")).toContainText("ترتديه");
    await expect(main(page).getByRole("link", { name: /^رصيدك: 640 نقطة/ })).toBeVisible();
    // At once round her picture in the header, and on her profile.
    await expect(page.getByRole("banner").locator(still("rose")).first()).toBeVisible();
    await page.getByRole("button", { name: "قائمة الحساب" }).click();
    await page.getByRole("menuitem", { name: new RegExp(`@${MY_NAME}`) }).click();
    await expect(page.getByRole("link", { name: "إطار الورد والشوك، افتحه في متجر الإطارات" })).toHaveAttribute("href", "/frames?frame=rose");
  });

  test("later is later; putting on and taking off by the one button, which keeps the focus", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose");
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await pay(page);
    await dialog(page).getByRole("button", { name: "لاحقًا" }).click();
    const putOn = page.getByRole("button", { name: "ارتدِه", exact: true });
    await expect(putOn).toBeFocused();
    expect(state.worn).toBe(null);
    await page.keyboard.press("Enter");
    const takeOff = page.getByRole("button", { name: "اخلعه" });
    await expect(takeOff).toBeFocused();
    await expect(stage(page).getByRole("status")).toHaveText("صورتك الآن بإطار «الورد والشوك»");
    await takeOff.click();
    await expect(putOn).toBeFocused();
    expect(state.writes.at(-1)).toEqual({ name: "PUT /api/frames/me/worn", body: { key: null } });
  });

  test("too few points: how many are missing, and the way to more", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, "/frames?frame=moon", { state: { balance: 480 } });
    await expect(page.getByRole("button", { name: "900 نقطة", exact: true })).toBeDisabled();
    await expect(stage(page)).toContainText("ينقصك 420 نقطة.");
    await expect(stage(page).getByRole("link", { name: "أضف نقاطًا" })).toHaveAttribute("href", `/profile/${MY_NAME}?tab=points`);
  });

  test("the points went elsewhere meanwhile: the server's words, and the shop as it is now", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=moon");
    await page.getByRole("button", { name: "اشترِه مقابل 900 نقطة" }).click();
    state.balance = 100;
    await pay(page, 900);
    await expect(dialog(page).getByRole("alert")).toHaveText("رصيدك من النقاط غير كافٍ");
    await expect(dialog(page)).toContainText("ينقصك 800 نقطة.");
    await expect(dialog(page).getByRole("button", { name: "اشترِه مقابل 900 نقطة" })).toBeDisabled();
    // Enough in all, but not of what may be spent: only the server's words can say it.
    state.balance = 1240;
    const message = "النقاط التي ربحتها من رواياتك لا تُنفق هنا، ونقاطك المشتراة غير كافية";
    state.refuse["POST /api/frames/moon/buy"] = { status: 400, body: { code: "InsufficientBalance", message } };
    await page.reload();
    await page.getByRole("button", { name: "اشترِه مقابل 900 نقطة" }).click();
    await pay(page, 900);
    await expect(dialog(page).getByRole("alert")).toHaveText(message);
  });

  test("another price since: nothing is bought, and it asks again at the new one", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose");
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    state.rows = state.rows.map((row) => (row.key === "rose" ? { ...row, price: 700 } : row));
    await pay(page);
    await expect(dialog(page).getByRole("alert")).toContainText("تغيّر سعر الإطار");
    await expect(dialog(page).getByText("السعر", { exact: true }).locator("..")).toContainText("700 نقطة");
    expect(state.owned).toEqual([]);
    await pay(page, 700);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    expect(buying(state).map((write) => write.body.price)).toEqual([600, 700]);
  });

  test("an answer that got lost: the shop says that it is hers", async ({ page, context, baseURL }) => {
    const done = (state) => {
      state.owned.push("rose");
      state.balance -= 600;
    };
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose", { state: { refuse: { "POST /api/frames/rose/buy": { once: true, lost: true, done } } } });
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await pay(page);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    expect(buying(state)).toHaveLength(1);
    await dialog(page).getByRole("button", { name: "لاحقًا" }).click();
    await expect(main(page).getByRole("link", { name: /^رصيدك: 640 نقطة/ })).toBeVisible();
  });

  test("nobody knows whether it was bought: it says so, and a second press that finds it hers is done", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose");
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    state.refuse = { "POST /api/frames/rose/buy": { once: true, status: 503, body: {} }, "GET /api/frames": { status: 503, body: {} } };
    await pay(page);
    await expect(dialog(page).getByRole("alert")).toContainText("لا يُشترى الإطار مرتين", { timeout: 15_000 });
    state.refuse = {};
    state.owned.push("rose");
    state.balance = 640;
    await pay(page);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    await dialog(page).getByRole("button", { name: "لاحقًا" }).click();
    await expect(main(page).getByRole("link", { name: /^رصيدك: 640 نقطة/ })).toBeVisible();
  });

  test("one that left the shop while she was asked can't be bought", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose");
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    state.rows = state.rows.map((row) => (row.key === "rose" ? { ...row, isOn: false } : row));
    await pay(page);
    await expect(dialog(page).getByRole("alert")).toHaveText("الإطار غير موجود");
    await expect(dialog(page).getByRole("heading")).toHaveText("شراء «الورد والشوك»");
    await expect(dialog(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" })).toBeDisabled();
    await dialog(page).getByRole("button", { name: "ليس الآن" }).click();
    await expect(item(page, "rose")).toHaveCount(0);
  });

  test("one that only a badge gives: which, what for, and how far she is", async ({ page, context, baseURL }) => {
    const has = { ...badgesState().has, "to-the-end": { earned: ["2026-12-01T10:00:00Z", "2026-12-20T10:00:00Z"], value: 7 } };
    const { badges } = await open({ page, context, baseURL }, "/frames?frame=dragon", { state: { badges: true }, badges: { enabled: true, has } });
    await expect(stage(page)).toContainText("لا يُشترى. يأتيك مع شارة «حتى النهاية» عند المستوى 3.");
    await expect(stage(page)).toContainText("أكمل 20 رواية");
    await expect(stage(page).getByRole("progressbar")).toHaveAttribute("aria-valuetext", "7 من\u00A020");
    await expect(stage(page).getByRole("button")).toHaveCount(0);
    expect(badges.reads.filter((path) => path === "/api/badges/me")).toHaveLength(1);
  });

  test("a guest looks at everything, signs in to buy, and comes back to the frame", async ({ page, context, baseURL }) => {
    const { state, guards } = await open({ page, context, baseURL }, "/frames", { signedIn: false });
    await expect(page.locator("[data-frame]")).toHaveCount(12);
    await expect(page.getByRole("radio", { name: "إطاراتي" })).toHaveCount(0);
    await item(page, "moon").click();
    await expect(stage(page)).toContainText("900 نقطة");
    await page.waitForLoadState("networkidle");
    expectClean(guards);
    expect(frameReads(state)).toEqual(["/api/frames"]);
    await stage(page).getByRole("link", { name: "سجّل الدخول لشرائه" }).click();
    await expect(page).toHaveURL("/login");
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")).path)).toBe("/frames?frame=moon");
  });

  test("a session that ended is a guest's shop", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, null);
    await page.route("**/api/frames", async (route) => {
      const response = { balance: null, worn: null, frames: [{ ...frameRows()[0], ...wornFrame("cat"), owned: false, onSale: true, badge: null }] };
      await route.fulfill({ contentType: "application/json", body: JSON.stringify(response) });
    });
    await page.goto("/frames");
    await expect(stage(page).getByRole("link", { name: "سجّل الدخول لشرائه" })).toBeVisible();
  });

  test("what can't be read is said, with a way to try again; an empty shop too", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames", { state: { rows: [], refuse: { "GET /api/frames": { status: 503, body: {} } } } });
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 15_000 });
    state.refuse = {};
    await page.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(main(page).getByText("لا إطارات بعد")).toBeVisible();
  });
});

test.describe("Paying only by a press that was meant for it", () => {
  test("Enter held down on «اشترِه» opens the question and pays nothing, wherever focus goes", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose", { state: { balance: 3000 } });
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).focus();
    const hold = async (times) => {
      for (let index = 0; index < times; index += 1) {
        await page.keyboard.down("Enter");
        await page.waitForTimeout(40);
      }
    };
    await hold(25);
    await expect(dialog(page).getByRole("heading")).toBeFocused();
    await dialog(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).focus();
    await hold(10);
    await page.keyboard.up("Enter");
    expect(state.writes).toEqual([]);
    // Pressed anew, it is meant.
    await page.keyboard.press("Enter");
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    expect(buying(state)).toHaveLength(1);
  });

  test("the second tap of a double tap pays nothing, though the button came up under the finger", async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 360, height: 560 });
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose", { state: { balance: 3000 } });
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    const button = dialog(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" });
    // The press the browser gives the second tap: on what is there now, 300 ms after the first.
    await button.evaluate(async (element) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      element.click();
    });
    await page.waitForTimeout(300);
    expect(state.writes).toEqual([]);
    await expect(button).toBeEnabled();
    await pay(page);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
  });

  // The last two are screens of 1440 by 900 and 1600 by 900 at twice the size.
  for (const [width, height] of [[390, 844], [360, 560], [320, 568], [720, 450], [800, 450]]) {
    test(`what it leaves her and that it is for ever are seen with the button, ${width} by ${height}`, async ({ page, context, baseURL }) => {
      await page.setViewportSize({ width, height });
      await open({ page, context, baseURL }, "/frames?frame=rose");
      await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
      await animationsDone(dialog(page));
      const button = await dialog(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).boundingBox();
      const body = await dialog(page).locator("[data-sheet-body]").boundingBox();
      for (const words of ["رصيدك بعد الشراء", "لا تُستردّ"]) {
        const box = await dialog(page).getByText(words).boundingBox();
        expect(box.y, words).toBeGreaterThanOrEqual(body.y);
        expect(box.y + box.height, words).toBeLessThanOrEqual(body.y + body.height + 0.5);
      }
      expect(button.y + button.height).toBeLessThanOrEqual(height);
    });
  }
});

test.describe("Whose shop it is", () => {
  const signedInElsewhere = (context, baseURL, value = "token-b") => context.addCookies([{ name: "sard-auth-token", value, url: baseURL }]);
  const words = "تغيّر الحساب في تبويب آخر. راجع المتجر ثم حاول من جديد.";

  test("another member signed in in another tab pays nothing here, and it is said", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose");
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await signedInElsewhere(context, baseURL);
    await pay(page);
    await expect(main(page).getByRole("alert")).toHaveText(words);
    await expect(dialog(page)).toHaveCount(0);
    expect(state.writes).toEqual([]);
    // The shop is the other's from here on.
    await expect.poll(() => state.tokens).toEqual(["test-token", "token-b"]);
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(main(page).getByRole("alert")).toHaveCount(0);
    await pay(page);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    expect(state.tokens.at(-1)).toBe("token-b");
  });

  test("nor is anything put on her", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose", { state: { owned: ["rose"] } });
    await expect(page.getByRole("button", { name: "ارتدِه", exact: true })).toBeVisible();
    await signedInElsewhere(context, baseURL);
    await page.getByRole("button", { name: "ارتدِه", exact: true }).click();
    await expect(main(page).getByRole("alert")).toHaveText(words);
    expect(state.writes).toEqual([]);
  });

  test("a profile kept from before the other signed in isn't shown with the other's shop", async ({ page, context, baseURL }) => {
    const people = {
      a: { ...OWNER, id: "aaaaaaaa-0000-4000-8000-000000000001", userName: "salma-a" },
      b: { ...OWNER, id: "bbbbbbbb-0000-4000-8000-000000000002", userName: "hana-b" },
    };
    const tokenOf = (one) => tokenIssued(60, { sub: people[one].id });
    await open({ page, context, baseURL }, null, { token: tokenOf("a") });
    await page.route("**/api/User/my-profile", (route) => {
      const { sub } = JSON.parse(Buffer.from(route.request().headers().authorization.split(".")[1], "base64url"));
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(Object.values(people).find((one) => one.id === sub)) });
    });
    await page.goto("/profile/salma-a");
    await expect(main(page).getByRole("link", { name: "اختر إطارًا لصورتك" })).toBeVisible();
    await signedInElsewhere(context, baseURL, tokenOf("b"));
    await main(page).getByRole("link", { name: "اختر إطارًا لصورتك" }).click();
    await expect(main(page).getByRole("link", { name: /^رصيدك/ })).toHaveAttribute("href", "/profile/hana-b?tab=points");
  });

  test("a session that ends under the question: it stays and says so, and signed in again the shop is hers at once", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose");
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    state.ended.push("test-token");
    await pay(page);
    await expect(dialog(page).getByRole("alert")).toContainText("انتهت جلستك. سجّل الدخول من جديد ثم أعد المحاولة.");
    await expect(dialog(page).getByRole("heading")).toHaveText("شراء «الورد والشوك»");
    await expect(dialog(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" })).toBeDisabled();
    await dialog(page).getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page).toHaveURL("/login");
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")).path)).toBe("/frames?frame=rose");
    await expect(page.getByLabel("كلمة المرور").first()).toBeVisible();
    // Well within the half minute a shop is kept.
    await signedInElsewhere(context, baseURL, "test-token-2");
    await page.goBack();
    await expect(stage(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" })).toBeVisible();
    await expect(page.getByRole("link", { name: "سجّل الدخول لشرائه" })).toHaveCount(0);
  });

  test("no answer, and then a session that has ended: the same, and the guest's shop isn't what she comes back to", async ({ page, context, baseURL }) => {
    const done = (state) => state.ended.push("test-token");
    await open({ page, context, baseURL }, "/frames?frame=rose", { state: { refuse: { "POST /api/frames/rose/buy": { once: true, lost: true, done } } } });
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await pay(page);
    await expect(dialog(page).getByRole("alert")).toContainText("انتهت جلستك.");
    await dialog(page).getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page.getByLabel("كلمة المرور").first()).toBeVisible();
    await signedInElsewhere(context, baseURL, "test-token-2");
    await page.goBack();
    await expect(stage(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" })).toBeVisible();
    await expect(page.getByRole("link", { name: "سجّل الدخول لشرائه" })).toHaveCount(0);
  });
});

test.describe("A purchase on its way", () => {
  /** Closes the question though it is busy, as the browser does at a second Escape or Android's back gesture. */
  const leave = async (page) => {
    for (let index = 0; index < 3; index += 1) await page.keyboard.press("Escape");
    await page.evaluate(() => document.querySelector("dialog[open]")?.close());
    await expect(dialog(page)).toHaveCount(0);
  };

  test("closed meanwhile, it goes on, and what came of it is said", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose", { state: { delay: { "POST /api/frames/rose/buy": 1500 } } });
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await pay(page);
    await leave(page);
    await expect(page.locator("[data-sonner-toast]")).toContainText("صار لك إطار «الورد والشوك»");
    await expect(page.getByRole("button", { name: "ارتدِه", exact: true })).toBeVisible();
    expect(buying(state)).toHaveLength(1);
  });

  test("refused meanwhile, that is said too, and it can be bought after all", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=rose", {
      state: { delay: { "POST /api/frames/rose/buy": 1500 }, refuse: { "POST /api/frames/rose/buy": { once: true, status: 400, body: { code: "InsufficientBalance", message: "رصيدك من النقاط غير كافٍ" } } } },
    });
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await pay(page);
    await leave(page);
    // Opened again while it is on its way, it still is, and isn't sent twice.
    await stage(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await expect(dialog(page).locator("[aria-busy=true]")).toBeVisible();
    await leave(page);
    await expect(page.locator("[data-sonner-toast]")).toContainText("رصيدك من النقاط غير كافٍ");
    expect(buying(state)).toHaveLength(1);
    state.delay = {};
    await stage(page).getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await pay(page);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    expect(buying(state)).toHaveLength(2);
  });

  test("a reading of the shop that began before it doesn't undo it when it lands", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=cat", { state: { owned: ["cat"] } });
    await expect(page.getByRole("button", { name: "ارتدِه", exact: true })).toBeVisible();
    // What makes the page read the shop again, slowly.
    state.refuse = { "PUT /api/frames/me/worn": { once: true, status: 400, body: { code: "FrameNotOwned", message: "يمكنك ارتداء الإطارات التي تملكها فقط" } } };
    state.delay = { "GET /api/frames": 3000 };
    const landed = page.waitForResponse((response) => response.url().endsWith("/api/frames") && response.request().method() === "GET").catch(() => null);
    await page.getByRole("button", { name: "ارتدِه", exact: true }).click();
    await expect.poll(() => frameReads(state)).toHaveLength(2);
    await item(page, "rose").click();
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await pay(page);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    await landed;
    await page.waitForTimeout(300);
    await expect(dialog(page).getByText("صار لك")).toBeVisible();
    await expect(main(page).getByRole("link", { name: /^رصيدك: 640 نقطة/, includeHidden: true })).toBeAttached();
  });
});

test.describe("The one that moves", () => {
  test("on the large picture alone: the still one first, then the moving one in its place, and the still one again under a sheet", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/frames?frame=cat");
    const large = stage(page);
    await expect(large.locator(moving("cat"))).toHaveCSS("opacity", "1");
    await expect(large.locator(still("cat"))).toHaveCSS("opacity", "0");
    await expect(page.locator(`img[src^="${FILES}"]:not([src$="-still.webp"])`)).toHaveCount(1);
    // The grid's were asked for before it.
    expect(state.files.indexOf("cat.webp")).toBeGreaterThan(state.files.indexOf("cat-still.webp"));
    await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
    await expect(dialog(page).locator(moving("cat"))).toHaveCSS("opacity", "1");
    await expect(large.locator(moving("cat"))).toHaveCount(0);
    await expect(large.locator(still("cat"))).toHaveCSS("opacity", "1");
    await page.keyboard.press("Escape");
    await expect(large.locator(moving("cat"))).toHaveCSS("opacity", "1");
  });

  for (const [why, prepare] of [
    ["less motion", null],
    ["to save data", (page) => page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true }))],
  ]) {
    test(`never for who asked for ${why}`, async ({ page, context, baseURL }) => {
      await prepare?.(page);
      const { state } = await open({ page, context, baseURL }, "/frames?frame=cat", { reducedMotion: prepare ? undefined : "reduce" });
      await expect(stage(page).locator(still("cat"))).toBeVisible();
      await settle(page);
      await page.waitForTimeout(1500);
      expect(state.files.filter((name) => !name.endsWith("-still.webp"))).toEqual([]);
    });
  }

  test("one that can't be loaded leaves the still one", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, null);
    await page.route(`${FILES}cat.webp`, (route) => route.fulfill({ status: 404 }));
    const asked = page.waitForRequest(`${FILES}cat.webp`);
    await page.goto("/frames?frame=cat");
    await asked;
    await page.waitForTimeout(300);
    await expect(stage(page).locator(still("cat"))).toHaveCSS("opacity", "1");
  });
});

test("in a tab behind another the moving one waits until it is seen", async ({ page, context, baseURL }) => {
  await page.addInitScript(() => {
    window.isBehind = true;
    Object.defineProperty(document, "visibilityState", { get: () => (window.isBehind ? "hidden" : "visible"), configurable: true });
  });
  const { state } = await open({ page, context, baseURL }, "/frames?frame=cat");
  await expect(stage(page).locator(still("cat"))).toBeVisible();
  await page.waitForTimeout(2500);
  expect(state.files).not.toContain("cat.webp");
  await page.evaluate(() => {
    window.isBehind = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(stage(page).locator(moving("cat"))).toHaveCSS("opacity", "1");
});

test("what deleting an account loses names the frames, while there are any", async ({ page, context, baseURL }) => {
  const { state } = await open({ page, context, baseURL }, "/delete-account", { signedIn: false });
  const lost = page.getByRole("region", { name: "ما تخسره" }).getByRole("listitem");
  await expect(lost).toHaveCount(4);
  await expect(lost.last()).toHaveText("إطارات صورتك، ما اشتريته منها أيضًا، ولا تُستردّ نقاطها.");
  state.enabled = false;
  await page.reload();
  await expect(lost).toHaveCount(3);
});

test.describe("On a profile", () => {
  const theirs = { users: { [OTHER.userName]: { ...OTHER, profilePhoto: PHOTO, frame: wornFrame("cat") } } };

  for (const [name, size, picture] of [["a phone", { width: 390, height: 844 }, 96], ["a desktop", { width: 1440, height: 900 }, 128]]) {
    test(`${name}: round the picture and moving once the page is idle, moving nothing else, and a way to it in the shop`, async ({ page, context, baseURL }) => {
      await page.setViewportSize(size);
      const { state } = await open({ page, context, baseURL }, null, { profile: theirs });
      await page.addInitScript(() => {
        window.shifts = 0;
        window.largest = [];
        new PerformanceObserver((list) => list.getEntries().forEach((entry) => (window.shifts += entry.value))).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => list.getEntries().forEach((entry) => window.largest.push(entry.url))).observe({ type: "largest-contentful-paint", buffered: true });
      });
      const loaded = page.waitForEvent("load");
      await page.goto(`/profile/${OTHER.userName}`);
      await loaded;
      const head = page.locator("main header");
      const img = head.locator(moving("cat"));
      await expect(img).toHaveCSS("opacity", "1");
      await expect(img).toHaveCount(1);
      // Its still one is seen at once: not lazy, as in the lists.
      await expect(head.locator(`${still("cat")}:visible`)).toHaveAttribute("loading", "eager");
      const [frame, face] = await Promise.all([img.boundingBox(), head.locator(`img[src^="${PHOTO}"]:visible`).boundingBox()]);
      expect(face.width).toBe(picture);
      expect(frame.width).toBeCloseTo(picture * 1.2, 0);
      expect(frame.x + frame.width / 2).toBeCloseTo(face.x + face.width / 2, 0);
      expect(frame.y + frame.height / 2).toBeCloseTo(face.y + face.height / 2, 0);
      // It came after everything else the page asked for, and is no part of its largest paint.
      expect(state.files.at(-1)).toBe("cat.webp");
      expect(await page.evaluate(() => window.largest.some((url) => url.includes("cat.webp")))).toBe(false);
      await head.getByRole("link", { name: "إطار قطة المكتبة، افتحه في متجر الإطارات" }).click();
      await expect(page).toHaveURL("/frames?frame=cat");
      await expect(stage(page).getByRole("heading")).toHaveText("قطة المكتبة");
    });
  }

  test("nothing on it stands elsewhere for the frame", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, null, { profile: theirs, state: { enabled: false } });
    const boxes = async () => {
      await page.goto(`/profile/${OTHER.userName}`);
      await expect(main(page).locator("h1")).toHaveText(OTHER.displayName);
      if (state.enabled) await expect(page.locator(moving("cat"))).toHaveCSS("opacity", "1");
      await settle(page);
      return page.locator("main header :is(h1, p, button, span.isolate, ul), main [role=tablist], main nav, main article").evaluateAll((all) =>
        all.map((one) => {
          const { x, y, width, height } = one.getBoundingClientRect();
          return [one.tagName, x, y, width, height].join(" ");
        })
      );
    };
    const before = await boxes();
    expect(before.length).toBeGreaterThan(8);
    state.enabled = true;
    expect(await boxes()).toEqual(before);
  });

  test("one that can't load isn't there, and the picture is", async ({ page, context, baseURL }) => {
    const gone = { ...wornFrame("cat"), stillImage: `${FILES}no-such-still.webp`, image: `${FILES}no-such.webp` };
    const { state } = await open({ page, context, baseURL }, `/profile/${OTHER.userName}`, { profile: { users: { [OTHER.userName]: { ...OTHER, profilePhoto: PHOTO, frame: gone } } } });
    await expect.poll(() => state.files).toContain("no-such-still.webp");
    // The one of the other width isn't asked for while that isn't shown.
    await expect(page.locator(`img[src^="${FILES}"]:visible`)).toHaveCount(0);
    await expect(page.locator(`main header img[src^="${PHOTO}"]:visible`)).toBeVisible();
  });

  test("her own has the way to the shop, and so have the settings", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, `/profile/${MY_NAME}`, { state: { owned: ["cat"], worn: "cat" }, profile: { me: { ...OWNER, frame: wornFrame("cat") } } });
    const row = main(page).getByRole("link", { name: "غيّر إطارك" });
    await expect(main(page).getByText("12 إطارًا في المتجر")).toBeVisible();
    // The first three she isn't wearing.
    for (const key of ["cloud", "hearts", "rose"]) await expect(main(page).locator(still(key))).toBeVisible();
    await row.click();
    await expect(page).toHaveURL("/frames");
    expect(state.writes).toEqual([]);
    await page.goto("/settings");
    await main(page).getByRole("link", { name: "غيّر إطارك" }).click();
    await expect(page).toHaveURL("/frames");
  });

  test("another's has no way to change it", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, `/profile/${OTHER.userName}`);
    await expect(main(page).locator("h1")).toHaveText(OTHER.displayName);
    await page.waitForLoadState("networkidle");
    await expect(main(page)).not.toContainText(/إطار/);
  });
});

test("the wallet calls it what it is, with the frame's name", async ({ page, context, baseURL }) => {
  const { state } = await open({ page, context, baseURL }, null);
  const bought = {
    id: "a1b2c3d4-0000-4000-8000-000000000009", amount: -600, type: "FramePurchase", description: "شراء إطار «قطة المكتبة»", createdAt: "2026-12-28T10:00:00Z",
    novelTitle: null, novelSlug: null, giftId: null, giftNameAr: null, giftCount: null,
  };
  await page.route("**/api/wallet/transactions*", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ transactions: [bought], totalCount: 1 }) }));
  await page.goto(`/profile/${MY_NAME}?tab=points`);
  const row = main(page).getByRole("listitem").filter({ hasText: "شراء إطار" });
  await expect(row).toContainText("«قطة المكتبة»");
  await expect(row).toContainText("−600");
  expect((await row.innerText()).match(/شراء إطار/g)).toHaveLength(1);
  // What points are for: frames too, only while there are any.
  await expect(main(page)).toContainText("تُستخدم النقاط لإرسال الهدايا إلى الكتّاب وللاشتراك في الوصول المبكر ولشراء إطارات الصورة.");
  state.enabled = false;
  await page.reload();
  await expect(main(page).getByText("تُستخدم النقاط لإرسال الهدايا إلى الكتّاب وللاشتراك في الوصول المبكر.", { exact: true })).toBeVisible();
});

// ─── Round every picture ───

for (const size of [VARIANTS[0], VARIANTS[2]]) {
  test.describe(`Round every picture, ${size.width}`, () => {
    test.use(contextOptions(size));

    for (const [place, { path, api, act, within = "main", least, pictures = least, token }] of Object.entries(PLACES)) {
      if (!pictures) continue;
      test(place, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL, token?.());
        const guards = await preparePage(page, baseURL);
        await wearBadges(page, { "*": wornFrame("cat") }, "frame");
        await api(page);
        await badgesApi(page, badgesState({ enabled: false }));
        const state = await framesApi(page, framesState({ enabled: false }));
        const frames = page.locator(within).locator(still("cat")).filter({ visible: true });

        /** How large everything there is, but the frames themselves. */
        const sizes = async () => {
          await page.goto(path);
          await page.waitForLoadState("networkidle");
          await act?.(page);
          if (state.enabled) await expect.poll(() => frames.count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(pictures);
          else await expect(page.locator(within).locator("span.isolate.rounded-full").filter({ visible: true }).nth(pictures - 1)).toBeAttached();
          // An ornament that waits for its place to be seen.
          expect(await frames.evaluateAll((images) => images.every((image) => image.alt === "" && image.loading === "lazy"))).toBe(true);
          await settle(page);
          return page.locator(within).first().evaluate((root) =>
            [...root.querySelectorAll("li, article, a, bdi, span.isolate")]
              // The ways to the shop are only there with it.
              .filter((one) => !one.matches("a[href='/frames']") && !one.closest("section.state-layer:has(a[href='/frames'])"))
              .map((one) => [one.tagName, one.offsetWidth ?? 0, one.offsetHeight ?? 0].join(" "))
          );
        };
        const before = await sizes();
        state.enabled = true;
        expect(await sizes()).toEqual(before);

        // Whole, 1.2 times as wide as the picture, on its centre, and cut by nothing round it.
        const wrong = await frames.evaluateAll((images) =>
          images
            .map((image) => {
              const box = image.getBoundingClientRect();
              const face = image.parentElement.getBoundingClientRect();
              if (Math.abs(box.width - face.width * 1.2) > 0.6 || Math.abs(box.height - box.width) > 0.1) return `size ${box.width} round ${face.width}`;
              if (Math.abs(box.left + box.width / 2 - face.left - face.width / 2) > 0.6) return "beside the middle";
              if (Math.abs(box.top + box.height / 2 - face.top - face.height / 2) > 0.6) return "above or under the middle";
              if (box.left < 0 || box.right > document.documentElement.clientWidth) return `off the screen at ${box.left}`;
              let isScrolled = false;
              for (let one = image.parentElement; one && one !== document.body; one = one.parentElement) {
                const style = getComputedStyle(one);
                if (style.overflowX === "visible" && style.overflowY === "visible" && style.contain !== "paint") continue;
                const cut = one.getBoundingClientRect();
                const scrolls = one.scrollHeight > one.clientHeight + 1 && style.overflowY !== "hidden";
                if (box.left < cut.left - 0.5 || box.right > cut.right + 0.5) return `cut at its side by ${one.tagName}.${one.className}`;
                // What scrolls out of a list may be cut round it; in the list, what is above its top can't be scrolled to.
                if (isScrolled) continue;
                isScrolled = scrolls;
                if (box.top - cut.top + one.scrollTop < -0.5 || (!scrolls && box.bottom > cut.bottom + 0.5)) return `cut by ${one.tagName}.${one.className}`;
              }
              return null;
            })
            .filter(Boolean)
        );
        expect(wrong).toEqual([]);
        await expectNoHorizontalScroll(page);
        expect(state.files.every((name) => name.endsWith("-still.webp")) || path.startsWith("/profile/")).toBe(true);
        expect(guards.errors).toEqual([]);
      });
    }
  });
}

// ─── The admins' page ───

const file = (name) => ({ name, mimeType: "image/webp", buffer: readFileSync(new URL(`../public/app-files/frames/1/${name}`, import.meta.url)) });
const fill = (scope, label, text) => scope.getByLabel(label, { exact: true }).fill(text);
const card = (page, name) => page.getByRole("article", { name, exact: true });
const save = (page) => page.getByRole("button", { name: "حفظ", exact: true });

test.describe("The admins' page", () => {
  test("a guest and whoever the server refuses get the page of an address that isn't there", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/nothing-here", { signedIn: false });
    await expect(main(page).locator("h1")).toBeVisible();
    const seen = async () => ({ title: await page.title(), text: await main(page).innerText() });
    const unknown = await seen();
    await page.goto("/admin/frames");
    await expect.poll(seen).toEqual(unknown);
    expect(frameReads(state)).toEqual([]);
    await signIn(context, baseURL, tokenIssued(60));
    for (const access of ["guest", "member"]) {
      state.access = access;
      await page.goto("/admin/frames");
      await expect.poll(seen).toEqual(unknown);
    }
  });

  test("an admin is told that the server doesn't know frames yet, and works on them while they are off", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/frames", {
      token: adminToken(), state: { enabled: false, refuse: { "GET /api/admin/frames": { status: 404, body: {} } } },
    });
    await expect(main(page)).toContainText("الإطارات غير متاحة على الخادم بعد");
    state.refuse = {};
    await main(page).getByRole("button", { name: "تحديث" }).click();
    await expect(page.getByRole("article")).toHaveCount(12);
    await expect(main(page)).toContainText("الإطارات غير ظاهرة للأعضاء الآن");
    // Seen here though the members have none yet.
    await expect(card(page, "قطة المكتبة").locator(still("cat"))).toBeVisible();
    await expect(page.getByRole("navigation", { name: "صفحات الإدارة" }).getByRole("link")).toHaveText(["البلاغات", "الشارات", "الإطارات"]);
  });

  test("the list: price, shelf, whether it is on, how many have it and paid; one moves at a time", async ({ page, context, baseURL }) => {
    const rows = frameRows().map((row) => (row.key === "moon" ? { ...row, isOn: false } : row));
    await open({ page, context, baseURL }, "/admin/frames", { state: { rows } });
    const cat = card(page, "قطة المكتبة");
    await expect(cat).toContainText("ناعمة · 600 نقطة");
    await expect(cat).toContainText("عند: 12 عضوًا · اشتراه 5 أعضاء");
    await expect(cat).toContainText("في المتجر");
    await expect(card(page, "التنين")).toContainText("حبر وورق · ليس للبيع");
    await expect(card(page, "التنين")).toContainText("عند: عضو واحد · لم يشترِه أحد");
    await expect(card(page, "حُلي القمر")).toContainText("خارج المتجر");
    await cat.getByRole("button", { name: "حركة «قطة المكتبة»" }).click();
    await expect(cat.locator(moving("cat"))).toHaveCSS("opacity", "1");
    await card(page, "التنين").getByRole("button", { name: "حركة «التنين»" }).click();
    await expect(card(page, "التنين").locator(moving("dragon"))).toHaveCSS("opacity", "1");
    await expect(cat.locator(moving("cat"))).toHaveCount(0);
  });

  test("a new one: what is missing at its field, the pictures checked and seen on dark and light, saved off", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/frames");
    await page.getByRole("link", { name: "إطار جديد" }).click();
    await expect(main(page).locator("h1")).toHaveText("إطار جديد");
    await expect(page.getByLabel("الترتيب")).toHaveValue("130");
    await save(page).click();
    await expect(page.getByLabel("الاسم", { exact: true })).toBeFocused();
    for (const words of ["اسم الإطار مطلوب", "اسم الرف مطلوب", "رقم صحيح من 1 إلى 100,000", "الصورة الساكنة مطلوبة"]) await expect(page.getByText(words)).toBeVisible();
    expect(state.writes).toEqual([]);

    await fill(page, "الاسم", "مرفوض");
    await fill(page, "المفتاح", "cat");
    await fill(page, "السطر", "يلمع في الظلام.");
    await page.getByRole("radio", { name: "كنوز" }).click();
    await expect(page.getByLabel("الرف", { exact: true })).toHaveValue("كنوز");
    await fill(page, "السعر بالنقاط", "٧٥٠");
    const files = page.locator('input[type="file"]');
    await files.nth(1).setInputFiles(file("cat.webp"));
    await expect(page.getByText("يجب ألا يتجاوز حجم الصورة الساكنة 100 كيلوبايت.")).toBeVisible();
    await files.nth(0).setInputFiles(file("cat-still.webp"));
    await expect(page.getByText("هذه صورة ساكنة. مكانها «الصورة الساكنة».")).toBeVisible();
    await files.nth(0).setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("x") });
    await expect(page.getByText("يجب أن تكون صورة الإطار بصيغة WebP.")).toBeVisible();
    await files.nth(0).setInputFiles(file("moon.webp"));
    await files.nth(1).setInputFiles(file("moon-still.webp"));
    for (const theme of ["dark", "light"]) await expect(page.locator(`figure[data-theme="${theme}"] img[src*="still-"]`)).toHaveCount(2);
    await expect(page.locator('figure[data-theme="light"] img[src*="moves-"]')).toHaveCSS("opacity", "1");

    // The server's words at the field they are about.
    await save(page).click();
    await expect(page.getByText("هذا الاسم لا يصلح")).toBeVisible();
    await fill(page, "الاسم", "هلال صغير");
    await save(page).click();
    await expect(page.getByText("يوجد إطار بهذا المفتاح")).toBeVisible();
    await expect(page.getByLabel("المفتاح", { exact: true })).toBeFocused();
    await fill(page, "المفتاح", "small-moon");
    await save(page).click();
    await expect(page).toHaveURL("/admin/frames");
    await expect(card(page, "هلال صغير")).toContainText("خارج المتجر");
    expect(state.writes.at(-1)).toMatchObject({
      name: "POST /api/admin/frames",
      body: { key: "small-moon", name: "هلال صغير", line: "يلمع في الظلام.", shelf: "كنوز", price: 750, order: 130, isOn: false },
    });
  });

  test("changing one: not for sale, off, and the rest goes back as it was", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/frames");
    await card(page, "قطة المكتبة").getByRole("link", { name: "تعديل «قطة المكتبة»" }).click();
    await page.getByRole("switch", { name: "يُباع بالنقاط" }).click();
    await expect(page.getByLabel("السعر بالنقاط")).toHaveCount(0);
    await page.getByRole("switch", { name: "في المتجر" }).click();
    await save(page).click();
    await expect(page).toHaveURL("/admin/frames");
    expect(state.writes).toEqual([{ name: "PUT /api/admin/frames/cat", body: { ...frameRows()[0], price: null, isOn: false } }]);
  });

  test("what somebody else saved meanwhile is said, and only a second press goes over it", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/frames?edit=cat");
    await fill(page, "الاسم", "قطة أخرى");
    state.rows = state.rows.map((row) => (row.key === "cat" ? { ...row, price: 800 } : row));
    await save(page).click();
    await expect(main(page).getByRole("alert")).toContainText("تغيّر هذا الإطار من مكان آخر بعد أن فتحت النموذج (السعر)");
    expect(state.writes).toEqual([]);
    await save(page).click();
    await expect(page).toHaveURL("/admin/frames");
    expect(state.writes.at(-1).body).toMatchObject({ name: "قطة أخرى", price: 600 });
  });

  test("a session that ended keeps what was typed, with the way to sign in and back", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/frames?edit=cat", { token: adminToken() });
    await fill(page, "الاسم", "قطة أخرى");
    state.access = "guest";
    await save(page).click();
    const alert = main(page).getByRole("alert");
    await expect(alert).toContainText("انتهت جلستك. لم يُحفظ شيء بعد");
    await alert.getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page).toHaveURL("/login");
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")).path)).toBe("/admin/frames?edit=cat");
    state.access = "admin";
    await page.goto("/admin/frames?edit=cat");
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveValue("قطة أخرى");
    await page.getByRole("button", { name: "تجاهلها" }).click();
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveValue("قطة المكتبة");
  });

  test("giving one: the question names the members; who got it, who had it, and whom nobody knows", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/frames", { state: { given: ["dragon hana.test"] } });
    await page.getByRole("button", { name: "منح «التنين»" }).click();
    const sheet = dialog(page).filter({ hasText: "اسم المستخدم" });
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(sheet.getByText("اكتب اسم مستخدم واحدًا على الأقل")).toBeVisible();
    await sheet.getByLabel("اسم المستخدم").fill("@salma_test hana.test nobody-has-this");
    await sheet.getByLabel("ملاحظة للسجل (اختيارية)").fill("الفائزة بمسابقة الشتاء");
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(question(page)).toContainText("منح «\u2068التنين\u2069» إلى 3 أعضاء؟");
    await expect(question(page)).toContainText("لا يمكن سحبه من هذه الصفحة");
    await question(page).getByRole("button", { name: "منح" }).click();
    await expect.poll(() => state.writes.at(-1)).toEqual({
      name: "POST /api/admin/frames/dragon/give", body: { userNames: ["salma_test", "hana.test", "nobody-has-this"], note: "الفائزة بمسابقة الشتاء" },
    });
    const toasts = page.locator("[data-sonner-toast]");
    await expect(toasts.filter({ hasText: "مُنح الإطار إلى" })).toContainText("@salma_test");
    await expect(toasts.filter({ hasText: "من قبل" })).toContainText("@hana.test");
    await expect(sheet.getByText(/لا يوجد عضو بهذا الاسم: .*@nobody-has-this/)).toBeVisible();
    await expect(sheet.getByLabel("اسم المستخدم")).toHaveValue("nobody-has-this");
    await page.keyboard.press("Escape");
    await expect(card(page, "التنين")).toContainText("عند: عضوان");
  });

  test("a badge's level says which frame it gives, of those there are", async ({ page, context, baseURL }) => {
    const rules = rulesOf().map((rule) => ({ ...rule, levels: rule.levels.map((level) => ({ ...level, giftFrame: rule.key === "to-the-end" && level.level === 3 ? "dragon" : null })) }));
    const { badges } = await open({ page, context, baseURL }, "/admin/badges?edit=to-the-end", { badges: { rules } });
    const gives = (number) => page.getByRole("group", { name: `المستوى ${number}` }).getByLabel("الإطار الذي يُمنح مع المستوى");
    await expect(gives(3)).toHaveValue("dragon");
    await expect(gives(1)).toHaveValue("");
    await gives(1).selectOption({ label: "قطة المكتبة" });
    await gives(3).selectOption({ label: "بلا إطار" });
    await save(page).click();
    await expect(page).toHaveURL("/admin/badges");
    expect(badges.writes.at(-1).body.levels.map((level) => level.giftFrame)).toEqual(["cat", null, null]);
  });

  test("frames that can't be read are said to be, at levels that give none too, and what is stored stays", async ({ page, context, baseURL }) => {
    const rules = rulesOf().map((rule) => ({ ...rule, levels: rule.levels.map((level) => ({ ...level, giftFrame: rule.key === "to-the-end" && level.level === 3 ? "dragon" : null })) }));
    const { badges } = await open({ page, context, baseURL }, "/admin/badges?edit=to-the-end", {
      badges: { rules }, state: { refuse: { "GET /api/admin/frames": { status: 503, body: {} } } },
    });
    await expect(page.getByText(/^تعذّر تحميل الإطارات/)).toHaveCount(3, { timeout: 15_000 });
    await expect(page.getByLabel("الإطار الذي يُمنح مع المستوى").last()).toHaveValue("dragon");
    await fill(page, "الاسم", "إلى النهاية");
    await save(page).click();
    await expect(page).toHaveURL("/admin/badges");
    expect(badges.writes.at(-1).body.levels.map((level) => level.giftFrame)).toEqual([null, null, "dragon"]);
  });

  test("to a server without frames the badges' form says nothing of them", async ({ page, context, baseURL }) => {
    const { badges } = await open({ page, context, baseURL }, "/admin/badges?edit=pen", { state: { refuse: { "GET /api/admin/frames": { status: 404, body: {} } } } });
    await fill(page, "الاسم", "القلم الذهبي");
    await expect(page.getByLabel("الإطار الذي يُمنح مع المستوى")).toHaveCount(0);
    await save(page).click();
    await expect(page).toHaveURL("/admin/badges");
    expect(badges.writes.at(-1).body.levels.every((level) => !("giftFrame" in level))).toBe(true);
  });
});

// ─── How it looks, and what every page must be ───

for (const variant of VARIANTS) {
  test.describe(`Pages, ${variant.name}`, () => {
    test.use(contextOptions(variant));

    const check = async (page, name, { root = "main", fullPage = true } = {}) => {
      await settle(page);
      await expectDocument(page, variant.theme);
      await expectNoHorizontalScroll(page);
      await expectOneH1(page);
      expect(await badLinks(page)).toEqual([]);
      if (variant.width < 600) expect(await smallTargets(page, { root })).toEqual([]);
      await screenshot(page, `frames/${name}-${variant.name}`, { fullPage });
    };
    const large = (page) => expect(stage(page).locator(`img[src^="${FILES}"]:not([src$="-still.webp"])`)).toHaveCSS("opacity", "1");
    const me = { ...OWNER, profilePhoto: PHOTO, frame: wornFrame("rose") };

    test("the shop and its sheets", async ({ page, context, baseURL }) => {
      const has = { ...badgesState().has, "to-the-end": { earned: ["2026-12-01T10:00:00Z", "2026-12-20T10:00:00Z"], value: 7 } };
      const { state, guards } = await open({ page, context, baseURL }, "/frames?frame=cat", {
        state: { badges: true, owned: ["cloud"], worn: "cloud" }, badges: { enabled: true, has }, profile: { me },
      });
      await large(page);
      await check(page, "shop");
      await item(page, "dragon").click();
      await large(page);
      await expect(stage(page).getByRole("progressbar")).toBeVisible();
      await check(page, "won");
      await item(page, "rose").click();
      await page.getByRole("button", { name: "اشترِه مقابل 600 نقطة" }).click();
      await animationsDone(dialog(page));
      await check(page, "buy", { root: "dialog[open]", fullPage: false });
      await pay(page);
      await expect(dialog(page).getByText("صار لك")).toBeVisible();
      await check(page, "done", { root: "dialog[open]", fullPage: false });
      state.balance = 480;
      await page.goto("/frames?frame=moon");
      await large(page);
      await check(page, "short", { fullPage: false });
      expectClean(guards);
    });

    test("profiles and a guest's shop", async ({ page, context, baseURL }) => {
      const { guards } = await open({ page, context, baseURL }, `/profile/${MY_NAME}`, { state: { owned: ["rose"], worn: "rose" }, profile: { me } });
      await expect(main(page).getByText("12 إطارًا في المتجر")).toBeVisible();
      await check(page, "profile", { fullPage: false });
      await context.clearCookies();
      await page.goto("/frames?frame=moon");
      await expect(stage(page).getByRole("link", { name: "سجّل الدخول لشرائه" })).toBeVisible();
      await check(page, "guest", { fullPage: false });
      expectClean(guards);
    });

    test("the admins' page", async ({ page, context, baseURL }) => {
      const { guards } = await open({ page, context, baseURL }, "/admin/frames", { profile: { me } });
      await expect(page.getByRole("article")).toHaveCount(12);
      await check(page, "admin-list");
      await page.goto("/admin/frames?edit=moon");
      await expect(page.locator("figure")).toHaveCount(2);
      await check(page, "admin-edit");
      expectClean(guards);
    });
  });
}
