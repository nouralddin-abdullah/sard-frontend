/* global Buffer */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { setSession } from "./visual/fixtures/api.js";
import { MY_NAME, badgesApi, badgesState, wearBadges, worn } from "./visual/fixtures/badges.js";
import { contestApi, contestState } from "./visual/fixtures/contests.js";
import { discoverApi, discoverState } from "./visual/fixtures/discover.js";
import { NOTIFICATIONS, OTHER_LIST_ID, memberApi, memberState } from "./visual/fixtures/member.js";
import { NOVEL, novelApi, novelPath, novelState } from "./visual/fixtures/novel-page.js";
import { OLD_NAME, OTHER, OWNER, POSTS, profileApi, profileState } from "./visual/fixtures/profile.js";
import { BOOK, LONG, readerApi, readerPath, readerState } from "./visual/fixtures/reader.js";
import { accountApi, accountState, tokenIssued } from "./visual/fixtures/account.js";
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

// Badges (docs/design/web-design-system.md §11.17): nothing of them while GET /api/app/config doesn't say there are any;
// a member's page of them, what stands beside her name, another member's; the badge beside every name; and the admins'
// page. The API is a stand-in with the server's rules and words (tests/visual/fixtures/badges.js). The titles and robots
// tags: tests/badges.build.spec.js.

const signIn = (context, baseURL, value = "test-token") => {
  setSession({});
  return context.addCookies([{ name: "sard-auth-token", value, url: baseURL }]);
};

/** Opens a page over the profile's fixtures, signed in unless told otherwise; returns { state, guards, profile }. */
const open = async ({ page, context, baseURL }, path, { state = {}, profile = {}, signedIn = true, names } = {}) => {
  if (signedIn) await signIn(context, baseURL);
  const guards = await preparePage(page, baseURL);
  if (names) await wearBadges(page, names);
  const profiles = await profileApi(page, profileState(profile));
  const badges = await badgesApi(page, badgesState(state));
  await page.goto(path);
  return { state: badges, guards, profile: profiles };
};

const main = (page) => page.locator("main");
const cell = (page, key) => page.locator(`[data-badge="${key}"]`);
// The one that is open: another may still be closing.
const dialog = (page) => page.locator("dialog[open]");
const question = (page) => page.getByRole("alertdialog");
const badgeReads = (state) => state.reads.filter((path) => path !== "/api/app/config");
const plain = (text) => text.replaceAll("\u00A0", " ");

test.describe("Off", () => {
  for (const [why, state] of [
    ["the server says there are none", { enabled: false }],
    ["an older server says nothing of them", { enabled: null }],
    ["the config can't be read", { configStatus: 503 }],
  ]) {
    test(`${why}: the profiles are as before, and nothing is asked for`, async ({ page, context, baseURL }) => {
      const { state: seen } = await open({ page, context, baseURL }, `/profile/${OTHER.userName}`, { state });
      await expect(main(page).locator("h1")).toHaveText(OTHER.displayName);
      await page.waitForLoadState("networkidle");
      await expect(main(page)).not.toContainText("الشارات");
      await page.goto(`/profile/${OWNER.userName}`);
      await expect(main(page).locator("h1")).toHaveText(OWNER.displayName);
      await page.waitForLoadState("networkidle");
      await expect(main(page)).not.toContainText("الشارات");
      expect(badgeReads(seen)).toEqual([]);
    });
  }

  test("their addresses are addresses that aren't there", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/nothing-here", { state: { enabled: false } });
    const seen = async () => ({ title: await page.title(), text: await main(page).innerText() });
    await expect(main(page).locator("h1")).toBeVisible();
    const unknown = await seen();
    for (const path of ["/badges", `/profile/${OTHER.userName}/badges`]) {
      await page.goto(path);
      await expect.poll(seen).toEqual(unknown);
    }
    expect(badgeReads(state)).toEqual([]);
  });

  test("the page says so and tries again when the config can't be read", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/badges", { state: { configStatus: 503 } });
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 15_000 });
    expect(badgeReads(state)).toEqual([]);
    state.configStatus = 200;
    await page.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(cell(page, "reader")).toBeVisible();
  });
});

