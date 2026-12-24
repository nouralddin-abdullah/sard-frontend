import { expect, test } from "@playwright/test";
import { LONG_ANSWER, mockReports, reportsOf } from "./visual/fixtures/reports.js";
import { focused, preparePage } from "./visual/harness.js";

// The reports page (/admin/reports): who may see it, what it shows of a report, each action with its question, and what
// it says when the server refuses. The API is a stand-in with the server's rules (tests/visual/fixtures/reports.js).
// How it looks: tests/visual/reports.spec.js; its title and robots tag: tests/admin-reports.build.spec.js.

const signIn = (context, baseURL) => context.addCookies([{ name: "sard-auth-token", value: "test-token", url: baseURL }]);

/** Opens the page signed in; returns the stand-in's state. */
const openPage = async ({ page, context, baseURL }, options, path = "/admin/reports") => {
  await signIn(context, baseURL);
  await preparePage(page, baseURL);
  const state = await mockReports(page, options);
  await page.goto(path);
  return state;
};

const cards = (page) => page.getByRole("article");
const dialogOf = (page) => page.getByRole("alertdialog");
const act = (card, name) => card.getByRole("button", { name }).click();

/** What the visitor sees in the page itself, and the tab's title. */
const seen = async (page) => {
  await expect(page.locator("main h1")).toBeVisible();
  return { title: await page.title(), text: await page.locator("main").innerText() };
};

test.describe("Who may see it", () => {
  test("a guest gets the page of an address that isn't there, and nothing is asked of the API", async ({ page, baseURL }) => {
    await preparePage(page, baseURL);
    const state = await mockReports(page, { access: "guest" });
    await page.goto("/admin/nothing-here");
    const unknown = await seen(page);
    await page.goto("/admin/reports");
    await expect(page.locator("main h1")).toBeVisible();
    await expect.poll(() => seen(page)).toEqual(unknown);
    expect(state.reads).toEqual([]);
  });

  for (const access of ["member", "guest"]) {
    test(`whoever the server refuses (${access === "member" ? 403 : 401}) gets the same page, and never a word of this one`, async ({ page, context, baseURL }) => {
      await openPage({ page, context, baseURL }, { access }, "/admin/nothing-here");
      const unknown = await seen(page);
      await page.addInitScript(() => {
        window.wordsSeen = [];
        new MutationObserver(() => {
          if (/بلاغ/.test(`${document.title} ${document.querySelector("main")?.textContent}`)) window.wordsSeen.push(document.title);
        }).observe(document, { subtree: true, childList: true, characterData: true });
      });
      await page.goto("/admin/reports");
      await expect.poll(() => seen(page)).toEqual(unknown);
      expect(await page.evaluate(() => window.wordsSeen)).toEqual([]);
    });
  }

  test("an admin whose rights end while the page is open sees it go", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    await expect(cards(page).first()).toBeVisible();
    state.access = "member";
    await page.getByRole("button", { name: "تحديث" }).click();
    await expect(cards(page)).toHaveCount(0);
    await expect(page.locator("main h1")).not.toHaveText("البلاغات");
  });
});

