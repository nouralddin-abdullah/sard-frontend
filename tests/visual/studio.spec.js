import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import {
  EMPTY_ID,
  HIDDEN_ID,
  MESSAGES,
  MISSING_ID,
  NEW_ID,
  NOT_MINE_ID,
  OFF_ID,
  WORK_ID,
  solidPng,
  studioApi,
  studioState,
} from "./fixtures/studio.js";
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

// Phase 5A, the writer studio (docs/design/page-inventory.md §5.0 and "Phase 5A"): the dashboard (/dashboard/works),
// a new novel (/novel/create) and the work page (/dashboard/works/:id/edit: details, chapters, early access). C4
// screenshots of each state in four variants (plus 768 and 1024), C5 a clean console (the refusals' own 4xx lines
// aside), C7 one h1 per state, C8 real links, C10 keyboard (tabs, sheets and dialogs trap focus and give it back, the
// chapters' keyboard reorder), C11 reduced motion, C12 touch targets; and the phase's own checks against mocks
// (fixtures/studio.js answers every write and records it): creating, editing, reordering and deleting a chapter, early
// access on and off, the API's refusals in its Arabic words, one request per press (a double click on a held-back
// request sends one), and unsaved changes asking before leaving (a link, Back).

const TOKEN = "sard-auth-token";
const EDIT = (id, tab) => `/dashboard/works/${id}/edit${tab ? `#${tab}` : ""}`;
const COVER = solidPng(600, 900);