test.describe("Her page", () => {
  test("what is beside her name, every badge with its level or what is missing, and a mark on what is new", async ({ page, context, baseURL }) => {
    const { state, guards } = await open({ page, context, baseURL }, "/badges");
    await expect(main(page).locator("h1")).toHaveText("الشارات");
    await expect(main(page).getByText("بجانب اسمك الآن")).toBeVisible();
    await expect(main(page).getByAltText("شارة القارئ، المستوى 2")).toBeVisible();

    const said = async (key) => plain(await cell(page, key).innerText()).split("\n").map((line) => line.trim()).filter(Boolean);
    expect(await said("reader")).toEqual(["القارئ", "المستوى 2 من 4", "جديدة"]);
    expect((await said("voice")).at(-1)).toBe("3 من 5 تعليقات");
    expect((await said("pen")).at(-1)).toBe("انشر أول فصل");
    await expect(cell(page, "pen").locator("img")).toHaveClass(/unearned/);
    await expect(cell(page, "pen")).toHaveAccessibleName(/القلم ?، لم تُكتسب بعد/);
    await expect(cell(page, "reader").locator("img")).not.toHaveClass(/unearned/);
    await expect(page.getByText("جديدة", { exact: true })).toHaveCount(1);
    // The server is told once, of just what was shown; the mark stays while she looks.
    await expect.poll(() => state.writes).toEqual([{ name: "POST /api/badges/me/seen", body: { badges: [{ key: "reader", level: 2 }] } }]);
    await expect(page.getByText("جديدة", { exact: true })).toBeVisible();
    expect(badgeReads(state)).toEqual(expect.arrayContaining(["/api/badges/me", "/api/badges/me/new"]));
    await page.waitForLoadState("networkidle");
    expectClean(guards);

    await page.reload();
    await expect(cell(page, "reader")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("جديدة", { exact: true })).toHaveCount(0);
  });

  test("the chips show a part at a time", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, "/badges");
    await expect(page.locator("[data-badge]")).toHaveCount(11);
    await page.getByRole("radio", { name: "الكتابة" }).click();
    await expect(page.locator("[data-badge]")).toHaveCount(3);
    await expect(page.getByRole("list", { name: "الكتابة" })).toBeVisible();
    await page.getByRole("radio", { name: "الكل" }).click();
    await expect(page.locator("[data-badge]")).toHaveCount(11);
  });

  test("one badge: what was done and when, its levels, the way to the next, and putting it beside her name", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/badges");
    await cell(page, "daily").click();
    const sheet = page.getByRole("dialog", { name: "الرفيق اليومي" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("100 يوم متتالٍ من القراءة", { exact: true })).toBeVisible();
    await expect(sheet.getByText("9 سبتمبر 2026")).toBeVisible();
    await expect(sheet.getByRole("listitem")).toHaveCount(4);
    // She has the last level: there is no next.
    await expect(sheet.getByRole("progressbar")).toHaveCount(0);

    await sheet.getByRole("button", { name: "اعرضها بجانب اسمي" }).click();
    await expect(sheet.getByRole("status")).toHaveText("تظهر بجانب اسمك");
    await expect(sheet.getByRole("status")).toBeFocused();
    expect(state.worn).toBe("daily");
    await page.keyboard.press("Escape");
    await expect(cell(page, "daily")).toBeFocused();
    await expect(main(page).getByAltText("شارة الرفيق اليومي، المستوى 4")).toBeVisible();

    await cell(page, "reader").click();
    const reader = page.getByRole("dialog", { name: "القارئ" });
    await expect(reader.getByRole("progressbar")).toHaveAttribute("aria-valuetext", /^137 من/);
    await expect(reader.getByRole("listitem").nth(2)).toContainText("اقرأ 200 فصل، لم تُكتسب بعد");
  });

  test("a badge of one level has no level, no chain; one she hasn't has no button", async ({ page, context, baseURL }) => {
    const rules = badgesState().rules.map((rule) => (rule.key === "first-ones" ? { ...rule, isOn: true } : rule));
    await open({ page, context, baseURL }, "/badges", { state: { rules } });
    await expect(cell(page, "first-ones")).not.toContainText("المستوى");
    await cell(page, "first-ones").click();
    const sheet = page.getByRole("dialog", { name: "من الأوائل" });
    await expect(sheet.getByText("من أوائل المنضمّين إلى سرد")).toBeVisible();
    await expect(sheet).not.toContainText("المستوى");
    await expect(sheet.getByRole("listitem")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await cell(page, "voice").click();
    const voice = page.getByRole("dialog", { name: "صوت المجلس" });
    await expect(voice.getByText("اكتب 5 تعليقات", { exact: true })).toBeVisible();
    await expect(voice.getByRole("button", { name: "اعرضها بجانب اسمي" })).toHaveCount(0);
  });

  test("choosing: a preview, the arrows, none at all, and a refusal that keeps the choice", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/badges");
    await page.getByRole("button", { name: "تغيير" }).click();
    const sheet = page.getByRole("dialog", { name: "الشارة التي بجانب اسمك" });
    await expect(sheet.getByRole("radio")).toHaveCount(3);
    await expect(sheet.getByRole("radio", { name: /القارئ/ })).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(sheet.getByRole("radio", { name: /الرفيق اليومي/ })).toBeChecked();
    await expect(sheet.getByAltText("شارة الرفيق اليومي، المستوى 4")).toBeVisible();

    state.refuse["PUT /api/badges/me/worn"] = { once: true, status: 503, body: {} };
    await sheet.getByRole("button", { name: "حفظ" }).click();
    await expect(sheet.getByRole("alert")).toHaveText("تعذّر تغيير الشارة التي بجانب اسمك.");
    await expect(sheet.getByRole("radio", { name: /الرفيق اليومي/ })).toBeChecked();
    await sheet.getByRole("radio", { name: "بدون شارة" }).click();
    await sheet.getByRole("button", { name: "حفظ" }).click();
    await expect(sheet).toBeHidden();
    expect(state.writes.at(-1)).toEqual({ name: "PUT /api/badges/me/worn", body: { key: null } });
    await expect(main(page).getByText("لا شارة بجانب اسمك")).toBeVisible();
    await expect(page.getByRole("button", { name: "اختيار" })).toBeFocused();
  });

  test("whether others see them on her profile, and back when it can't be saved", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/badges");
    const toggle = page.getByRole("switch", { name: "إظهار شاراتي في ملفي" });
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect.poll(() => state.onProfile).toBe(false);
    state.refuse["PUT /api/badges/me/profile"] = { status: 500 };
    await toggle.click();
    await expect(page.locator("[data-sonner-toast]")).toContainText("حدث خطأ غير متوقع");
    await expect(toggle).not.toBeChecked();
  });

  test("a guest is asked to sign in, and comes back; nothing of hers is asked for", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/badges", { signedIn: false });
    await expect(main(page).getByText("سجّل الدخول لترى شاراتك")).toBeVisible();
    expect(badgeReads(state)).toEqual([]);
    await main(page).getByRole("link", { name: "تسجيل الدخول" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")).path)).toBe("/badges");
  });

  test("what can't be read is said, with a way to try again", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/badges", { state: { refuse: { "GET /api/badges/me": { status: 503, body: {} } } } });
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 15_000 });
    state.refuse = {};
    await page.getByRole("button", { name: "إعادة المحاولة" }).click();
    await expect(cell(page, "reader")).toBeVisible();
  });
});