test.describe("The list", () => {
  test("open ones, oldest first: what was reported, why, by whom, and what it says now", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    await expect(cards(page)).toHaveCount(8);
    await expect(page.getByText("8 بلاغات، الأقدم أولًا")).toBeVisible();
    expect(state.reads[0]).toBe("?status=Open&pageNumber=1&pageSize=20");

    const comment = cards(page).nth(0);
    await expect(comment.getByRole("heading")).toHaveText("تعليق · إساءة أو تحرّش");
    await expect(comment).toContainText("بلاغان مفتوحان");
    await expect(comment).toContainText("بيشتم القرّاء في كل فصل");
    await expect(comment).toContainText("هدى التجريبية");
    await expect(comment.getByRole("link", { name: /سامي التجريبي/ })).toHaveAttribute("href", "/profile/sami_test");
    const place = comment.getByRole("link", { name: /افتح الفصل/ });
    await expect(place).toHaveAttribute("href", "/novel/a1b2c-منارة-بلا-ضوء/chapter/c-1");
    await expect(place).toHaveAttribute("target", "_blank");
    await expect(comment).not.toContainText("عند الإبلاغ");

    // His answer, whole, under the question.
    const [asked, ...told] = LONG_ANSWER.split("\n");
    const answer = cards(page).nth(1);
    await expect(answer.getByText(asked, { exact: true })).toBeVisible();
    for (const line of told.filter(Boolean)) await expect(answer).toContainText(line);
    // His suggestions: the wish, then each novel with its reason.
    const find = cards(page).nth(4);
    await expect(find).toContainText("عايزة رواية فيها بحر وسر قديم ومن غير قصة حب");
    await expect(find.getByRole("listitem")).toHaveCount(3);
    await expect(find.getByRole("listitem").nth(1).getByRole("heading")).toHaveText("دفتر الموج");
    await expect(find.getByRole("listitem").nth(1)).toContainText("أختين بيرجعوا لبيت جدهم");

    await expect(cards(page).nth(3)).toContainText("موقوف حتى");
    await expect(cards(page).nth(5)).toContainText("لم يعد المنشور موجودًا.");
    const review = cards(page).nth(6);
    await expect(review).toContainText(/عند الإبلاغ\s*أسوأ حاجة قريتها.*\s*الآن\s*رواية ضعيفة/);
    await expect(cards(page).nth(7)).toContainText("بلاغ من حساب لم يعد موجودًا");
  });

  test("a title with «: » of its own isn't cut in two, and a post without words may be a picture", async ({ page, context, baseURL }) => {
    const reports = reportsOf();
    const [find, post] = [reports.find((one) => one.target.type === "SardawiFind"), reports.find((one) => one.target.type === "Post")];
    find.target.excerpt = find.target.currentExcerpt = "عايزة بحر\nدفتر الموج: الجزء الأول: فيها بحر.\nبلا ضوء: منارة.";
    Object.assign(post.target, { excerpt: "", currentExcerpt: "", isDeleted: false });
    await openPage({ page, context, baseURL }, { reports });
    const suggestions = cards(page).filter({ hasText: "عايزة بحر" }).getByRole("listitem");
    await expect(suggestions).toHaveText(["دفتر الموج: الجزء الأول: فيها بحر.", "بلا ضوءمنارة."]);
    await expect(suggestions.nth(0).getByRole("heading")).toHaveCount(0);
    await expect(cards(page).filter({ hasText: "قد يكون صورة أو رواية" })).toHaveCount(1);
  });

  test("offers only what the server allows for the kind", async ({ page, context, baseURL }) => {
    await openPage({ page, context, baseURL });
    const offered = (index) => cards(page).nth(index).getByRole("button").allInnerTexts();
    await expect(cards(page)).toHaveCount(8);
    expect(await offered(0)).toEqual(["إغلاق بلا إجراء", "حذف التعليق", "إيقاف الحساب"]);
    expect(await offered(1)).toEqual(["إغلاق بلا إجراء", "حذف الإجابة"]);
    expect(await offered(3)).toEqual(["إغلاق بلا إجراء", "إيقاف الحساب"]);
    expect(await offered(4)).toEqual(["إغلاق بلا إجراء", "حذف الاقتراحات"]);
    expect(await offered(5)).toEqual(["إغلاق بلا إجراء", "إيقاف الحساب"]);
  });

  test("pages, and the other states behind their filter", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL }, { reports: reportsOf({ more: 15 }) });
    await expect(cards(page)).toHaveCount(20);
    const pages = page.getByRole("navigation", { name: "التنقل بين الصفحات" });
    await expect(pages).toContainText("صفحة 1 من 2");
    await pages.getByRole("link", { name: "التالي" }).click();
    await expect(cards(page)).toHaveCount(3);
    await expect(page).toHaveURL(/\/admin\/reports\?page=2$/);
    expect(state.reads.at(-1)).toBe("?status=Open&pageNumber=2&pageSize=20");

    await page.getByRole("link", { name: "أُغلقت بلا إجراء" }).click();
    await expect(page.getByText("لا توجد بلاغات أُغلقت بلا إجراء")).toBeVisible();
    await expect(page).toHaveURL(/\?status=dismissed$/);
    expect(state.reads.at(-1)).toBe("?status=Dismissed&pageNumber=1&pageSize=20");

    // A page past the last one: the last one.
    await page.goto("/admin/reports?status=all&page=9");
    await expect(cards(page)).toHaveCount(3);
    await expect(page).toHaveURL(/status=all&page=2$/);
  });

  test("nothing open; and a list that fails says so and tries again", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL }, { reports: [] });
    await expect(page.getByText("لا توجد بلاغات مفتوحة")).toBeVisible();
    // Twice: the page tries once more by itself first.
    state.failReads = 2;
    await page.getByRole("link", { name: "الكل" }).click();
    const again = page.locator("main").getByRole("button", { name: "إعادة المحاولة" });
    await expect(again).toBeVisible();
    await again.click();
    await expect(page.getByText("لا توجد بلاغات", { exact: true })).toBeVisible();
  });

  test("without a connection it says so, keeps the list, and sends nothing later", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    await expect(cards(page)).toHaveCount(8);
    await context.setOffline(true);
    await page.unrouteAll();
    await page.getByRole("button", { name: "تحديث" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText("لا يوجد اتصال بالإنترنت");
    await expect(cards(page)).toHaveCount(8);
    await act(cards(page).first(), "إغلاق بلا إجراء");
    await act(dialogOf(page), "إغلاق البلاغ");
    await expect(dialogOf(page).getByRole("alert")).toContainText("لا يوجد اتصال بالإنترنت، ولم يحدث شيء");
    expect(state.writes).toEqual([]);
  });
});