const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** The harness's guard under the studio fixtures; returns { guard, state }. */
const prepare = async (page, baseURL, overrides = {}, options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await studioApi(page, studioState(overrides));
  // Open the work page on a chosen tab (the page remembers the tab in this browser tab's storage).
  if (options.tab) {
    await page.addInitScript((tab) => {
      try {
        sessionStorage.setItem("work-editor-active-tab", tab);
      } catch {
        // No storage: the page opens on its chapters.
      }
    }, options.tab);
  }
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

const writesOf = (state, prefix) => state.writes.filter((write) => write.startsWith(prefix));

/** The tab of the work page. */
const tab = (page, name) => page.getByRole("tab", { name: new RegExp(`^${name}`) });

/** A chapter's row in the work page's list. */
const row = (page, id) => page.getByTestId(`chapter-card-${id}-container`);

/** The ids of the chapters in the list, in order. */
const listedIds = (page) =>
  page
    .locator('[data-testid^="chapter-card-"][data-testid$="-container"]')
    .evaluateAll((rows) => rows.map((element) => element.getAttribute("data-testid").replace(/^chapter-card-|-container$/g, "")));

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12: every page and state, in the four variants.

const STATES = [
  { name: "dashboard", path: "/dashboard/works", h1: "لوحة التحكم الخاصة بأعمالك" },
  { name: "dashboard-empty", path: "/dashboard/works", h1: "لوحة التحكم الخاصة بأعمالك", state: { works: [] } },
  {
    name: "dashboard-error",
    path: "/dashboard/works",
    h1: "لوحة التحكم الخاصة بأعمالك",
    state: { fail: new Set(["works"]) },
    statuses: [503],
    ready: (page) => page.getByRole("button", { name: "إعادة المحاولة" }),
  },
  { name: "create", path: "/novel/create", h1: "أنشئ قصتك القادمة" },
  {
    name: "create-errors",
    path: "/novel/create",
    h1: "أنشئ قصتك القادمة",
    act: async (page) => {
      await page.getByRole("button", { name: "إنشاء الرواية" }).click();
      await expect(page.getByText("اكتب عنوان الرواية")).toBeVisible();
    },
  },
  { name: "edit-chapters", path: EDIT(WORK_ID), h1: "ظل الأمير", tab: "chapters" },
  { name: "edit-details", path: EDIT(WORK_ID), h1: "ظل الأمير", tab: "details" },
  { name: "edit-early-access-on", path: EDIT(WORK_ID), h1: "ظل الأمير", tab: "early-access" },
  { name: "edit-early-access-off", path: EDIT(OFF_ID), h1: "مدينة الضباب", tab: "early-access" },
  { name: "edit-hidden", path: EDIT(HIDDEN_ID), h1: "أسرار القلعة", tab: "early-access" },
  { name: "edit-no-chapters", path: EDIT(EMPTY_ID), h1: "بداية جديدة", tab: "chapters" },
  { name: "edit-missing", path: EDIT(MISSING_ID), h1: "لم نعثر على هذا العمل", statuses: [404] },
  // The novel's own actions (the header's «⋮»): the menu, hiding, publishing a hidden one, deleting.
  {
    name: "edit-actions-menu",
    path: EDIT(WORK_ID),
    h1: "ظل الأمير",
    tab: "chapters",
    act: async (page) => {
      await page.getByTestId("work-actions-trigger").click();
      await expect(page.getByRole("menuitem", { name: "حذف الرواية" })).toBeVisible();
    },
  },
  {
    name: "edit-hide-confirm",
    path: EDIT(WORK_ID),
    h1: "ظل الأمير",
    tab: "chapters",
    act: async (page) => {
      await page.getByTestId("work-actions-trigger").click();
      await page.getByRole("menuitem", { name: "إخفاء الرواية" }).click();
      await expect(page.getByRole("alertdialog", { name: "إخفاء الرواية عن القرّاء؟" })).toBeVisible();
    },
  },
  {
    name: "edit-publish-confirm",
    path: EDIT(HIDDEN_ID),
    h1: "أسرار القلعة",
    tab: "chapters",
    act: async (page) => {
      await page.getByRole("button", { name: "نشر الرواية" }).click();
      await expect(page.getByRole("alertdialog", { name: "نشر الرواية للقرّاء؟" })).toBeVisible();
    },
  },
  {
    name: "edit-delete-confirm",
    path: EDIT(WORK_ID),
    h1: "ظل الأمير",
    tab: "chapters",
    act: async (page) => {
      await page.getByTestId("work-actions-trigger").click();
      await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
      const dialog = page.getByRole("alertdialog", { name: "حذف الرواية نهائيًا؟" });
      await expect(dialog).toBeVisible();
      await dialog.getByLabel("عنوان الرواية").fill("ظل الأمير");
      await expect(dialog.getByRole("button", { name: "حذف الرواية نهائيًا" })).toBeEnabled();
    },
  },
];

for (const variant of VARIANTS) {
  const phone = variant.width < 600;
  test.describe(`studio at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    for (const item of STATES) {
      test(`${item.name}: one h1, real links, no overflow, touch targets, clean console`, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL, item.state, { tab: item.tab });
        await open(page, item.path, item.ready?.(page));
        if (item.act) await item.act(page);
        await settle(page);
        await expectDocument(page, variant.theme);
        expect(await expectOneH1(page)).toBe(item.h1);
        await expectNoHorizontalScroll(page);
        expect(await badLinks(page), "links without a real href").toEqual([]);
        if (phone) expect(await smallTargets(page, { root: "main" }), "touch targets under 44×44").toEqual([]);
        await screenshot(page, `studio-${item.name}-${variant.name}`);
        expectClean(guard, item.statuses);
      });
    }
  });
}

// Where the layouts change (C4): 768 and 1024.
for (const width of [768, 1024]) {
  test.describe(`studio at ${width}`, () => {
    test.use(contextOptions({ width, height: 1000, theme: "dark" }));
    for (const item of STATES.filter((state) => ["dashboard", "create", "edit-chapters", "edit-details", "edit-early-access-on"].includes(state.name))) {
      test(`${item.name}`, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard } = await prepare(page, baseURL, item.state, { tab: item.tab });
        await open(page, item.path);
        await settle(page);
        await expectNoHorizontalScroll(page);
        await screenshot(page, `studio-${item.name}-${width}`);
        expectClean(guard, item.statuses);
      });
    }
  });
}

// Loading: the skeletons in the shape of what comes, inside an aria-busy region, the h1 there already.
test.describe("loading", () => {
  for (const variant of [VARIANTS[0], VARIANTS[3]]) {
    test(`the dashboard and the work page while they load (${variant.name})`, async ({ browser, baseURL }) => {
      const context = await browser.newContext(contextOptions(variant));
      const page = await context.newPage();
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL, { slow: 4000 });
      await page.goto("/dashboard/works");
      await expect(page.locator('main [aria-busy="true"]').first()).toBeVisible();
      expect(await expectOneH1(page)).toBe("لوحة التحكم الخاصة بأعمالك");
      await screenshot(page, `studio-dashboard-loading-${variant.name}`, { fullPage: false });
      await page.goto(EDIT(WORK_ID));
      await expect(page.locator('main [aria-busy="true"]').first()).toBeVisible();
      await expect(page.locator("main h1")).toHaveCount(1);
      await screenshot(page, `studio-edit-loading-${variant.name}`, { fullPage: false });
      expectClean(guard);
      await context.close();
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// The phase's own checks against mocks.

const toast = (page, text) => page.locator("[data-sonner-toast]").filter({ hasText: text });
const focusName = (page) => async () => (await focused(page))?.name;

/** Picks a cover: the hidden file input, then «اعتماد الغلاف» in the crop sheet. */
const pickCover = async (page) => {
  await page.locator('main input[type="file"]').setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: COVER });
  const sheet = page.getByRole("dialog", { name: "ضبط الغلاف" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("button", { name: "اعتماد الغلاف" })).toBeEnabled({ timeout: 10000 });
  return sheet;
};

test.describe("the studio against mocks (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  test("a guest is sent to sign in, and the page is remembered to come back to", async ({ page, baseURL }) => {
    setSession({});
    const { guard } = await prepare(page, baseURL);
    for (const path of ["/dashboard/works", "/novel/create", EDIT(WORK_ID)]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
      const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path") ?? "null"));
      // Each is remembered: signing in brings her back to it.
      expect(saved?.path).toBe(path);
      await page.evaluate(() => sessionStorage.clear());
    }
    expectClean(guard);
  });

  test("creating a novel: the rules first, one request for a double press, then its page at its chapters", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 700 });
    await open(page, "/novel/create");
    const submit = page.getByRole("button", { name: "إنشاء الرواية" });

    // Nothing filled: every rule says what to fix, and the cover (the first field) has the focus.
    await submit.click();
    await expect(page.getByText("أضف غلافًا للرواية")).toBeVisible();
    await expect(page.getByText("اكتب عنوان الرواية")).toBeVisible();
    await expect(page.getByText("اكتب نبذة الرواية")).toBeVisible();
    await expect(page.getByText("اختر تصنيفًا واحدًا على الأقل")).toBeVisible();
    await expect.poll(focusName(page)).toContain("اختر صورة الغلاف");
    expect(state.writes).toEqual([]);

    // The cover: the crop sheet keeps the focus inside and gives it back.
    const sheet = await pickCover(page);
    await expect.poll(async () => (await focused(page))?.inDialog).toBe(true);
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page))?.inDialog, "Tab stays in the sheet").toBe(true);
    }
    await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
    await expect(sheet).toBeHidden();
    await expect.poll(focusName(page)).toBe("تغيير الغلاف");
    await expect(page.getByText("أضف غلافًا للرواية")).toHaveCount(0);

    await page.getByLabel("العنوان").fill("  مدينة النحاس ");
    await page.getByLabel("النبذة").fill("في مدينة من النحاس تتوقف الساعات كلها في ليلة واحدة.");
    // A short title is refused as she types, after the first submit.
    await expect(page.getByText("اكتب عنوان الرواية")).toHaveCount(0);
    for (const genre of ["فانتازيا", "غموض", "مغامرة", "تاريخي", "رعب"]) await page.getByRole("button", { name: genre }).click();
    // A fifth genre isn't picked, and it says why.
    await expect(page.getByRole("button", { name: "رعب" })).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("اخترت 4 تصنيفات، وهذا الحد الأقصى")).toBeVisible();
    await page.getByRole("button", { name: "تاريخي" }).click();

    await submit.dblclick();
    await expect(submit).toHaveAttribute("aria-busy", "true");
    await expect(page).toHaveURL(new RegExp(`/dashboard/works/${NEW_ID}/edit$`), { timeout: 15000 });
    const posts = writesOf(state, "POST /api/myworks ");
    expect(posts, "one request for a double press").toHaveLength(1);
    const fields = JSON.parse(posts[0].slice("POST /api/myworks ".length));
    expect(fields).toEqual({
      Title: "مدينة النحاس",
      Summary: "في مدينة من النحاس تتوقف الساعات كلها في ليلة واحدة.",
      "GenreIds[0]": "3",
      "GenreIds[1]": "4",
      "GenreIds[2]": "8",
      CoverImageUrl: expect.stringMatching(/^file:/),
    });
    await expect(toast(page, "أُنشئت الرواية")).toBeVisible();
    await expect(page.locator("main h1")).toHaveText("مدينة النحاس");
    await expect(tab(page, "الفصول")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("لا فصول بعد")).toBeVisible();
    await expect(page.getByRole("link", { name: "اكتب الفصل الأول" })).toHaveAttribute("href", `/dashboard/works/${NEW_ID}/chapters/new`);
    expectClean(guard);
  });

  for (const [name, refusal, check] of [
    ["a title the API refuses: under the title", "createTitle", (page) => expect(page.getByText(MESSAGES.titleLength)).toBeVisible()],
    ["a failure that belongs to no field: in the banner", "create", (page) => expect(page.getByRole("alert").filter({ hasText: MESSAGES.createFailed })).toBeVisible()],
    ["a cover the API can't use: under the cover", "createCover", (page) => expect(page.getByText("الصورة صغيرة جداً").first()).toBeVisible()],
  ]) {
    test(`creating, refused: ${name}, in its Arabic words`, async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, { refuse: new Set([refusal]) });
      await open(page, "/novel/create");
      const sheet = await pickCover(page);
      await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
      await expect(sheet).toBeHidden();
      await page.getByLabel("العنوان").fill("مدينة النحاس");
      await page.getByLabel("النبذة").fill("نبذة الرواية.");
      await page.getByRole("button", { name: "فانتازيا" }).click();
      await page.getByRole("button", { name: "إنشاء الرواية" }).click();
      await check(page);
      await expect(page).toHaveURL(/\/novel\/create$/);
      expect(writesOf(state, "POST /api/myworks")).toHaveLength(1);
      await screenshot(page, `studio-create-refused-${refusal}`, { fullPage: false });
      expectClean(guard, [400]);
    });
  }

  test("editing the details: one request for a double press, only the details; the cover alone sends only the cover", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 }, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    const save = page.getByRole("button", { name: "حفظ التعديلات" });
    await page.getByLabel("العنوان").fill("ظل الأمير الأخير");
    await page.getByRole("radio", { name: "مكتملة" }).click();
    await page.getByRole("button", { name: "رعب" }).click();
    await expect(page.getByText("لديك تعديلات لم تُحفظ بعد.")).toBeVisible();
    await save.dblclick();
    await expect(toast(page, "حُفظت التعديلات")).toBeVisible();
    const patches = writesOf(state, `PATCH /api/myworks/${WORK_ID} `);
    expect(patches, "one request for a double press").toHaveLength(1);
    // Only what she changed: the summary she didn't touch isn't sent.
    expect(JSON.parse(patches[0].split(" ").slice(2).join(" "))).toEqual({
      title: "ظل الأمير الأخير",
      genreIds: [3, 4, 5],
      status: "Completed",
    });
    expect(writesOf(state, "PATCH /api/myworks/novel-cover")).toEqual([]);
    await expect(page.locator("main h1")).toHaveText("ظل الأمير الأخير");
    await expect(page.getByText("لديك تعديلات لم تُحفظ بعد.")).toHaveCount(0);

    // A new cover alone: only the cover is sent, once.
    const sheet = await pickCover(page);
    await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText("غلاف جديد")).toBeVisible();
    await save.dblclick();
    await expect(toast(page, "حُفظت التعديلات").last()).toBeVisible();
    await expect.poll(() => writesOf(state, "PATCH /api/myworks/novel-cover").length).toBe(1);
    expect(writesOf(state, `PATCH /api/myworks/novel-cover/${WORK_ID} `)[0]).toContain('"CoverUrl":"file:');
    expect(writesOf(state, `PATCH /api/myworks/${WORK_ID} `)).toHaveLength(1);
    await expect(page.getByText("غلاف جديد")).toHaveCount(0);
    expectClean(guard);
  });

  test("editing the details, refused: the API's Arabic words under the field, or in the banner", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["update"]) }, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    await page.getByRole("button", { name: "دراما" }).click();
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page.getByText(MESSAGES.invalidGenres)).toBeVisible();
    await screenshot(page, "studio-edit-details-refused", { fullPage: false });
    state.refuse = new Set(["updateTitle"]);
    await page.getByLabel("العنوان").fill("ظل الأمير الثاني");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page.getByText(MESSAGES.titleLength)).toBeVisible();
    expect(await page.getByLabel("العنوان").evaluate((input) => input === document.activeElement)).toBe(true);
    expectClean(guard, [400]);
  });
});

test.describe("chapters and early access against mocks (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("reorder by dragging a handle: the rows follow, one request for a double press, the order saved", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((chapter) => chapter.id);
    expect(await listedIds(page)).toEqual(ids);
    const handle = row(page, ids[0]).getByRole("button", { name: /^نقل «/ });
    const target = row(page, ids[2]);
    const from = await handle.boundingBox();
    const to = await target.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2, to.y + to.height * 0.75, { steps: 12 });
    await screenshot(page, "studio-chapters-dragging-1440", { fullPage: false });
    await page.mouse.up();
    const moved = [ids[1], ids[2], ids[0], ...ids.slice(3)];
    await expect.poll(() => listedIds(page)).toEqual(moved);
    await expect(page.getByText("غيّرت ترتيب الفصول ولم تحفظه بعد.")).toBeVisible();
    await page.getByRole("button", { name: "حفظ الترتيب" }).dblclick();
    await expect(toast(page, "حُفظ ترتيب الفصول")).toBeVisible();
    const patches = writesOf(state, `PATCH /api/myworks/${WORK_ID}/chapters`);
    expect(patches, "one request for a double press").toHaveLength(1);
    expect(JSON.parse(patches[0].split(" ").slice(2).join(" "))).toEqual(moved);
    await expect(page.getByText("غيّرت ترتيب الفصول ولم تحفظه بعد.")).toHaveCount(0);
    expect(await listedIds(page)).toEqual(moved);
    expectClean(guard);
  });

  test("reorder by keyboard: the handle's arrows move it, the focus stays on it, each move is announced; «تراجع» undoes", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((chapter) => chapter.id);
    const handle = row(page, ids[1]).getByRole("button", { name: /^نقل «/ });
    await handle.focus();
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => listedIds(page)).toEqual([ids[1], ids[0], ...ids.slice(2)]);
    await expect.poll(focusName(page)).toBe("نقل «الفصل الثاني: باب في الجدار»");
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: "في المكان 1 من 15" })).toHaveCount(1);
    await page.keyboard.press("End");
    await expect.poll(() => listedIds(page)).toEqual([ids[0], ...ids.slice(2), ids[1]]);
    await expect.poll(focusName(page)).toBe("نقل «الفصل الثاني: باب في الجدار»");
    await page.getByRole("button", { name: "تراجع" }).click();
    await expect.poll(() => listedIds(page)).toEqual(ids);
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });

  test("reorder refused: the API's Arabic words, and her order kept to try again", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["reorderServer"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((chapter) => chapter.id);
    await row(page, ids[3]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("Home");
    await page.getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect(toast(page, MESSAGES.serverError)).toBeVisible();
    expect(await listedIds(page)).toEqual([ids[3], ...ids.slice(0, 3), ...ids.slice(4)]);
    await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toBeVisible();
    expectClean(guard, [500]);
  });

  test("reorder refused because the chapters changed elsewhere: they are read again, her order kept, she is told", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["reorder"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((chapter) => chapter.id);
    let reads = 0;
    page.on("request", (request) => {
      if (request.method() === "GET" && request.url().endsWith(`/api/myworks/${WORK_ID}/chapters`)) reads += 1;
    });
    await row(page, ids[3]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("Home");
    await page.getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect(toast(page, "تغيّرت فصول الرواية منذ فتحتها")).toBeVisible();
    expect(reads, "the chapters read again").toBeGreaterThan(0);
    expect(await listedIds(page)).toEqual([ids[3], ...ids.slice(0, 3), ...ids.slice(4)]);
    await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toBeVisible();
    expectClean(guard, [400]);
  });

  test("filters, search and «الأحدث» hide the handles and say how to get them back", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    await page.getByRole("radio", { name: "مسودات" }).click();
    const drafts = state.chapters[WORK_ID].filter((chapter) => chapter.status === "Draft").map((chapter) => chapter.id);
    await expect.poll(() => listedIds(page)).toEqual(drafts);
    await expect(page.getByRole("button", { name: /^نقل «/ })).toHaveCount(0);
    await expect(page.getByText("يُعاد ترتيب الفصول في عرض «التسلسل» دون بحث أو تصفية.")).toBeVisible();
    await page.getByRole("button", { name: "عرض الكل بالتسلسل" }).click();
    await expect(page.getByRole("button", { name: /^نقل «/ })).toHaveCount(15);
    await page.getByLabel("ابحث في الفصول").fill("الظل");
    await expect(page.getByText("لا فصول تطابق البحث")).toBeVisible();
    await page.getByRole("button", { name: "مسح البحث والتصفية" }).click();
    await expect.poll(() => listedIds(page).then((list) => list.length)).toBe(15);
    expectClean(guard);
  });

  test("deleting a chapter: the menu, the confirm (focus on «إلغاء», given back), one request for a double press", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const draft = state.chapters[WORK_ID][13];
    const trigger = page.getByTestId(`chapter-card-${draft.id}-menu-trigger`);
    await trigger.click();
    await expect(page.getByRole("menuitem", { name: "تعديل الفصل" })).toHaveAttribute(
      "href",
      `/dashboard/works/${WORK_ID}/chapters/${draft.id}/edit`
    );
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    const dialog = page.getByRole("alertdialog", { name: `حذف «${draft.title}» نهائيًا؟` });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("سيُحذف الفصل نهائيًا، ولا يمكن التراجع عن ذلك.");
    await expect.poll(focusName(page)).toBe("إلغاء");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect.poll(focusName(page)).toBe(`خيارات «${draft.title}»`);
    expect(state.writes).toEqual([]);
    await trigger.click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    await screenshot(page, "studio-chapter-delete-confirm-1440", { fullPage: false });
    await dialog.getByRole("button", { name: "حذف" }).dblclick();
    await expect(toast(page, "حُذف الفصل")).toBeVisible();
    expect(writesOf(state, "DELETE"), "one request for a double press").toEqual([
      `DELETE /api/novel/${WORK_ID}/chapter/${draft.id}`,
    ]);
    await expect(row(page, draft.id)).toHaveCount(0);
    await expect(tab(page, "الفصول")).toHaveAccessibleName("الفصول، 14");
    expectClean(guard);
  });

  test("deleting, refused: the API's Arabic words, and the chapter stays", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { refuse: new Set(["delete"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const chapter = state.chapters[WORK_ID][0];
    await page.getByTestId(`chapter-card-${chapter.id}-menu-trigger`).click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    const dialog = page.getByRole("alertdialog");
    // A chapter with comments says how many go with it.
    await expect(dialog).toContainText("سيُحذف الفصل ومعه تعليقان");
    await dialog.getByRole("button", { name: "حذف" }).click();
    await expect(toast(page, MESSAGES.deleteFailed)).toBeVisible();
    await expect(row(page, chapter.id)).toBeVisible();
    expectClean(guard, [400]);
  });

  test("early access off: the price's rules, where the lock starts, the confirm, one request for a double press", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 }, { tab: "early-access" });
    await open(page, EDIT(OFF_ID));
    const cost = page.getByLabel("سعر الاشتراك بالنقاط");
    await expect(cost).toHaveValue("100");
    await cost.fill("150.5");
    await expect(page.getByText("السعر عدد صحيح من النقاط، دون كسور.")).toBeVisible();
    await cost.fill("50");
    await expect(page.getByText("اختر سعرًا من 100 إلى 2,000 نقطة.")).toBeVisible();
    await cost.fill("250");
    const start = page.getByLabel("يبدأ القفل من");
    await expect(start).toHaveValue("11");
    await start.selectOption("12");
    await expect(page.getByText("يبدأ القفل من هنا")).toBeVisible();
    await page.getByRole("button", { name: "تفعيل الوصول المبكر" }).click();
    const dialog = page.getByRole("alertdialog", { name: "تفعيل الوصول المبكر؟" });
    await expect(dialog).toContainText("سيُقفل آخر فصل منشور");
    await expect(dialog).toContainText("سعر الاشتراك 250 نقطة");
    await screenshot(page, "studio-early-access-enable-confirm-1440", { fullPage: false });
    await dialog.getByRole("button", { name: "تفعيل" }).dblclick();
    await expect(toast(page, "فُعّل الوصول المبكر")).toBeVisible();
    const posts = writesOf(state, `POST /api/novel/${OFF_ID}/privilege/enable`);
    expect(posts, "one request for a double press").toHaveLength(1);
    expect(JSON.parse(posts[0].split(" ").slice(2).join(" "))).toEqual({ subscriptionCost: 250, privilegeStartSequence: 12 });
    await expect(page.getByText("الوصول المبكر مفعّل")).toBeVisible();
    expectClean(guard);
  });

  test("early access, refused: the API's Arabic words in the banner", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { refuse: new Set(["enable"]) }, { tab: "early-access" });
    await open(page, EDIT(OFF_ID));
    await page.getByRole("button", { name: "تفعيل الوصول المبكر" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "تفعيل" }).click();
    await expect(page.locator("main").getByRole("alert").filter({ hasText: MESSAGES.invalidCost })).toBeVisible();
    await screenshot(page, "studio-early-access-refused-1440", { fullPage: false });
    expectClean(guard, [400]);
  });

  test("early access on: a new price is saved at once; moving the start forward asks first", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 500 }, { tab: "early-access" });
    await open(page, EDIT(WORK_ID));
    await expect(page.getByText("200 نقطة")).toBeVisible();
    await expect(page.getByText("4 مشتركين")).toBeVisible();
    const save = page.getByRole("button", { name: "حفظ التعديلات" });
    await expect(save).toBeDisabled();
    await page.getByLabel("سعر الاشتراك بالنقاط").fill("300");
    // One request for a double press.
    await save.dblclick();
    await expect(toast(page, "حُفظت إعدادات الوصول المبكر")).toBeVisible();
    expect(writesOf(state, `PATCH /api/novel/${WORK_ID}/privilege`)).toEqual([
      `PATCH /api/novel/${WORK_ID}/privilege {"newSubscriptionCost":300}`,
    ]);
    await page.getByLabel("يبدأ القفل من").selectOption("13");
    await expect(page.getByText("يُتاح للجميع عند الحفظ")).toBeVisible();
    await save.click();
    const dialog = page.getByRole("alertdialog", { name: "حفظ التعديلات؟" });
    await expect(dialog).toContainText("يُتاح فصل واحد للجميع الآن، ولا يمكن قفله من جديد.");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => writesOf(state, `PATCH /api/novel/${WORK_ID}/privilege`).length).toBe(2);
    expect(writesOf(state, `PATCH /api/novel/${WORK_ID}/privilege`)[1]).toBe(
      `PATCH /api/novel/${WORK_ID}/privilege {"newPrivilegeStartSequence":13}`
    );
    expectClean(guard);
  });
});

test.describe("the novel's own actions against mocks (1440)", () => {
  test.use(contextOptions(VARIANTS[3]));

  const menu = (page) => page.getByTestId("work-actions-trigger");
  const header = (page) => page.locator("main header");

  test("hiding: the menu, the confirm (focus on «إلغاء», given back), one request for a double press, then «مخفية»", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    await expect(menu(page)).toHaveAccessibleName("خيارات «ظل الأمير»");
    await menu(page).click();
    await expect(page.getByRole("menuitem", { name: "نشر الرواية" })).toHaveCount(0);
    await page.getByRole("menuitem", { name: "إخفاء الرواية" }).click();
    const dialog = page.getByRole("alertdialog", { name: "إخفاء الرواية عن القرّاء؟" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("لن يستطيع أحد فتحها أو قراءة فصولها، حتى من رابط.");
    await expect(dialog).toContainText("تبقى فصولها وتعليقاتها ومراجعاتها كما هي، وتعود كلها حين تنشرها.");
    await expect.poll(focusName(page)).toBe("إلغاء");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect.poll(focusName(page)).toBe("خيارات «ظل الأمير»");
    expect(state.writes).toEqual([]);

    await menu(page).click();
    await page.getByRole("menuitem", { name: "إخفاء الرواية" }).click();
    await dialog.getByRole("button", { name: "إخفاء الرواية" }).dblclick();
    await expect(toast(page, "أُخفيت الرواية عن القرّاء")).toBeVisible();
    expect(state.writes, "one request for a double press").toEqual([`PATCH /api/myworks/${WORK_ID}/draft`]);
    await expect(dialog).toBeHidden();
    await expect(header(page).getByText("مخفية", { exact: true })).toBeVisible();
    await expect(header(page)).toContainText("الرواية مخفية عن القرّاء: لا يراها أحد غيرك حتى تنشرها.");
    // Now the menu offers to publish it.
    await menu(page).click();
    await expect(page.getByRole("menuitem", { name: "نشر الرواية" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "إخفاء الرواية" })).toHaveCount(0);
    expectClean(guard);
  });

  test("publishing a hidden novel from its notice: what readers find, one request, the notice gone, focus on «⋮»", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 400 }, { tab: "early-access" });
    await open(page, EDIT(HIDDEN_ID));
    await expect(page.getByText("روايتك مخفية: لن يرى أحد الوصول المبكر حتى تنشرها.")).toBeVisible();
    await expect(page.getByRole("link", { name: "تطبيق سرد" })).toHaveCount(1); // early access's «كلها في تطبيق سرد», not the notice
    await header(page).getByRole("button", { name: "نشر الرواية" }).click();
    const dialog = page.getByRole("alertdialog", { name: "نشر الرواية للقرّاء؟" });
    await expect(dialog).toContainText("تظهر في البحث والتصنيفات، ويستطيع أي أحد فتحها.");
    // Two of its three chapters are published.
    await expect(dialog).toContainText("يقرأ القرّاء فصولها المنشورة، وتبقى المسودات لك وحدك.");
    await dialog.getByRole("button", { name: "نشر الرواية" }).dblclick();
    await expect(toast(page, "نُشرت الرواية")).toBeVisible();
    expect(state.writes).toEqual([`PATCH /api/myworks/${HIDDEN_ID}/publish`]);
    await expect(header(page).getByText("مخفية", { exact: true })).toHaveCount(0);
    await expect(header(page).getByRole("button", { name: "نشر الرواية" })).toHaveCount(0);
    // The button that opened the dialog went with the notice: focus goes to the «⋮», not to the page's <body>.
    await expect.poll(focusName(page)).toBe("خيارات «أسرار القلعة»");
    expectClean(guard);
  });

  test("publishing from the notice, then «إلغاء»: focus goes back to the notice's button", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(HIDDEN_ID));
    const notice = header(page).getByRole("button", { name: "نشر الرواية" });
    await notice.click();
    const dialog = page.getByRole("alertdialog", { name: "نشر الرواية للقرّاء؟" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "إلغاء" }).click();
    await expect(dialog).toBeHidden();
    await expect(notice).toBeFocused();
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });

  test("publishing a hidden novel with no chapter out yet says its page will have none", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    state.details[EMPTY_ID] = { ...state.details[EMPTY_ID], isDraft: true };
    await open(page, EDIT(EMPTY_ID));
    await menu(page).click();
    await page.getByRole("menuitem", { name: "نشر الرواية" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("ليس فيها فصل منشور بعد، فستظهر صفحتها بلا فصول.");
    expectClean(guard);
  });

  test("hiding, refused: the site's words (not the API's «مسودة»), the dialog stays, the novel stays public", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { refuse: new Set(["draft"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    await menu(page).click();
    await page.getByRole("menuitem", { name: "إخفاء الرواية" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "إخفاء الرواية" }).click();
    await expect(toast(page, "تعذّر إخفاء الرواية. حاول مرة أخرى.")).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(header(page).getByText("مخفية", { exact: true })).toHaveCount(0);
    expectClean(guard, [400]);
  });

  test("deleting: held until the title is typed (focus there), one request, her studio without it, unsaved edits not asked about, Back doesn't return", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { delay: 600 }, { tab: "details" });
    await open(page, "/dashboard/works");
    await page.getByTestId(`work-card-${WORK_ID}`).getByRole("link", { name: "ظل الأمير" }).click();
    await expect(page.locator("main h1")).toHaveText("ظل الأمير");
    await page.getByLabel("العنوان").fill("عنوان لم يُحفظ");

    await menu(page).click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    const dialog = page.getByRole("alertdialog", { name: "حذف الرواية نهائيًا؟" });
    await expect(dialog).toContainText("تختفي الرواية عن الجميع، وعنك أيضًا، ولا يمكن استعادتها.");
    await expect(dialog).toContainText("تذهب معها فصولها وتعليقاتها ومراجعاتها، وتخرج من مكتبات القرّاء وقوائمهم.");
    await expect(dialog.getByRole("button", { name: "إخفاء بدلًا من ذلك" })).toBeVisible();
    const confirm = dialog.getByRole("button", { name: "حذف الرواية نهائيًا" });
    const field = dialog.getByLabel("عنوان الرواية");
    await expect(field).toBeFocused();
    // The field says what to type: the prompt and the title.
    await expect(field).toHaveAccessibleDescription("للتأكيد، اكتب عنوانها: ظل الأمير");
    await expect(confirm).toBeDisabled();
    await field.fill("ظل");
    await field.press("Enter");
    await expect(confirm).toBeDisabled();
    // Folded as titles are matched: tashkeel, alef forms and spaces don't count.
    await field.fill("  ظلّ الامير ");
    await expect(confirm).toBeEnabled();
    expect(state.writes).toEqual([]);
    await confirm.dblclick();
    await expect(toast(page, "حُذفت الرواية")).toBeVisible();
    expect(writesOf(state, "DELETE"), "one request for a double press").toEqual([`DELETE /api/myworks/${WORK_ID}/delete`]);
    expect(state.writes.filter((write) => write.startsWith("PATCH")), "her unsaved edits weren't sent").toEqual([]);
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    await expect(page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" })).toHaveCount(0);
    await expect(page.getByTestId(`work-card-${WORK_ID}`)).toHaveCount(0);
    await expect(page.getByTestId(`work-card-${OFF_ID}`)).toBeVisible();
    // Back doesn't open the deleted novel again: its page was replaced in the history.
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    // Its address opened again in the same visit finds it gone, not its old copy.
    await page.evaluate((path) => {
      window.history.pushState({}, "", path);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, EDIT(WORK_ID));
    await expect(page.locator("main h1")).toHaveText("لم نعثر على هذا العمل");
    expectClean(guard, [404]);
  });

  test("deleting, refused: the site's words, the dialog stays, nothing leaves", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { refuse: new Set(["deleteWork"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    await menu(page).click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByLabel("عنوان الرواية").fill("ظل الأمير");
    await dialog.getByLabel("عنوان الرواية").press("Enter");
    await expect(toast(page, "تعذّر حذف الرواية. حاول مرة أخرى.")).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${EDIT(WORK_ID)}$`));
    expectClean(guard, [400]);
  });

  test("deleting, a 404 that isn't the API's (a route or the host): a failure, not «deleted already», nothing leaves", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { refuse: new Set(["deleteWorkNoRoute"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    await menu(page).click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByLabel("عنوان الرواية").fill("ظل الأمير");
    await dialog.getByRole("button", { name: "حذف الرواية نهائيًا" }).click();
    await expect(toast(page, "تعذّر حذف الرواية. حاول مرة أخرى.")).toBeVisible();
    await expect(toast(page, "حُذفت هذه الرواية من قبل.")).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${EDIT(WORK_ID)}$`));
    expectClean(guard, [404]);
  });

  test("deleting, she leaves while it runs: it still goes, she stays on the page she went to, its address finds it gone", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    let answer;
    state.gate = new Promise((resolve) => {
      answer = resolve;
    });
    await open(page, "/dashboard/works");
    await page.getByTestId(`work-card-${WORK_ID}`).getByRole("link", { name: "ظل الأمير" }).click();
    await expect(page.locator("main h1")).toHaveText("ظل الأمير");
    await menu(page).click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    const dialog = page.getByRole("alertdialog", { name: "حذف الرواية نهائيًا؟" });
    await dialog.getByLabel("عنوان الرواية").fill("ظل الأمير");
    await dialog.getByRole("button", { name: "حذف الرواية نهائيًا" }).click();
    await expect.poll(() => writesOf(state, "DELETE")).toEqual([`DELETE /api/myworks/${WORK_ID}/delete`]);
    // While the server works on it, she goes Back to her studio and opens another novel.
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    await page.getByTestId(`work-card-${OFF_ID}`).getByRole("link", { name: "مدينة الضباب" }).click();
    await expect(page.locator("main h1")).toHaveText("مدينة الضباب");
    answer();
    await expect(toast(page, "حُذفت الرواية")).toBeVisible();
    // The deleted novel's page has gone already: it takes her nowhere.
    expect(new URL(page.url()).pathname).toBe(EDIT(OFF_ID));
    await expect(page.locator("main h1")).toHaveText("مدينة الضباب");
    // Its address opened again in the same visit finds it gone, not its old copy.
    await page.evaluate((path) => {
      window.history.pushState({}, "", path);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, EDIT(WORK_ID));
    await expect(page.locator("main h1")).toHaveText("لم نعثر على هذا العمل");
    expectClean(guard, [404]);
  });

  test("an address with the id in capitals: hiding says so at once, as on its own address", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID.toUpperCase()));
    await expect(page.locator("main h1")).toHaveText("ظل الأمير");
    // Reading the novel again takes long now: what the page shows at once comes from the hide itself.
    state.slow = 4000;
    await menu(page).click();
    await page.getByRole("menuitem", { name: "إخفاء الرواية" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "إخفاء الرواية" }).click();
    await expect(toast(page, "أُخفيت الرواية عن القرّاء")).toBeVisible();
    await expect(header(page).getByText("مخفية", { exact: true })).toBeVisible({ timeout: 2000 });
    expect(state.writes).toEqual([`PATCH /api/myworks/${WORK_ID}/draft`]);
    await page.waitForLoadState("networkidle");
    expectClean(guard);
  });

  test("deleted already (in the app): it says so and takes her to her studio", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { refuse: new Set(["deleteWorkGone"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    await menu(page).click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByLabel("عنوان الرواية").fill("ظل الأمير");
    await dialog.getByRole("button", { name: "حذف الرواية نهائيًا" }).click();
    await expect(toast(page, "حُذفت هذه الرواية من قبل.")).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    expectClean(guard, [404]);
  });

  test("«إخفاء بدلًا من ذلك» hides it at once and deletes nothing; a hidden novel isn't offered it", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    await menu(page).click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    const dialog = page.getByRole("alertdialog", { name: "حذف الرواية نهائيًا؟" });
    await dialog.getByRole("button", { name: "إخفاء بدلًا من ذلك" }).click();
    await expect(dialog).toBeHidden();
    await expect(toast(page, "أُخفيت الرواية عن القرّاء")).toBeVisible();
    expect(state.writes).toEqual([`PATCH /api/myworks/${WORK_ID}/draft`]);
    await expect(header(page).getByText("مخفية", { exact: true })).toBeVisible();
    // Hidden now: deleting it no longer offers to hide it.
    await menu(page).click();
    await page.getByRole("menuitem", { name: "حذف الرواية" }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "إخفاء بدلًا من ذلك" })).toHaveCount(0);
    // A new dialog starts empty.
    await expect(dialog.getByLabel("عنوان الرواية")).toHaveValue("");
    expectClean(guard);
  });
});

test.describe("unsaved changes ask before leaving (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("details: a link asks; «متابعة التعديل» stays with the edits, «تجاهل» follows the link", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, {}, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    await page.getByLabel("العنوان").fill("عنوان لم يُحفظ");
    const studio = page.locator('[data-shell="header"]').getByRole("link", { name: "استوديو الكتابة" });
    await studio.click();
    const dialog = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });
    await expect(dialog).toBeVisible();
    await screenshot(page, "studio-leave-confirm-1440", { fullPage: false });
    await dialog.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${EDIT(WORK_ID)}$`));
    await expect(page.getByLabel("العنوان")).toHaveValue("عنوان لم يُحفظ");
    // Switching tabs keeps the edits (and the question).
    await tab(page, "الفصول").click();
    await tab(page, "التفاصيل").click();
    await expect(page.getByLabel("العنوان")).toHaveValue("عنوان لم يُحفظ");
    await studio.click();
    await dialog.getByRole("button", { name: "تجاهل" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    expectClean(guard);
  });

  test("Back asks too; undoing the edits lets Back leave at once", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, {}, { tab: "details" });
    await open(page, "/dashboard/works");
    await page.getByTestId(`work-card-${WORK_ID}`).click();
    await expect(page.locator("main h1")).toHaveText("ظل الأمير");
    const title = page.getByLabel("العنوان");
    await title.fill("عنوان لم يُحفظ");
    await page.goBack();
    const dialog = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${EDIT(WORK_ID)}$`));
    await dialog.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(title).toHaveValue("عنوان لم يُحفظ");
    await page.goBack();
    await dialog.getByRole("button", { name: "تجاهل" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    await expect(page.locator("main h1")).toHaveText("لوحة التحكم الخاصة بأعمالك");

    // Edits undone: Back leaves without asking.
    await page.getByTestId(`work-card-${WORK_ID}`).click();
    await title.fill("عنوان مؤقت");
    await page.getByRole("button", { name: "تراجع عن التعديلات" }).click();
    await page.waitForTimeout(200);
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    await expect(dialog).toHaveCount(0);
    expectClean(guard);
  });

  test("an unsaved chapter order, and a new novel's form, ask too", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((chapter) => chapter.id);
    await row(page, ids[2]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("ArrowUp");
    await row(page, ids[5]).getByRole("link").click();
    const dialog = page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "متابعة التعديل" }).click();
    await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toBeVisible();

    await page.goto("/novel/create");
    await page.getByLabel("العنوان").fill("رواية لم تُنشأ");
    await page.getByRole("navigation", { name: "مسار التنقل" }).getByRole("link", { name: "استوديو الكتابة" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "تجاهل" }).click();
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    expect(state.writes).toEqual([]);
    expectClean(guard);
  });
});

test.describe("keyboard (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("the work page's tabs: arrows move (in RTL the left arrow goes to the next), Enter chooses", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, {}, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    await tab(page, "التفاصيل").focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(focusName(page)).toBe("الفصول، 15");
    await page.keyboard.press("Enter");
    await expect(tab(page, "الفصول")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { level: 2, name: "الفصول" })).toBeVisible();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(tab(page, "الوصول المبكر")).toHaveAttribute("aria-selected", "true");
    expectClean(guard);
  });

  test("the dashboard: Tab reaches «رواية جديدة», the filters (one stop, arrows), the search and every novel", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL);
    await open(page, "/dashboard/works");
    await page.getByRole("link", { name: "رواية جديدة" }).focus();
    await page.keyboard.press("Tab");
    await expect.poll(focusName(page)).toBe("الكل");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(focusName(page)).toBe("مستمرة");
    await expect(page.getByRole("radio", { name: "مستمرة" })).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.getAttribute("type"))).toBe("search");
    expectClean(guard);
  });
});

test.describe("reduced motion", () => {
  for (const variant of [VARIANTS[0], VARIANTS[2]]) {
    test(`skeletons don't shimmer; the crop sheet and the confirm appear without sliding (${variant.name})`, async ({ browser, baseURL }) => {
      const context = await browser.newContext(contextOptions(variant));
      const page = await context.newPage();
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, { slow: 1500 }, { reducedMotion: "reduce", tab: "chapters" });
      await page.goto("/dashboard/works");
      const skeleton = page.locator('main [aria-busy="true"] .skeleton').first();
      await expect(skeleton).toBeVisible();
      expect(await skeleton.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
      state.slow = 0;
      await open(page, EDIT(WORK_ID));
      await page.getByTestId(`chapter-card-${state.chapters[WORK_ID][0].id}-menu-trigger`).click();
      await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      const longest = await page.evaluate(() =>
        Math.max(0, ...document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration) || 0))
      );
      expect(longest, "no animation longer than 1ms").toBeLessThanOrEqual(1);
      const transitions = await page.evaluate(() =>
        [...document.querySelectorAll("dialog[open], dialog[open] *, main li")]
          .map((element) => getComputedStyle(element).transitionDuration.split(",").map((value) => parseFloat(value) * 1000))
          .flat()
          .filter((ms) => ms > 1)
      );
      expect(transitions, "no transition longer than 1ms").toEqual([]);
      expectClean(guard);
      await context.close();
    });
  }
});

