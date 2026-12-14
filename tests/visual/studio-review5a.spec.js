// The independent review of Phase 5A (qa/phase5a/review), kept as regression tests and made to pass by the fix round:
// the leave guard on Back after a save or a discard (finding #2), a picked cover across tabs (#5), one request per
// press by other gestures, a details save sending only what changed (#3: the app's changes survive, a long legacy
// summary doesn't block a status), early access read again after a reorder (#7), reorder details and the extra visual
// states. Mocks only (fixtures/studio.js answers every write and records it); nothing reaches the production API.
import { expect, test } from "@playwright/test";
import { setSession } from "./fixtures/api.js";
import {
  OFF_ID,
  WORK_ID,
  HIDDEN_ID,
  solidPng,
  studioApi,
  studioState,
} from "./fixtures/studio.js";
import {
  VARIANTS,
  contextOptions,
  expectNoHorizontalScroll,
  expectOneH1,
  preparePage,
  screenshot,
  settle,
  smallTargets,
} from "./harness.js";

const TOKEN = "sard-auth-token";
const EDIT = (id) => `/dashboard/works/${id}/edit`;
const COVER = solidPng(600, 900);

const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

const prepare = async (page, baseURL, overrides = {}, options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await studioApi(page, studioState(overrides));
  if (options.tab) {
    await page.addInitScript((tab) => sessionStorage.setItem("work-editor-active-tab", tab), options.tab);
  }
  return { guard, state };
};

const open = async (page, path) => {
  await page.goto(path);
  await expect(page.locator("main h1")).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

const writesOf = (state, prefix) => state.writes.filter((write) => write.startsWith(prefix));
const bodyOf = (write) => JSON.parse(write.split(" ").slice(2).join(" "));
const tab = (page, name) => page.getByRole("tab", { name: new RegExp(`^${name}`) });
const row = (page, id) => page.getByTestId(`chapter-card-${id}-container`);
const listedIds = (page) =>
  page
    .locator('[data-testid^="chapter-card-"][data-testid$="-container"]')
    .evaluateAll((rows) => rows.map((el) => el.getAttribute("data-testid").replace(/^chapter-card-|-container$/g, "")));
const leaveDialog = (page) => page.getByRole("alertdialog", { name: "تجاهل التعديلات؟" });

const pickCover = async (page) => {
  await page.locator('main input[type="file"]').setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: COVER });
  const sheet = page.getByRole("dialog", { name: "ضبط الغلاف" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("button", { name: "اعتماد الغلاف" })).toBeEnabled({ timeout: 10000 });
  await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
  await expect(sheet).toBeHidden();
};

const SHOTS = "review5a";