test.describe("The actions", () => {
  test("dismiss: asks first, is sent once, and closes the other report on the same comment", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    const [first, twin] = [cards(page).nth(0), cards(page).nth(2)];
    await act(first, "إغلاق بلا إجراء");
    const dialog = dialogOf(page);
    await expect(dialog).toContainText("إغلاق البلاغ بلا إجراء؟");
    await expect(dialog).toContainText("سامي التجريبي");
    await expect(dialog).toContainText("ومعه بلاغ آخر مفتوح عن الشيء نفسه");
    await expect(dialog).toContainText("لا يمكن إعادة فتح البلاغ بعد إغلاقه");
    expect((await focused(page)).name).toBe("إلغاء");
    // Nothing happens by a tap beside it, nor by «إلغاء».
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    await act(dialog, "إلغاء");
    await expect(dialog).toBeHidden();
    expect(state.writes).toEqual([]);

    await act(first, "إغلاق بلا إجراء");
    await dialog.getByRole("button", { name: "إغلاق البلاغ" }).dblclick();
    await expect(dialog).toBeHidden();
    expect(state.writes).toEqual([{ id: state.reports[0].id, body: { action: "Dismiss" } }]);
    for (const card of [first, twin]) {
      await expect(card).toContainText("أُغلق بلا إجراء");
      await expect(card.getByRole("button", { name: "إغلاق بلا إجراء" })).toHaveCount(0);
    }
    await expect(page.getByText("6 بلاغات، الأقدم أولًا")).toBeVisible();
    expect(await page.evaluate(() => document.activeElement.id)).toBe(`report-${state.reports[0].id}`);

    // The list stays as it is until it is read again.
    await expect(cards(page)).toHaveCount(8);
    await page.getByRole("button", { name: "تحديث القائمة" }).click();
    await expect(cards(page)).toHaveCount(6);
  });

  test("remove: says what goes with it, and leaves the writer to be suspended", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    const [first, twin] = [cards(page).nth(0), cards(page).nth(2)];
    await act(first, "حذف التعليق");
    const dialog = dialogOf(page);
    await expect(dialog).toContainText("ومعه كل الردود عليه");
    await expect(dialog).toContainText("لا يمكن التراجع عن الحذف.");
    await expect(dialog).toContainText("كفاية كلام فاضي");
    await act(dialog, "حذف التعليق");
    await expect(dialog).toBeHidden();
    expect(state.writes).toEqual([{ id: state.reports[0].id, body: { action: "RemoveContent" } }]);
    for (const card of [first, twin]) {
      await expect(card).toContainText("حُذف التعليق");
      await expect(card.getByRole("link", { name: /افتح الفصل/ })).toHaveCount(0);
      expect(await card.getByRole("button").allInnerTexts()).toEqual(["إيقاف الحساب"]);
    }
  });

  test("a whole novel goes only after the word is typed", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    await act(cards(page).last(), "حذف الرواية");
    const dialog = dialogOf(page);
    await expect(dialog).toContainText("«\u2068ما قاله الملح\u2069» من سرد بكل فصولها");
    const confirm = dialog.getByRole("button", { name: "حذف الرواية" });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("textbox").fill("حذ");
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("textbox").fill("حذف ");
    await confirm.click();
    await expect(cards(page).last()).toContainText("حُذفت الرواية");
    expect(state.writes.map((write) => write.body)).toEqual([{ action: "RemoveContent" }]);
  });

  test("suspend: only once a length is chosen; for some days, and for good", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    await act(cards(page).nth(0), "إيقاف الحساب");
    const dialog = dialogOf(page);
    await expect(dialog).toContainText("إيقاف حساب \u2068سامي التجريبي\u2069؟");
    await expect(dialog).toContainText("كل ما نُشر من الحساب يبقى ظاهرًا");
    await expect(dialog.getByRole("button", { name: "إيقاف", exact: true })).toBeDisabled();
    await dialog.getByRole("radio", { name: "مدة أخرى" }).click();
    const days = dialog.getByLabel("عدد الأيام");
    await days.fill("4000");
    await expect(dialog).toContainText("اكتب عددًا من 1 إلى 3650");
    await expect(dialog.getByRole("button", { name: "إيقاف", exact: true })).toBeDisabled();
    await days.fill("١٤");
    await act(dialog, "إيقاف 14 يومًا");
    await expect(dialog).toBeHidden();
    await expect(cards(page).nth(0)).toContainText("أُوقف الحساب");
    // Said on each thing of theirs; a report on another one stays open.
    await expect(cards(page).nth(6)).toContainText("موقوف حتى");
    await expect(cards(page).nth(6).getByRole("button", { name: "إغلاق بلا إجراء" })).toBeVisible();

    // Suspended until a day already: says so. For good: no length is sent, and then there is nobody left to suspend.
    await act(cards(page).nth(3), "إيقاف الحساب");
    await expect(dialog).toContainText("الحساب موقوف الآن حتى");
    const [, until] = (await cards(page).nth(3).innerText()).match(/موقوف حتى (.+)/);
    await dialog.getByRole("radio", { name: "يوم واحد" }).click();
    await expect(dialog).toContainText(`ولا يمكن الدخول إلى الحساب قبل ${until}`);
    await dialog.getByRole("radio", { name: "نهائيًا" }).click();
    await expect(dialog).toContainText("ولا يمكن الدخول إلى الحساب بعد ذلك");
    await act(dialog, "إيقاف نهائي");
    await expect(dialog).toBeHidden();
    await expect(cards(page).nth(3)).toContainText("موقوف نهائيًا");
    await expect(cards(page).nth(3).getByRole("button")).toHaveCount(0);
    expect(state.writes.map((write) => write.body)).toEqual([
      { action: "SuspendUser", suspensionDays: 14 },
      { action: "SuspendUser" },
    ]);
  });
});