test.describe("a phone (390)", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("the save bar sticks to the bottom; a chapter moves by touch; the menu is an action sheet", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, {}, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    const bar = page.locator("[data-save-bar]");
    const box = await bar.boundingBox();
    expect(Math.round(box.y + box.height), "the bar at the screen's bottom").toBe(844);
    await screenshot(page, "studio-edit-details-savebar-390", { fullPage: false });

    await tab(page, "الفصول").click();
    const ids = state.chapters[WORK_ID].map((chapter) => chapter.id);
    await row(page, ids[1]).evaluate((element) => element.scrollIntoView({ block: "center" }));
    const handle = await row(page, ids[0]).getByRole("button", { name: /^نقل «/ }).boundingBox();
    const target = await row(page, ids[1]).boundingBox();
    // A finger: touch pointer events on the handle (touch-action: none, so it drags instead of scrolling).
    const client = await context.newCDPSession(page);
    const point = (y) => [{ x: handle.x + handle.width / 2, y }];
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(handle.y + handle.height / 2) });
    for (let step = 1; step <= 8; step += 1) {
      const y = handle.y + handle.height / 2 + ((target.y + target.height * 0.8 - (handle.y + handle.height / 2)) * step) / 8;
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(y) });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => listedIds(page)).toEqual([ids[1], ids[0], ...ids.slice(2)]);
    await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toBeVisible();
    await screenshot(page, "studio-chapters-order-changed-390", { fullPage: false });

    await page.getByTestId(`chapter-card-${ids[3]}-menu-trigger`).click();
    const sheet = page.getByRole("dialog", { name: /^خيارات «/ });
    await expect(sheet).toBeVisible();
    await screenshot(page, "studio-chapter-menu-390", { fullPage: false });
    expectClean(guard);
  });
});