test.describe("On a profile, and another member's page", () => {
  test("another's strip: the first five and how many; it opens their page, and one badge its sheet", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, `/profile/${OTHER.userName}`, { signedIn: false });
    const strip = page.getByRole("link", { name: "الشارات، 6 شارات" });
    await expect(strip).toHaveText("الشاراتالكل (6)");
    await expect(main(page).locator("section").filter({ has: strip }).locator("img")).toHaveCount(5);
    await strip.click();
    await expect(page).toHaveURL(`/profile/${OTHER.userName}/badges`);
    await expect(main(page).locator("h1")).toContainText(OTHER.displayName);
    await expect(page.locator("[data-badge]")).toHaveCount(6);
    await cell(page, "pen").click();
    await expect(dialog(page).getByText("أول فصل منشور")).toBeVisible();
    await expect(dialog(page).getByText("2 ديسمبر 2026")).toBeVisible();
    await expect(dialog(page).getByRole("button", { name: "اعرضها بجانب اسمي" })).toHaveCount(0);
    expect(badgeReads(state).every((path) => path === `/api/User/${OTHER.userName}/badges`)).toBe(true);
  });

  test("another who has none, or keeps them to herself, has no strip; their page says there are none", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, `/profile/${OTHER.userName}`, { state: { members: { ali_salem: { worn: null, has: {} } } } });
    await expect(main(page).locator("h1")).toHaveText(OTHER.displayName);
    await page.waitForLoadState("networkidle");
    await expect(main(page)).not.toContainText("الشارات");
    await page.goto(`/profile/${OTHER.userName}/badges`);
    await expect(main(page).getByText("لا شارات معروضة في هذا الملف.")).toBeVisible();
  });

  test("her own strip invites while she has none, and says when they are hidden", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, `/profile/${MY_NAME}`, { state: { has: {}, worn: null } });
    await expect(main(page).getByText("تُكتسب بالقراءة والكتابة والمشاركة.")).toBeVisible();
    state.has = badgesState().has;
    state.onProfile = false;
    await page.reload();
    await expect(main(page).getByText("مخفية عن الآخرين", { exact: true })).toBeVisible();
    await main(page).getByRole("link", { name: /^الشارات، / }).click();
    await expect(page).toHaveURL("/badges");
  });

  test("her own address leads to her page, an old name to the current one, and nobody's name says so", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, `/profile/${MY_NAME}/badges`, { state: { members: { ...badgesState().members, [OLD_NAME]: badgesState().members.ali_salem } } });
    await expect(page).toHaveURL("/badges");
    await page.goto(`/profile/${OLD_NAME}/badges`);
    await expect(page).toHaveURL(`/profile/${OTHER.userName}/badges`);
    await page.goto("/profile/nobody-here/badges");
    await expect(main(page).locator("h1")).toHaveText("المستخدم غير موجود");
  });

  test("choosing another badge changes it beside her name on her profile too", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, "/badges", { profile: { me: { ...OWNER, badge: worn("reader", 2) } } });
    await cell(page, "daily").click();
    await dialog(page).getByRole("button", { name: "اعرضها بجانب اسمي" }).click();
    await expect(dialog(page).getByRole("status")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "قائمة الحساب" }).click();
    await page.getByRole("menuitem", { name: /@layla-noor/ }).click();
    await expect(main(page).locator("h1").getByAltText("شارة الرفيق اليومي، المستوى 4")).toBeVisible();
  });
});