test.describe("When the server refuses", () => {
  const refusals = [
    [{ status: 400, body: { code: "CannotSuspendSelf", message: "لا يمكنك إيقاف حسابك" } }, "هذا حسابك أنت", false],
    [{ status: 429, body: {} }, "انتظر قليلًا ثم أعد المحاولة", false],
    [{ status: 404, body: { code: "ReportNotFound", message: "البلاغ غير موجود" } }, "لم يعد هذا البلاغ موجودًا", true],
    ["abort", "وقد يكون الإجراء تمّ", true],
  ];
  for (const [refuse, words, readsAgain] of refusals) {
    test(`says «${words}» and leaves the report as it is`, async ({ page, context, baseURL }) => {
      const state = await openPage({ page, context, baseURL });
      await act(cards(page).nth(0), "إيقاف الحساب");
      const dialog = dialogOf(page);
      await dialog.getByRole("radio", { name: "7 أيام" }).click();
      state.refuse = refuse;
      await act(dialog, "إيقاف 7 أيام");
      await expect(dialog.getByRole("alert")).toContainText(words);
      const reads = state.reads.length;
      await act(dialog, "إلغاء");
      await expect(dialog).toBeHidden();
      await expect(cards(page).nth(0).getByRole("button")).toHaveCount(3);
      await expect.poll(() => state.reads.length).toBe(reads + (readsAgain ? 1 : 0));
      expect(state.writes).toHaveLength(1);
    });
  }

  test("a report somebody else closed meanwhile: says so and reads the list again", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    await expect(cards(page)).toHaveCount(8);
    for (const report of state.reports.filter((one) => one.target.id === state.reports[0].target.id)) report.status = "Dismissed";
    await act(cards(page).nth(0), "إغلاق بلا إجراء");
    await act(dialogOf(page), "إغلاق البلاغ");
    await expect(page.getByText("كان هذا البلاغ مغلقًا من قبل")).toBeVisible();
    await expect(cards(page)).toHaveCount(6);
  });

  test("the card gone from under the focus: it goes to the list, and the page doesn't jump", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    const last = page.getByRole("article").filter({ hasText: "ما قاله الملح" }).last();
    const settle = () => state.reports.filter((one) => one.status === "Open").slice(-1).forEach((one) => Object.assign(one, { status: "Dismissed" }));
    const isAtList = () => page.evaluate(() => document.activeElement?.id === "reports-list" && window.scrollY > 300);

    // Closed by somebody else, which the action finds out.
    await act(last, "إغلاق بلا إجراء");
    settle();
    await act(dialogOf(page), "إغلاق البلاغ");
    await expect(dialogOf(page)).toBeHidden();
    await expect(cards(page)).toHaveCount(7);
    await expect.poll(isAtList).toBe(true);

    // And without an answer, when the list is read again after the question has closed.
    await act(cards(page).nth(6), "إغلاق بلا إجراء");
    settle();
    state.refuse = "abort";
    await act(dialogOf(page), "إغلاق البلاغ");
    await expect(dialogOf(page).getByRole("alert")).toBeVisible();
    await act(dialogOf(page), "إلغاء");
    await expect(cards(page)).toHaveCount(6);
    await expect.poll(isAtList).toBe(true);
  });

  test("no answer, and then no list either: says that what she sees may be old", async ({ page, context, baseURL }) => {
    const state = await openPage({ page, context, baseURL });
    await act(cards(page).last(), "إغلاق بلا إجراء");
    state.refuse = "abort";
    await act(dialogOf(page), "إغلاق البلاغ");
    await expect(dialogOf(page).getByRole("alert")).toContainText("وقد يكون الإجراء تمّ");
    // Twice: the page tries once more by itself first.
    state.failReads = 2;
    await act(dialogOf(page), "إلغاء");
    await expect(page.getByText("تعذّر تحديث القائمة")).toBeInViewport();
    await expect(cards(page)).toHaveCount(8);
  });
});