// ---------------------------------------------------------------------------------------------------------------------
test.describe("leave guard, second round (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  for (const how of ["discard", "save"]) {
    test(`after ${how}, editing again: Back still asks`, async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { state } = await prepare(page, baseURL, {}, { tab: "details" });
      await open(page, "/dashboard/works");
      await page.getByTestId(`work-card-${WORK_ID}`).click();
      await expect(page.locator("main h1")).toHaveText("ظل الأمير");
      const title = page.getByLabel("العنوان");
      await title.fill("عنوان أول");
      if (how === "discard") await page.getByRole("button", { name: "تراجع عن التعديلات" }).click();
      else {
        await page.getByRole("button", { name: "حفظ التعديلات" }).click();
        await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID} `).length).toBe(1);
        await expect(page.getByText("لديك تعديلات لم تُحفظ بعد.")).toHaveCount(0);
      }
      await page.waitForTimeout(400);
      const lenClean = await page.evaluate(() => history.length);
      await title.fill("عنوان ثانٍ لم يُحفظ");
      await page.waitForTimeout(200);
      const lenDirty = await page.evaluate(() => history.length);
      await page.evaluate(() => history.back());
      await page.waitForTimeout(800);
      const dialogShown = await leaveDialog(page).isVisible();
      const url1 = page.url();
      const titleVal = await title.isVisible() ? await title.inputValue() : null;
      // A second Back, if the first one was swallowed.
      let url2 = null;
      let dialog2 = null;
      if (!dialogShown) {
        await page.evaluate(() => history.back());
        await page.waitForTimeout(800);
        url2 = page.url();
        dialog2 = await leaveDialog(page).isVisible();
      }
      test.info().annotations.push({
        type: "result",
        description: JSON.stringify({ how, lenClean, lenDirty, dialogShown, url1, titleVal, url2, dialog2 }),
      });
      console.log("RESULT", JSON.stringify({ how, lenClean, lenDirty, dialogShown, url1, titleVal, url2, dialog2 }));
      expect(dialogShown, "the first Back after re-editing asks").toBe(true);
    });
  }

  test("several rounds in a row: save, discard and a reorder saved, each followed by an edit; Back asks every time", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "details" });
    await open(page, "/dashboard/works");
    await page.getByTestId(`work-card-${WORK_ID}`).click();
    await expect(page.locator("main h1")).toHaveText("ظل الأمير");
    const title = page.getByLabel("العنوان");
    const backAsksThenStay = async (round) => {
      await page.evaluate(() => history.back());
      await expect(leaveDialog(page), `round ${round}: Back asks`).toBeVisible();
      await leaveDialog(page).getByRole("button", { name: "متابعة التعديل" }).click();
      await expect(leaveDialog(page)).toBeHidden();
      await expect(page).toHaveURL(new RegExp(`${EDIT(WORK_ID)}$`));
    };
    for (let round = 1; round <= 3; round += 1) {
      await title.fill(`عنوان الجولة ${round}`);
      await backAsksThenStay(`${round}a`);
      if (round % 2) {
        await page.getByRole("button", { name: "حفظ التعديلات" }).click();
        await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID} `).length).toBe(Math.ceil(round / 2));
      } else {
        await page.getByRole("button", { name: "تراجع عن التعديلات" }).click();
      }
      await expect(page.getByText("لديك تعديلات لم تُحفظ بعد.")).toHaveCount(0);
      await page.waitForTimeout(300);
    }
    // The chapters' order: changed, saved, changed again.
    await tab(page, "الفصول").click();
    const ids = state.chapters[WORK_ID].map((c) => c.id);
    await row(page, ids[1]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("ArrowUp");
    await backAsksThenStay("order 1");
    await page.getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toHaveCount(0);
    await page.waitForTimeout(300);
    await row(page, ids[3]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("ArrowUp");
    await backAsksThenStay("order 2");
    // Clean again: Back leaves without asking.
    await page.getByRole("button", { name: "تراجع" }).click();
    await page.waitForTimeout(300);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(/\/dashboard\/works$/);
    await expect(leaveDialog(page)).toHaveCount(0);
  });

  test("reload with unsaved early access asks (beforeunload)", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL, {}, { tab: "early-access" });
    await open(page, EDIT(WORK_ID));
    await page.getByLabel("سعر الاشتراك").fill("300");
    let asked = false;
    page.on("dialog", async (dialog) => {
      asked = dialog.type() === "beforeunload";
      await dialog.dismiss();
    });
    // A user gesture is needed for beforeunload to prompt.
    await page.locator("main h1").click();
    await page.evaluate(() => {
      window.__reloaded = false;
    });
    await page.reload({ timeout: 3000 }).catch(() => null);
    await page.waitForTimeout(500);
    console.log("RESULT beforeunload asked", asked);
    expect(asked).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