// ─── Beside every name ───

const LONG_NAME = "عبدالرحمن بن عبدالله السالم الطويل الاسم جدًا جدًا";
const LATIN_NAME = "Alexander Constantine Wellington-Smythe";

/** Gives the first names an answer has long ones, an Arabic and a Latin one by turns. */
const lengthenNames = (page) =>
  page.addInitScript(
    (names) => {
      let next = 0;
      const given = new Map();
      const walk = (value) => {
        if (Array.isArray(value)) value.forEach(walk);
        else if (value && typeof value === "object") {
          for (const [key, shown] of [["userName", "displayName"], ["senderUserName", "senderDisplayName"], ["ownerUserName", "ownerDisplayName"]]) {
            if (!value[key] || !value[shown]) continue;
            if (!given.has(value[key])) given.set(value[key], names[next++ % names.length]);
            value[shown] = given.get(value[key]);
          }
          Object.values(value).forEach(walk);
        }
        return value;
      };
      const { fetch } = window;
      window.fetch = async (...args) => {
        const response = await fetch(...args);
        const read = response.json.bind(response);
        response.json = async () => walk(await read());
        return response;
      };
    },
    [LONG_NAME, LATIN_NAME]
  );

const PLACES = {
  "a novel's author, its supporters and its gifts": { path: novelPath(NOVEL), api: (page) => novelApi(page, novelState()), least: 7 },
  reviews: {
    path: novelPath(NOVEL),
    api: (page) => novelApi(page, novelState()),
    act: (page) => page.getByRole("tab", { name: /المراجعات/ }).click(),
    within: '[role="tabpanel"]',
    least: 2,
  },
  "a chapter's comments": {
    path: readerPath(BOOK, LONG),
    api: (page) => readerApi(page, readerState()),
    act: (page) => page.getByRole("button", { name: /تعليق/ }).last().click(),
    within: "dialog[open]",
    least: 3,
  },
  "a post and its comments": { path: `/profile/${MY_NAME}?post=${POSTS[0].id}`, api: (page) => profileApi(page, profileState()), within: "dialog[open]", least: 4 },
  "her posts": { path: `/profile/${MY_NAME}`, api: (page) => profileApi(page, profileState()), within: "main article", least: 10 },
  followers: {
    path: `/profile/${MY_NAME}`,
    api: (page) => profileApi(page, profileState()),
    act: (page) => page.getByRole("button", { name: /المتابِعون/ }).click(),
    within: "dialog[open]",
    least: 20,
  },
  "the search for members": { path: "/search?q=نور", api: (page) => discoverApi(page, discoverState()), act: (page) => page.getByText("أشخاص").first().click(), least: 2 },
  "a novel's supporters": { path: `/novel/${encodeURIComponent(NOVEL.slug)}/supporters`, api: (page) => discoverApi(page, discoverState()), least: 24 },
  "the leaderboard": { path: "/leaderboard", api: (page) => discoverApi(page, discoverState()), least: 10 },
  "blocked members": { path: "/settings", api: (page) => accountApi(page, accountState()), token: () => tokenIssued(60), least: 20 },
  notifications: { path: "/notifications", api: (page) => memberApi(page, memberState()), sentence: true, least: 15 },
  "a reading list's owner": {
    path: `/reading-list/${OTHER_LIST_ID}`,
    api: (page) => {
      const state = memberState();
      Object.assign(state.lists[OTHER_LIST_ID], { badge: worn("reader", 2), ownerDisplayName: LONG_NAME });
      return memberApi(page, state);
    },
    least: 1,
  },
  "a competition's entries": { path: "/contests/im-special", api: (page) => contestApi(page, contestState({ competition: "endedWinners" })), least: 5 },
};

for (const size of [VARIANTS[0], VARIANTS[2]]) {
  test.describe(`Beside every name, ${size.width}`, () => {
    test.use(contextOptions(size));

    for (const [place, { path, api, act, within = "main", least, token, sentence = false }] of Object.entries(PLACES)) {
      test(place, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL, token?.());
        const guards = await preparePage(page, baseURL);
        await lengthenNames(page);
        await wearBadges(page, { "*": worn("reader", 2) });
        await api(page);
        await badgesApi(page, badgesState());
        await page.goto(path);
        if (act) {
          await page.waitForLoadState("networkidle");
          await act(page);
        }
        const badges = page.locator(within).getByAltText("شارة القارئ، المستوى 2").filter({ visible: true });
        await expect.poll(() => badges.count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(least);
        await settle(page);
        // Whole, 20 by 20, on the screen, after the name and never over it.
        const wrong = await badges.evaluateAll(
          (images, inSentence) =>
            images
              .map((image) => {
                const box = image.getBoundingClientRect();
                const names = [...(image.parentElement?.querySelectorAll("bdi") ?? [])].filter((name) => name.compareDocumentPosition(image) & 4);
                const last = [...(names.at(-1)?.getClientRects() ?? [])].at(-1);
                const row = image.closest("a, span.flex")?.getBoundingClientRect();
                if (Math.round(box.width) !== 20 || Math.round(box.height) !== 20) return `size ${box.width}×${box.height}`;
                if (box.left < 0 || box.right > window.innerWidth) return `off the screen at ${box.left}`;
                if (!last) return "no name before it";
                if (!inSentence && box.right > last.left + 0.5) return `over the name: ${box.right} > ${last.left}`;
                if (row && (box.left < row.left - 0.5 || box.right > row.right + 0.5)) return "cut by its row";
                return null;
              })
              .filter(Boolean),
          sentence
        );
        expect(wrong).toEqual([]);
        await expectNoHorizontalScroll(page);
        expect(guards.errors).toEqual([]);
      });
    }
  });
}

test("the profile's name has it at 28, after the last word of a name that wraps", async ({ page, context, baseURL }) => {
  const user = { ...OTHER, displayName: LONG_NAME, badge: worn("pen", 4) };
  await open({ page, context, baseURL }, `/profile/${OTHER.userName}`, { profile: { users: { [OTHER.userName]: user } } });
  const badge = main(page).locator("h1").getByAltText("شارة القلم، المستوى 4");
  await expect(badge).toBeVisible();
  const { width, height } = await badge.boundingBox();
  expect([Math.round(width), Math.round(height)]).toEqual([28, 28]);
});

test("a badge whose picture can't load is left out, and one that earned tells her in the notifications", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL);
  await preparePage(page, baseURL);
  const earned = {
    ...NOTIFICATIONS[1], id: "f0000000-0000-4000-8000-000000000001", type: "BadgeEarned", actorDisplayName: "سرد", badge: null, isRead: false,
    actorProfilePhoto: worn("reader", 2).image, message: "حصلت على شارة «القارئ»، المستوى 2", actionUrl: "/badges", createdAt: new Date().toISOString(),
  };
  const broken = { ...NOTIFICATIONS[1], badge: { ...worn("reader"), image: worn("reader").image.replace("reader-1", "no-such") } };
  await memberApi(page, memberState({ notifications: [earned, broken] }));
  await badgesApi(page, badgesState());
  await page.goto("/notifications");
  const row = page.getByRole("link", { name: /حصلت على شارة/ });
  await expect(row).toHaveAttribute("href", "/badges");
  await expect(main(page).locator(`img[src="${worn("reader", 2).image}"]`)).toBeVisible();
  await expect(page.getByRole("link", { name: /علّق على فصلك/ })).toBeVisible();
  await expect(main(page).getByAltText(/^شارة/)).toHaveCount(0);
});

// ─── The admins' page ───

const PICTURE = readFileSync(new URL("../public/app-files/badges/1/pen-4.webp", import.meta.url));
const picture = (name = "large.webp") => ({ name, mimeType: "image/webp", buffer: PICTURE });