test.describe("form state across tabs (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a picked cover still shows after switching tabs", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    await pickCover(page);
    const img = page.locator("main form img[src^='blob:']").first();
    await expect(img).toBeVisible();
    const before = await img.evaluate((el) => ({ w: el.naturalWidth, complete: el.complete, src: el.src }));
    await screenshot(page, `${SHOTS}/cover-before-tab-switch-1440`, { fullPage: false });
    await tab(page, "الفصول").click();
    await tab(page, "التفاصيل").click();
    await expect(page.getByText("غلاف جديد")).toBeVisible();
    await page.waitForTimeout(600);
    const after = await page.locator("main form").evaluate((form) => {
      const el = form.querySelector("img");
      return el ? { w: el.naturalWidth, complete: el.complete, src: el.src } : { img: null, html: form.querySelector("section").innerHTML.slice(0, 400) };
    });
    const blobOk = await page.evaluate(async (src) => {
      try {
        const r = await fetch(src);
        return r.ok;
      } catch {
        return false;
      }
    }, before.src);
    await screenshot(page, `${SHOTS}/cover-after-tab-switch-1440`, { fullPage: false });
    console.log("RESULT cover", JSON.stringify({ before, after, blobStillValid: blobOk }));
    // The save still sends the cover file.
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect.poll(() => writesOf(state, "PATCH /api/myworks/novel-cover").length).toBe(1);
    expect(blobOk, "the new cover's preview survives a tab switch").toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
test.describe("one request per press, other gestures (1440, writes held 800 ms)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("details: Enter twice in the title, then two quick clicks", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 }, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    const title = page.getByLabel("العنوان");
    await title.fill("ظل الأمير الثاني");
    await title.press("Enter");
    await title.press("Enter");
    await page.waitForTimeout(1500);
    expect(writesOf(state, `PATCH /api/myworks/${WORK_ID} `), "Enter twice").toHaveLength(1);
    await title.fill("ظل الأمير الثالث");
    const save = page.getByRole("button", { name: "حفظ التعديلات" });
    await save.click();
    await save.click({ force: true });
    await page.waitForTimeout(1500);
    expect(writesOf(state, `PATCH /api/myworks/${WORK_ID} `), "two quick clicks").toHaveLength(2);
  });

  test("create: Enter twice in the title", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 });
    await open(page, "/novel/create");
    await pickCover(page);
    await page.getByLabel("النبذة").fill("نبذة قصيرة للرواية.");
    await page.getByRole("button", { name: "فانتازيا" }).click();
    const title = page.getByLabel("العنوان");
    await title.fill("مدينة النحاس");
    await title.press("Enter");
    await title.press("Enter").catch(() => null);
    await page.waitForTimeout(1800);
    expect(writesOf(state, "POST /api/myworks"), "Enter twice").toHaveLength(1);
  });

  test("reorder save: two quick clicks; delete confirm: two quick clicks", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((c) => c.id);
    await row(page, ids[1]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("ArrowUp");
    const saveOrder = page.getByRole("button", { name: "حفظ الترتيب" });
    await saveOrder.click();
    await saveOrder.click({ force: true }).catch(() => null);
    await page.waitForTimeout(1500);
    expect(writesOf(state, `PATCH /api/myworks/${WORK_ID}/chapters`), "reorder").toHaveLength(1);

    await row(page, ids[4]).getByTestId(`chapter-card-${ids[4]}-menu-trigger`).click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    const confirm = page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true });
    await confirm.click();
    await confirm.click({ force: true }).catch(() => null);
    await page.keyboard.press("Enter").catch(() => null);
    await page.waitForTimeout(1500);
    expect(writesOf(state, "DELETE "), "delete").toHaveLength(1);
  });

  test("early access off: Enter twice in the price, then two quick clicks on the confirm", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 }, { tab: "early-access" });
    await open(page, EDIT(OFF_ID));
    const cost = page.getByLabel("سعر الاشتراك");
    await cost.fill("250");
    await cost.press("Enter");
    await cost.press("Enter").catch(() => null);
    // The second Enter lands on the dialog's focused «إلغاء» and closes it: no request. Open it again by the button.
    const dialog = page.getByRole("alertdialog");
    await page.waitForTimeout(400);
    console.log("RESULT enable dialog after Enter twice", await dialog.isVisible(), JSON.stringify(state.writes));
    if (!(await dialog.isVisible())) await page.getByRole("button", { name: "تفعيل الوصول المبكر" }).click();
    await expect(dialog).toBeVisible();
    await screenshot(page, `${SHOTS}/enable-confirm-1440`, { fullPage: false });
    const yes = dialog.getByRole("button").filter({ hasNotText: "إلغاء" }).last();
    await yes.click();
    await yes.click({ force: true }).catch(() => null);
    await page.waitForTimeout(1800);
    const posts = writesOf(state, `POST /api/novel/${OFF_ID}/privilege/enable`);
    expect(posts, "enable").toHaveLength(1);
    console.log("RESULT enable body", posts[0]);
  });

  test("early access on: a new price, Enter twice, then two quick clicks", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { delay: 800 }, { tab: "early-access" });
    await open(page, EDIT(WORK_ID));
    const cost = page.getByLabel("سعر الاشتراك");
    await cost.fill("300");
    await cost.press("Enter");
    await cost.press("Enter");
    await page.waitForTimeout(1800);
    expect(writesOf(state, `PATCH /api/novel/${WORK_ID}/privilege`), "Enter twice").toHaveLength(1);
    await cost.fill("350");
    const save = page.getByRole("button", { name: /حفظ/ }).last();
    await save.click();
    await save.click({ force: true }).catch(() => null);
    await page.waitForTimeout(1800);
    const patches = writesOf(state, `PATCH /api/novel/${WORK_ID}/privilege`);
    expect(patches, "two quick clicks").toHaveLength(2);
    console.log("RESULT price bodies", JSON.stringify(patches));
  });
});