test.describe("The admins' page: who may see it", () => {
  test("a guest and whoever the server refuses get the page of an address that isn't there", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/nothing-here", { signedIn: false });
    await expect(main(page).locator("h1")).toBeVisible();
    const seen = async () => ({ title: await page.title(), text: await main(page).innerText() });
    const unknown = await seen();
    await page.goto("/admin/badges");
    await expect.poll(seen).toEqual(unknown);
    expect(badgeReads(state)).toEqual([]);

    await signIn(context, baseURL);
    for (const access of ["guest", "member"]) {
      state.access = access;
      await page.goto("/admin/badges");
      await expect.poll(seen).toEqual(unknown);
    }
  });

  test("it is reached from the reports' page's place, and works while badges are off", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, "/admin/badges", { state: { enabled: false, readingIsKept: false } });
    await expect(main(page).getByText("الشارات غير ظاهرة للأعضاء الآن")).toBeVisible();
    await expect(main(page).getByText("القراءة لا تُسجَّل الآن")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(12);
    await expect(page.getByRole("navigation", { name: "صفحات الإدارة" }).getByRole("link", { name: "البلاغات" })).toHaveAttribute("href", "/admin/reports");
  });
});

test.describe("The admins' page: badges", () => {
  const card = (page, name) => page.getByRole("article", { name, exact: true });
  const fill = (scope, label, text) => scope.getByLabel(label, { exact: true }).fill(text);

  test("the list: what each is, whether it is on, how many have each level", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, "/admin/badges");
    const reader = card(page, "القارئ");
    await expect(reader).toContainText("القراءة · الفصول المقروءة");
    await expect(reader).toContainText("تعمل");
    await expect(reader.getByRole("listitem").nth(0)).toHaveText(/المستوى 1.*10.*فصول.*28 عضوًا/);
    await expect(reader.getByRole("listitem").nth(3)).toContainText("لا أحد بعد");
    await expect(card(page, "رحّالة العوالم").getByRole("listitem").nth(1)).toContainText("كل الأنواع");
    await expect(card(page, "من الأوائل")).toContainText("مطفأة");
  });

  test("switching off and on asks first, and a refusal is said in the question", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/badges");
    await card(page, "القلم").getByRole("button", { name: "إيقاف «القلم»" }).click();
    await expect(question(page)).toContainText("ما حصل عليه الأعضاء محفوظ");
    await question(page).getByRole("button", { name: "إيقاف" }).click();
    await expect(card(page, "القلم")).toContainText("مطفأة");
    const { name, body } = state.writes.at(-1);
    expect([name, body.isOn, body.levels.length, body.name]).toEqual(["PUT /api/admin/badges/pen", false, 4, "القلم"]);

    await card(page, "من الأوائل").getByRole("button", { name: "تشغيل «من الأوائل»" }).click();
    await question(page).getByRole("button", { name: "تشغيل" }).click();
    await expect(question(page).getByRole("alert")).toContainText("حدّد وقت الانتهاء");
  });

  test("a new one: what is missing is said at its field, pictures are checked and seen, and it is saved off", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/badges");
    await page.getByRole("link", { name: "شارة جديدة" }).click();
    await expect(main(page).locator("h1")).toHaveText("شارة جديدة");
    await expect(page.getByLabel("الترتيب")).toHaveValue("130");
    const save = page.getByRole("button", { name: "حفظ", exact: true });
    await save.click();
    await expect(page.getByLabel("الاسم", { exact: true })).toBeFocused();
    await expect(page.getByText("اسم الشارة مطلوب")).toBeVisible();
    await expect(page.getByText("الصورة الكبيرة مطلوبة")).toBeVisible();
    expect(state.writes).toEqual([]);

    await fill(page, "الاسم", "الفائز");
    await fill(page, "المفتاح", "reader");
    await fill(page, "الوصف", "الفائزون بمسابقات سرد.");
    await fill(page, "ما أُنجز", "فوز بمسابقة");
    await fill(page, "كيف يُكتسب", "الفوز بمسابقة من مسابقات سرد");
    await expect(page.getByText("اسم الشارة مطلوب")).toHaveCount(0);

    const files = page.locator('input[type="file"]');
    await files.nth(0).setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") });
    await expect(page.getByText("يجب أن تكون صورة الشارة بصيغة WebP أو PNG.")).toBeVisible();
    await files.nth(0).setInputFiles(picture());
    await files.nth(1).setInputFiles(picture("small.webp"));
    await expect(page.getByText("المعاينة على الداكن")).toBeVisible();
    await expect(page.locator('figure[data-theme="light"] img[src*="upload"]')).toHaveCount(3);

    // The server's word at the field it is about, then the badge as it was typed.
    await save.click();
    await expect(page.getByText("توجد شارة بهذا المفتاح")).toBeVisible();
    await expect(page.getByLabel("المفتاح", { exact: true })).toBeFocused();
    await fill(page, "المفتاح", "winter-winner");
    await save.click();
    await expect(page).toHaveURL("/admin/badges");
    await expect(card(page, "الفائز")).toContainText("مطفأة");
    const sent = state.writes.filter((write) => write.name === "POST /api/admin/badges").at(-1).body;
    expect(sent).toMatchObject({ key: "winter-winner", counter: null, group: "community", isOn: false, order: 130, startsAt: null, levels: [{ needed: 0, did: "فوز بمسابقة" }] });
    expect(sent.levels[0].image).not.toBe(sent.levels[0].smallImage);
  });

  test("changing one: a lower number asks first, a level somebody has can't go, and the rest goes back as it was", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/badges?edit=reader");
    const before = structuredClone(state.rules.find((rule) => rule.key === "reader"));
    const first = page.getByRole("group", { name: "المستوى 1" });
    await fill(first, "العدد المطلوب", "60");
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(page.getByText("يجب أن يكون أكبر من 60، وهو عدد المستوى السابق")).toBeVisible();
    await fill(first, "العدد المطلوب", "٥");
    await expect(first.getByText(/^كان 10\./)).toBeVisible();
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(question(page)).toContainText("ما يُمنح هكذا لا يُسحب");
    await question(page).getByRole("button", { name: "حفظ" }).click();
    await expect(page).toHaveURL("/admin/badges");
    expect(state.rules.find((rule) => rule.key === "reader")).toEqual({
      ...before,
      levels: before.levels.map((level, index) => ({ ...level, needed: index === 0 ? 5 : level.needed })),
    });

    await page.goto("/admin/badges?edit=pen");
    // Nobody has the fourth level; the third goes only after it, and the second is held.
    await page.getByRole("button", { name: "حذف المستوى 4" }).click();
    await page.getByRole("button", { name: "حذف المستوى 3" }).click();
    await expect(page.getByRole("button", { name: "حذف المستوى 2" })).toBeDisabled();
    await expect(page.getByText("حصل عليه أعضاء، فلا يمكن حذفه.")).toBeVisible();
  });

  test("what was typed is there again after leaving, until it is thrown away", async ({ page, context, baseURL }) => {
    await open({ page, context, baseURL }, "/admin/badges?edit=pen");
    await fill(page, "الاسم", "القلم الذهبي");
    await page.getByRole("link", { name: "البلاغات" }).click();
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveCount(0);
    await page.goBack();
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveValue("القلم الذهبي");
    await page.getByRole("button", { name: "تجاهلها" }).click();
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveValue("القلم");
    await page.reload();
    await expect(page.getByLabel("الاسم", { exact: true })).toHaveValue("القلم");
    await expect(page.getByText("هذه تعديلات لم تُحفظ")).toHaveCount(0);
  });
});

test.describe("The admins' page: members", () => {
  test("who has one, by pages and by level", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/badges");
    await page.getByRole("link", { name: "أعضاء «القارئ»" }).click();
    await expect(main(page).locator("h1")).toHaveText("أعضاء «القارئ»");
    const rows = page.getByRole("region", { name: "أعضاء «القارئ»" }).getByRole("listitem");
    await expect(rows).toHaveCount(20);
    await page.getByRole("link", { name: "التالي" }).click();
    await expect(page).toHaveURL("/admin/badges?members=reader&page=2");
    await expect(rows).toHaveCount(8);
    await page.getByRole("link", { name: "بلغ المستوى 3" }).click();
    await expect(rows).toHaveCount(4);
    expect(state.reads.at(-1)).toBe("/api/admin/badges/reader/members?pageNumber=1&pageSize=20&level=3");
    await page.getByRole("link", { name: "سُحبت منهم" }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("ملاحظة: قراءة آلية");
  });

  test("giving it: the question names the badge and the member, and a name nobody has is said", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/badges?members=pen");
    await page.getByRole("button", { name: "منح الشارة" }).click();
    const sheet = dialog(page).filter({ hasText: "اسم المستخدم" });
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(sheet.getByText("اكتب اسم مستخدم واحدًا على الأقل")).toBeVisible();
    await sheet.getByLabel("اسم المستخدم").fill("@hana.test nobody-has-this");
    await sheet.getByRole("radio", { name: "المستوى 2" }).click();
    await sheet.getByLabel("ملاحظة للسجل (اختيارية)").fill("الفائزة بمسابقة الشتاء");
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(question(page)).toContainText("القلم");
    await expect(question(page)).toContainText("@hana.test");
    await expect(question(page)).toContainText("لا يمكن سحبه");
    await question(page).getByRole("button", { name: "منح" }).click();
    expect(state.writes.at(-1)).toEqual({
      name: "POST /api/admin/badges/pen/give",
      body: { userNames: ["hana.test", "nobody-has-this"], level: 2, note: "الفائزة بمسابقة الشتاء" },
    });
    await expect(page.locator("[data-sonner-toast]")).toContainText("@hana.test");
    await expect(sheet.getByText(/لا يوجد عضو بهذا الاسم: .*@nobody-has-this/)).toBeVisible();
    await expect(sheet.getByLabel("اسم المستخدم")).toHaveValue("nobody-has-this");
    // One name: the question says whose it is.
    await sheet.getByLabel("اسم المستخدم").fill("ali_salem");
    await sheet.getByRole("button", { name: "متابعة" }).click();
    await expect(question(page)).toContainText(/علي السالم.? \(.?@ali_salem/);
    await question(page).getByRole("button", { name: "إلغاء" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region").getByRole("listitem").first()).toContainText("هنا التجريبية");
  });

  test("taking it back from one, all of it or from a level up, and giving it again", async ({ page, context, baseURL }) => {
    const { state } = await open({ page, context, baseURL }, "/admin/badges?members=pen");
    await page.getByRole("button", { name: "سحب الشارة من سلمى التجريبية" }).click();
    await expect(question(page)).toContainText(/سحب «.?القلم.?» من .?سلمى التجريبية.?؟/);
    await question(page).getByRole("radio", { name: "من المستوى 2 فما فوق" }).click();
    await expect(question(page)).toContainText("ويبقى ما قبله");
    await question(page).getByRole("radio", { name: "الشارة كلها" }).click();
    state.refuse["POST /api/admin/badges/pen/take"] = { once: true, status: 503, body: {} };
    await question(page).getByRole("button", { name: "سحب" }).click();
    await expect(question(page).getByRole("alert")).toContainText("ربما نُفّذ");
    await question(page).getByRole("button", { name: "سحب" }).click();
    await expect(question(page)).toBeHidden();
    expect(state.writes.at(-1).body).toEqual({ userNames: ["salma_test"], level: 1 });
    await expect(page.getByRole("button", { name: "سحب الشارة من سلمى التجريبية" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "أعضاء «القلم»" })).toBeFocused();

    await page.getByRole("link", { name: "سُحبت منهم" }).click();
    await page.getByRole("button", { name: "إعادة الشارة إلى سلمى التجريبية" }).click();
    await expect(dialog(page).getByLabel("اسم المستخدم")).toHaveValue("salma_test");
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
      await screenshot(page, `badges/${name}-${variant.name}`, { fullPage });
    };

    test("the members' pages and sheets", async ({ page, context, baseURL }) => {
      const names = { [OTHER.userName]: worn("pen", 1), "*": worn("reader", 2) };
      const { guards } = await open({ page, context, baseURL }, "/badges", { names });
      await expect(cell(page, "reader")).toBeVisible();
      await check(page, "page");
      for (const [key, name] of [["reader", "one"], ["voice", "not-earned"]]) {
        await cell(page, key).click();
        await animationsDone(dialog(page));
        await check(page, name, { root: "dialog[open]", fullPage: false });
        await page.keyboard.press("Escape");
      }
      await page.getByRole("button", { name: "تغيير" }).click();
      await animationsDone(dialog(page));
      await check(page, "choose", { root: "dialog[open]", fullPage: false });
      await page.goto(`/profile/${OTHER.userName}/badges`);
      await expect(cell(page, "pen")).toBeVisible();
      await check(page, "member");
      await page.goto(`/profile/${OTHER.userName}`);
      await expect(main(page).getByRole("link", { name: /^الشارات، / })).toBeVisible();
      await check(page, "profile");
      expectClean(guards);
    });

    test("the admins' page", async ({ page, context, baseURL }) => {
      const { guards } = await open({ page, context, baseURL }, "/admin/badges");
      await expect(page.getByRole("article")).toHaveCount(12);
      await check(page, "admin-list");
      await page.goto("/admin/badges?edit=worlds");
      await expect(page.getByLabel("الاسم", { exact: true })).toBeVisible();
      await check(page, "admin-edit");
      await page.goto("/admin/badges?members=pen");
      await expect(page.getByRole("button", { name: /^سحب الشارة من/ })).toHaveCount(2);
      await check(page, "admin-members");
      await page.getByRole("button", { name: /^سحب الشارة من/ }).first().click();
      await animationsDone(question(page));
      await check(page, "admin-take", { root: "dialog[open]", fullPage: false });
      expectClean(guards);
    });
  });
}