// ---------------------------------------------------------------------------------------------------------------------
test.describe("data safety (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("a summary-only edit sends only the summary: what she changed in the app meanwhile stays", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    // She starts editing the summary on the web...
    await page.getByLabel("النبذة").fill("نبذة جديدة كتبتها على الموقع.");
    // ...meanwhile she renames the novel and marks it complete in the app (the server's copy changes).
    state.details[WORK_ID] = { ...state.details[WORK_ID], title: "عنوان من التطبيق", status: "Completed" };
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID} `).length).toBe(1);
    const body = bodyOf(writesOf(state, `PATCH /api/myworks/${WORK_ID} `)[0]);
    expect(body, "only the field she changed").toEqual({ summary: "نبذة جديدة كتبتها على الموقع." });
    // The server keeps the app's title and status, and the page follows them once it reads the novel again.
    expect(state.details[WORK_ID].title).toBe("عنوان من التطبيق");
    expect(state.details[WORK_ID].status).toBe("Completed");
    await expect(page.locator("main h1")).toHaveText("عنوان من التطبيق");
    await expect(page.getByLabel("العنوان")).toHaveValue("عنوان من التطبيق");
    await expect(page.getByRole("radio", { name: "مكتملة" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("النبذة")).toHaveValue("نبذة جديدة كتبتها على الموقع.");
    await expect(page.getByText("لديك تعديلات لم تُحفظ بعد.")).toHaveCount(0);
  });

  test("a legacy summary over 2000 characters doesn't block a status-only change", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const long = "س".repeat(2015);
    const { state } = await prepare(page, baseURL, {}, { tab: "details" });
    state.details[WORK_ID] = { ...state.details[WORK_ID], summary: long };
    await open(page, EDIT(WORK_ID));
    await page.getByRole("radio", { name: "مكتملة" }).click();
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID} `).length).toBe(1);
    expect(bodyOf(writesOf(state, `PATCH /api/myworks/${WORK_ID} `)[0])).toEqual({ status: "Completed" });
    expect(await page.locator("#work-summary").getAttribute("aria-invalid")).toBeNull();
    await screenshot(page, `${SHOTS}/legacy-long-summary-1440`, { fullPage: false });
    // Changing the summary itself is checked (here too short: 4 to 2000).
    await page.getByLabel("النبذة").fill("سرد");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect(page.locator("#work-summary")).toHaveAttribute("aria-invalid", "true");
    expect(writesOf(state, `PATCH /api/myworks/${WORK_ID} `)).toHaveLength(1);
  });

  test("a status the form doesn't offer (Hiatus) is kept: a title-only save sends no status", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "details" });
    state.details[WORK_ID] = { ...state.details[WORK_ID], status: "Hiatus" };
    await open(page, EDIT(WORK_ID));
    await screenshot(page, `${SHOTS}/hiatus-details-1440`, { fullPage: false });
    const checked = await page.getByRole("radio", { checked: true }).count();
    await page.getByLabel("العنوان").fill("ظل الأمير المتوقف");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID} `).length).toBe(1);
    const body = bodyOf(writesOf(state, `PATCH /api/myworks/${WORK_ID} `)[0]);
    console.log("RESULT hiatus", JSON.stringify({ checked, body }));
    expect(body.status).toBeUndefined();
  });

  test("early access subscribers-only: shown as such; a price change sends only the price", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "early-access" });
    Object.assign(state.privilege[WORK_ID], { subscribersOnly: true, earlyAccessDays: null, nextUnlockAt: null });
    for (const c of state.chapters[WORK_ID]) if (c.isLocked) c.unlocksAt = null;
    await open(page, EDIT(WORK_ID));
    await expect(page.getByText("للمشتركين فقط").first()).toBeVisible();
    await screenshot(page, `${SHOTS}/ea-subscribers-only-1440`);
    await page.getByLabel("سعر الاشتراك").fill("450");
    await page.getByRole("button", { name: /حفظ/ }).last().click();
    await expect.poll(() => writesOf(state, `PATCH /api/novel/${WORK_ID}/privilege`).length).toBe(1);
    const body = bodyOf(writesOf(state, `PATCH /api/novel/${WORK_ID}/privilege`)[0]);
    console.log("RESULT subscribersOnly price body", JSON.stringify(body));
    expect(body).toEqual({ newSubscriptionCost: 450 });
    // The chapters tab says «للمشتركين» on locked rows.
    await tab(page, "الفصول").click();
    await screenshot(page, `${SHOTS}/chapters-subscribers-only-1440`);
  });

  test("early access 14 days: the days shown are hers, not the default", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "early-access" });
    Object.assign(state.privilege[WORK_ID], { earlyAccessDays: 14 });
    await open(page, EDIT(WORK_ID));
    await expect(page.getByText("14 يومًا لكل فصل", { exact: true })).toBeVisible();
    await screenshot(page, `${SHOTS}/ea-14-days-1440`);
  });

  test("early access on, none locked now (production's state): price only, no start", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "early-access" });
    for (const c of state.chapters[WORK_ID]) Object.assign(c, { isLocked: false, isEarlyAccess: false, unlocksAt: null, lockedAt: null });
    Object.assign(state.privilege[WORK_ID], { lockedChaptersCount: 0, nextUnlockAt: null, privilegeStartSequence: 14, subscriptionCost: 100 });
    await open(page, EDIT(WORK_ID));
    await screenshot(page, `${SHOTS}/ea-on-none-locked-1440`);
    const selects = await page.locator("main select").count();
    console.log("RESULT none locked selects", selects);
    expect(selects).toBe(0);
  });

  test("early access, reorder first: it is read again, and the start follows the new order", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const reads = [];
    page.on("request", (r) => {
      if (r.url().includes("/privilege") && r.method() === "GET") reads.push(r.url());
    });
    const ids = state.chapters[WORK_ID].map((c) => c.id);
    // Move the locked chapter 12 up to place 2.
    await row(page, ids[11]).getByRole("button", { name: /^نقل «/ }).focus();
    for (let i = 0; i < 10; i += 1) await page.keyboard.press("ArrowUp");
    await page.getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID}/chapters`).length).toBe(1);
    await tab(page, "الوصول المبكر").click();
    await page.waitForTimeout(800);
    await screenshot(page, `${SHOTS}/ea-after-reorder-1440`);
    expect(reads.length, "early access read again after the reorder").toBeGreaterThan(0);
    // The locked chapter now in place 2 is where the lock starts; moving on goes past the free chapters.
    await expect(page.locator("main select")).toHaveValue("2");
    expect(await page.locator("main select option").evaluateAll((options) => options.map((o) => o.value))).toEqual(["2", "11", "12", "13"]);
    await expect(page.getByText("يُتاح فصل واحد للجميع عند الحفظ")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
test.describe("reorder details (1440)", () => {
  test.use(contextOptions(VARIANTS[2]));

  test("Home/End, a delete while the order is unsaved, then save: drafts included, the deleted one gone, as shown", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((c) => c.id);
    await row(page, ids[14]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("Home");
    await expect.poll(() => listedIds(page).then((l) => l[0])).toBe(ids[14]);
    const live = await page.locator("[aria-live='polite']").filter({ hasText: /نُقل|نقل/ }).allInnerTexts();
    await row(page, ids[0]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("End");
    await expect.poll(() => listedIds(page).then((l) => l.at(-1))).toBe(ids[0]);
    // Delete chapter 3 meanwhile.
    await row(page, ids[2]).getByTestId(`chapter-card-${ids[2]}-menu-trigger`).click();
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true }).click();
    await expect(row(page, ids[2])).toHaveCount(0);
    await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toBeVisible();
    const shown = await listedIds(page);
    await page.getByRole("button", { name: "حفظ الترتيب" }).click();
    await expect.poll(() => writesOf(state, `PATCH /api/myworks/${WORK_ID}/chapters`).length).toBe(1);
    const sent = JSON.parse(writesOf(state, `PATCH /api/myworks/${WORK_ID}/chapters`)[0].split(" ").slice(2).join(" "));
    console.log("RESULT reorder", JSON.stringify({ live, sentLen: sent.length, shownLen: shown.length }));
    expect(sent).toEqual(shown);
    expect(sent).not.toContain(ids[2]);
    expect(sent).toContain(ids[13]);
    expect(sent).toContain(ids[14]);
  });

  test("a mouse drag doesn't open the chapter it ends on", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, {}, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((c) => c.id);
    const handle = row(page, ids[0]).getByRole("button", { name: /^نقل «/ });
    const box = await handle.boundingBox();
    const target = await row(page, ids[3]).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) await page.mouse.move(box.x + box.width / 2 - i * 20, box.y + (target.y + target.height / 2 - box.y) * (i / 12));
    await screenshot(page, `${SHOTS}/dragging-1440`, { fullPage: false });
    await page.mouse.up();
    await page.waitForTimeout(500);
    expect(page.url()).toContain(`/dashboard/works/${WORK_ID}/edit`);
    const order = await listedIds(page);
    console.log("RESULT drag", order.indexOf(ids[0]));
    expect(order.indexOf(ids[0])).toBeGreaterThan(0);
  });

  test("reorder refused (another device changed the chapters): what she sees", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { refuse: new Set(["reorder"]) }, { tab: "chapters" });
    await open(page, EDIT(WORK_ID));
    const ids = state.chapters[WORK_ID].map((c) => c.id);
    await row(page, ids[1]).getByRole("button", { name: /^نقل «/ }).focus();
    await page.keyboard.press("ArrowUp");
    await page.getByRole("button", { name: "حفظ الترتيب" }).click();
    await page.waitForTimeout(800);
    await screenshot(page, `${SHOTS}/reorder-refused-1440`, { fullPage: false });
    await expect(page.getByRole("button", { name: "حفظ الترتيب" })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Extra visual states in the four variants and at 768.
const EXTRA = [
  { name: "ea-off-form", path: EDIT(OFF_ID), tab: "early-access" },
  { name: "ea-hidden", path: EDIT(HIDDEN_ID), tab: "early-access" },
  { name: "details-hidden", path: EDIT(HIDDEN_ID), tab: "details" },
  { name: "chapters-many", path: EDIT(WORK_ID), tab: "chapters" },
];
for (const variant of [...VARIANTS, { name: "768-dark", width: 768, height: 1024, theme: "dark" }, { name: "768-light", width: 768, height: 1024, theme: "light" }]) {
  test.describe(`extra states at ${variant.name}`, () => {
    test.use(contextOptions(variant));
    for (const item of EXTRA) {
      test(item.name, async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        await prepare(page, baseURL, {}, { tab: item.tab });
        await open(page, item.path);
        await settle(page);
        await expectOneH1(page);
        await expectNoHorizontalScroll(page);
        await screenshot(page, `${SHOTS}/${item.name}-${variant.name}`);
        if (variant.width < 600) {
          const small = await smallTargets(page, { root: "main" });
          if (small.length) console.log("RESULT small targets", item.name, variant.name, JSON.stringify(small).slice(0, 600));
        }
      });
    }
  });
}

test.describe("phone extras (390)", () => {
  test.use(contextOptions(VARIANTS[0]));

  test("details: sticky save bar while editing, crop sheet, validation errors, delete confirm", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    const { state } = await prepare(page, baseURL, { refuse: new Set(["updateTitle"]) }, { tab: "details" });
    await open(page, EDIT(WORK_ID));
    await page.getByLabel("العنوان").fill("ظل");
    await screenshot(page, `${SHOTS}/details-dirty-390`, { fullPage: false });
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await page.waitForTimeout(400);
    await screenshot(page, `${SHOTS}/details-validation-390`, { fullPage: false });
    await page.getByLabel("العنوان").fill("عنوان مرفوض من الخادم");
    await page.getByRole("button", { name: "حفظ التعديلات" }).click();
    await page.waitForTimeout(800);
    await screenshot(page, `${SHOTS}/details-server-refusal-390`, { fullPage: false });
    await page.locator('main input[type="file"]').setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: COVER });
    const sheet = page.getByRole("dialog", { name: "ضبط الغلاف" });
    await expect(sheet.getByRole("button", { name: "اعتماد الغلاف" })).toBeEnabled({ timeout: 10000 });
    await page.waitForTimeout(400);
    await screenshot(page, `${SHOTS}/crop-sheet-390`, { fullPage: false });
    await sheet.getByRole("button", { name: "اعتماد الغلاف" }).click();
    await tab(page, "الفصول").click();
    const ids = state.chapters[WORK_ID].map((c) => c.id);
    await row(page, ids[4]).getByTestId(`chapter-card-${ids[4]}-menu-trigger`).click();
    await page.waitForTimeout(400);
    await screenshot(page, `${SHOTS}/chapter-menu-390`, { fullPage: false });
    await page.getByRole("menuitem", { name: "حذف الفصل" }).click();
    await page.waitForTimeout(400);
    await screenshot(page, `${SHOTS}/delete-confirm-390`, { fullPage: false });
  });

  test("early access on: move the start forward, the confirm, at 390", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL, {}, { tab: "early-access" });
    await open(page, EDIT(WORK_ID));
    await page.locator("main select").selectOption("13");
    await page.waitForTimeout(300);
    await screenshot(page, `${SHOTS}/ea-move-start-390`);
    await page.getByRole("button", { name: /حفظ/ }).last().click();
    await page.waitForTimeout(400);
    await screenshot(page, `${SHOTS}/ea-move-confirm-390`, { fullPage: false });
  });

  test("dashboard with long titles and the hidden chip", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL);
    await prepare(page, baseURL);
    await open(page, "/dashboard/works");
    await settle(page);
    await page.getByRole("radio", { name: "مخفية" }).click().catch(() => null);
    await page.waitForTimeout(300);
    await screenshot(page, `${SHOTS}/dashboard-hidden-filter-390`, { fullPage: false });
  });
});
