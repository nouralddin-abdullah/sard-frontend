import { expect, test } from "@playwright/test";
import { SOCIAL_ACCOUNTS } from "../../src/constants/social.js";
import { setSession } from "./fixtures/api.js";
import { COMPETITION_ID, ELIGIBLE, ENTRIES, REFUSALS, contestApi, contestState } from "./fixtures/contests.js";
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

// Phase 6B (docs/design/page-inventory.md §5.0 and "Phase 6B"): «عن سرد» (/about), the wiki guide (/metwekpeida), the
// competition page (/contests/im-special) in every state the backend gives, its three rules pages, and the novel's old
// leaderboard address. C4 screenshots in four variants (plus 768 and 1024), C5 a clean console, C7 one h1 per page and
// state, C8 real links, C10 the keyboard path (the join sheet, the order of the entries), C11 reduced motion, C12 touch
// targets; and the phase's own checks: the state follows the API's status and canJoin; joining is mocked
// (fixtures/contests.js records it), sends one request however fast she presses, refreshes only the competition's
// queries, and shows a refusal's Arabic message; the owner's texts are the same, word for word (typed here, so a
// changed text fails). The head tags are checked on a build by tests/seo-meta.build.spec.js.

const TOKEN = "sard-auth-token";
const NAME = "انا مميز";
const CONTEST = "/contests/im-special";
const TAGLINE = "احتفِ بالاختلاف، اكتب عن شخصيات فريدة تتحدى المألوف!";

const signIn = async (context, baseURL) => {
  setSession({ author: true });
  await context.addCookies([{ name: TOKEN, value: "visual-token", url: baseURL }]);
};

/** The visual harness's guard and console watch, then the competition endpoints over it; returns { guard, state }. */
const prepare = async (page, baseURL, overrides = {}, options = {}) => {
  const guard = await preparePage(page, baseURL, options);
  const state = await contestApi(page, contestState(overrides));
  return { guard, state };
};

const h1 = (page) => page.getByRole("heading", { level: 1 });

const open = async (page, path) => {
  await page.goto(path);
  await expect(h1(page)).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
};

/**
 * A full-page screenshot after scrolling through the page once: Chromium paints an image that decodes off screen as
 * empty in a full-page capture, so each one is brought on screen (and decoded) first.
 */
const shoot = async (page, name) => {
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    await Promise.all([...document.images].map((image) => image.decode?.().catch(() => null)));
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(200);
  return screenshot(page, name);
};

const hrefs = (locator) => locator.evaluateAll((links) => links.map((link) => decodeURI(link.getAttribute("href"))));

/** Clean (C5), but for the browser's own log of the error answers a test asks for (a 403 refusal, a 503, a 404). */
const expectCleanBut = (guard, statuses) => {
  const pattern = new RegExp(`status of (${statuses.join("|")})`);
  expect(guard.errors.filter((error) => !pattern.test(error)), "console errors / page errors").toEqual([]);
  expect(guard.network.unmocked, "API calls without a fixture").toEqual([]);
  expect(guard.network.blocked, "requests blocked by the guard").toEqual([]);
};

/** The structure checks every page gets: RTL and theme, one h1 (C7), real links (C8), no sideways scroll, targets. */
const expectStructure = async (page, variant, title) => {
  await expectDocument(page, variant.theme);
  expect(await expectOneH1(page)).toBe(title);
  expect(await badLinks(page), "links without a real href").toEqual([]);
  await expectNoHorizontalScroll(page);
  if (variant.width < 600) expect(await smallTargets(page, { root: "main" }), "touch targets under 44").toEqual([]);
};

// ---------------------------------------------------------------------------------------------------------------------
// The texts, typed.

// «ما هو سرد؟»: the owner's text; the SEO worker's /about shows the same (src/content/about-page.js).
const ABOUT_SARD_TEXT =
  "سرد (Sard Novels) منصة عربية لقراءة الروايات وكتابتها، يديرها مطوّر مستقل من مصر. ينشر الكتّاب رواياتهم فصلًا بعد فصل، ويقرؤها القرّاء على الموقع أو في تطبيق أندرويد، مع إمكانية تحميل الفصول وقراءتها بدون إنترنت. النشر مجاني، ويربح الكاتب من هدايا القرّاء واشتراكات الوصول المبكر. للتواصل: support@sardnovels.com";
const ABOUT_SECTIONS = ["ما هو سرد؟", "الأكثر رواجاً الآن", "استكشف حسب النوع", "لماذا تختار منصتنا؟", "عالم من خيالك"];
const GUIDE_SECTIONS = ["ما هي ويكبيديا سرد؟", "أنشئ فئات وعناصر", "خصص وأضف التفاصيل", "هكذا يرى القراء عالمك", "أنت جاهز الآن"];
const RULES = [
  {
    name: "judging-criteria",
    path: "/contests/judging-criteria",
    title: "معايير التحكيم",
    intro: "سيتم تقييم المشاركات من قبل لجنة التحكيم بناءً على المعايير التالية. يرجى مراجعتها بعناية قبل تقديم مشاركتك.",
    items: [
      ["التوافق مع موضوع المسابقة", "يجب أن يتوافق المحتوى مع موضوع المسابقة المحدد. الأعمال التي لا تلتزم بالموضوع لن تكون مؤهلة للتحكيم."],
      ["الأصالة والابتكار", "فقط الروايات الأصلية مؤهلة للمسابقة. يجب أن تكون القصة من تأليف المشارك بالكامل دون أي نسخ أو اقتباس غير مصرح به."],
      ["الحد الأدنى من الكلمات", "يجب أن يكون العمل رواية طويلة ومسلسلة باستمرار، بحد أدنى 80,000 كلمة لأغراض التحكيم. الأعمال التي لا تصل لهذا الحد لن تُقبل."],
    ],
    footer: "تطبق هذه المعايير على جميع مسابقات سرد",
  },
  {
    name: "winning-rules",
    path: "/contests/winning-rules",
    title: "قواعد الفوز",
    intro: "يرجى قراءة قواعد الفوز بعناية لضمان أهليتك للحصول على الجوائز.",
    items: [
      ["الالتزام بإرشادات المحتوى", "يجب أن تلتزم الأعمال الفائزة بإرشادات إنشاء المحتوى الخاصة بسرد. سيتم إلغاء أهلية الجوائز للمشاركات التي تُكتشف مخالفتها."],
      ["حظر الانتحال والكتابة المشتركة", "يُحظر تمامًا الانتحال أو الكتابة المشتركة أو الكتابة الشبحية للمشاركات. في حال اكتشاف أي من هذه المخالفات، سيتم استبعاد المؤلف وجميع أعماله من المسابقة، ولن يتم صرف أي مكافأة."],
      ["آلية تحديد الفائزين", "سيتم تحديد قائمة الفائزين بالتعاون بين فريق التحرير وفريق البرمجة وكتّاب مشهورين، بناءً على بيانات أداء الأعمال وجودة المحتوى وتفاعل القراء وثراء محتوى ويكيبيديا."],
      ["التوقيع الحصري مع سرد", "يجب أن تكون الأعمال الفائزة موقعة حصريًا مع سرد. لا يُسمح بنشر العمل على منصات أخرى."],
      ["صرف الجوائز النقدية", "لضمان تجربة قراءة مُرضية للقراء ومنع تخلي المؤلفين عن أعمالهم في منتصف الطريق، سيتم توزيع الجائزة النقدية للمشاركات الفائزة بعد شهر واحد من إعلان النتائج. ومع ذلك، إذا ظل العمل في حالة توقف لأكثر من أسبوع خلال هذه الفترة، سيتم مصادرة أي جائزة نقدية معلقة."],
    ],
    footer: "تطبق هذه القواعد على جميع مسابقات سرد",
  },
  {
    name: "important-notes",
    path: "/contests/important-notes",
    title: "ملاحظات هامة",
    intro: "يرجى قراءة هذه الملاحظات الهامة والشروط والأحكام قبل المشاركة في المسابقة.",
    items: [
      ["مراقبة المشاركات", "سيقوم المحررون بمراقبة الأعمال التي دخلت المسابقة بنجاح. في حال اكتشاف أي مخالفات، تحتفظ المنصة بالحق في إزالتها وإلغاء حقوق مشاركة المؤلف."],
      ["عدد الكلمات عند التسجيل", "لا يوجد حد أدنى لعدد الكلمات عند التسجيل في المسابقة. يجب استيفاء المتطلبات الأساسية لإنشاء كتاب جديد فقط. سيتم مراجعة عدد الكلمات والمتطلبات الأخرى في يوم انتهاء فترة التقديم."],
    ],
    warning: ["تنبيه", "أي مخالفة لهذه الشروط قد تؤدي إلى استبعادك من المسابقة ومصادرة أي جوائز مستحقة. يرجى الالتزام بجميع القواعد والإرشادات."],
    footer: "تطبق هذه الملاحظات على جميع مسابقات سرد",
  },
];

/**
 * Each state the backend gives (fixtures/contests.js COMPETITIONS): the status pill, whether «شارك الآن» shows, the
 * line instead of it, the hero's count and prize line, the schedule row marked «الآن», and the entries (none, with the
 * words that fit the state) and winners. A closed competition (judging, ended) promises nothing: no «لا مشاركين بعد», no
 * «اربح حتى», no «لا مشاركات بعد», no «الآن» on an old results date, no «تُعلن النتائج في» a day that has passed.
 */
const STATES = [
  { key: "upcoming", pill: "قريبًا", join: false, note: /^باب المشاركة يُفتح في 25 ديسمبر 2025\.$/, facts: ["لا مشاركين بعد", "اربح حتى"], now: null, entries: 0, empty: "لا مشاركات بعد" },
  { key: "open", pill: "المشاركة مفتوحة", join: true, note: null, facts: ["26 مشاركًا", "اربح حتى"], now: "فترة المشاركة", entries: ENTRIES.length },
  { key: "paused", pill: "المشاركة مفتوحة", join: false, note: /^المشاركة في هذه المسابقة غير مفتوحة الآن\.$/, facts: ["26 مشاركًا", "اربح حتى"], now: "فترة المشاركة", entries: ENTRIES.length },
  { key: "judging", pill: "قيد التحكيم", join: false, note: /^انتهت فترة المشاركة، والمشاركات قيد التحكيم\. تُعلن النتائج قريبًا\.$/, facts: ["26 مشاركًا"], now: "فترة التحكيم", entries: ENTRIES.length },
  { key: "judgingAhead", pill: "قيد التحكيم", join: false, note: /^انتهت فترة المشاركة، والمشاركات قيد التحكيم\. تُعلن النتائج في 15 مارس \d{4}\.$/, facts: ["26 مشاركًا"], now: "فترة التحكيم", entries: ENTRIES.length },
  { key: "judgingEmpty", pill: "قيد التحكيم", join: false, note: /^انتهت فترة المشاركة، ولم يشارك فيها أحد\.$/, facts: null, now: "فترة التحكيم", entries: 0, empty: "لم يشارك أحد في هذه المسابقة" },
  { key: "ended", pill: "انتهت", join: false, note: /^انتهت المسابقة، ولم يشارك فيها أحد\.$/, facts: null, now: null, entries: 0, empty: "لم يشارك أحد في هذه المسابقة" },
  { key: "endedWinners", pill: "انتهت", join: false, note: /^انتهت المسابقة، وأُعلنت نتائجها\.$/, facts: ["26 مشاركًا"], now: null, entries: ENTRIES.length, winners: 3 },
];

// ---------------------------------------------------------------------------------------------------------------------
// C4, C5, C7, C8, C12 in the four variants.

for (const variant of VARIANTS) {
  test.describe(`about and contests at ${variant.name}`, () => {
    test.use(contextOptions(variant));

    test("/about: a guest — the h1, every section, real links, clean", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/about");
      await settle(page);
      await expectStructure(page, variant, "اكتشف عالماً من الإبداع");
      const main = page.locator("main");
      expect(await main.locator("h2").allTextContents()).toEqual(ABOUT_SECTIONS);
      await expect(main.getByText("اقرأ واكتب وشارك قصصك المفضلة مع ملايين القراء حول العالم", { exact: true })).toBeVisible();
      await expect(main.getByRole("link", { name: "ابدأ القراءة الآن" })).toHaveAttribute("href", "/");
      await expect(main.getByRole("link", { name: "إنشاء حساب مجاني" })).toHaveAttribute("href", "/register");
      // What Sard is, word for word, with its two links.
      const sard = page.getByRole("region", { name: "ما هو سرد؟" });
      expect((await sard.locator("p").allTextContents()).join(" ")).toBe(ABOUT_SARD_TEXT);
      await expect(sard.getByRole("link", { name: "تطبيق أندرويد", exact: true })).toHaveAttribute("href", "/android");
      const mail = sard.getByRole("link", { name: "support@sardnovels.com", exact: true });
      await expect(mail).toHaveAttribute("href", "mailto:support@sardnovels.com");
      await expect(mail).toHaveAttribute("dir", "ltr");
      // The trending shelf: novels as real links, «عرض المزيد» to the home page.
      const trending = page.getByRole("region", { name: "الأكثر رواجاً الآن" });
      const novels = await hrefs(trending.locator('a[href^="/novel/"]'));
      expect(novels.length).toBe(8);
      await expect(trending.getByRole("link", { name: "عرض المزيد" })).toHaveAttribute("href", "/");
      // Every genre a link to its page; search.
      const genres = await hrefs(page.getByRole("region", { name: "استكشف حسب النوع" }).locator('a[href^="/genre/"]'));
      expect(genres.length).toBeGreaterThanOrEqual(8);
      await expect(main.getByRole("link", { name: "ابحث عن روايتك" })).toHaveAttribute("href", "/search");
      // The call to write: sign-up for a guest, the writer pages.
      await expect(main.getByRole("link", { name: "ابدأ الكتابة الآن" })).toHaveAttribute("href", "/register");
      await expect(main.getByRole("link", { name: "مميزات الكتّاب" })).toHaveAttribute("href", "/authorsbenefits");
      // The line linking Sard's official accounts, word for word as the worker's /about (SEO S6).
      const follow = main.locator("p").filter({ hasText: "تابع سرد على" });
      await expect(follow).toHaveText("تابع سرد على فيسبوك وإنستغرام وتيك توك.");
      for (const account of SOCIAL_ACCOUNTS) {
        const link = follow.getByRole("link", { name: account.name, exact: true });
        await expect(link).toHaveAttribute("href", account.url);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "me noopener");
      }
      // The illustration is decoration with a caption.
      const figure = main.locator("figure");
      await expect(figure.locator(':scope > [aria-hidden="true"]')).toHaveCount(1);
      await expect(figure.locator("figcaption")).toHaveText("مثال: تعليقات القرّاء على فقرة من فصل");
      await shoot(page, `6b-about-${variant.name}`);
      expectClean(guard);
    });

    test("/metwekpeida: the h1, four steps and the call, on the standard layout, clean", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/metwekpeida");
      await settle(page);
      await expectStructure(page, variant, "مرحباً بك في ويكبيديا سرد");
      await expect(page.locator('[data-shell="header"]')).toBeVisible();
      await expect(page.locator('[data-shell="footer"]')).toBeVisible();
      await expect(page.locator(".scroll-snap-container")).toHaveCount(0);
      const main = page.locator("main");
      expect(await main.locator("h2").allTextContents()).toEqual(GUIDE_SECTIONS);
      await expect(main.getByText("ابدع موسوعة روايتك وأحيِ عالمك الخاص", { exact: true })).toBeVisible();
      await expect(main.getByRole("link", { name: "ابدأ الدليل" })).toHaveAttribute("href", "#section-1");
      await expect(main.getByRole("link", { name: "ابدأ استكشاف ويكبيديا" })).toHaveAttribute("href", "/dashboard/works");
      // Videos: muted, looping, with controls and a name; pictures sized.
      for (const video of await main.locator("video").all()) {
        await expect(video).toHaveAttribute("controls", "");
        expect(await video.evaluate((element) => element.muted && element.loop)).toBe(true);
        await expect(video).toHaveAttribute("aria-label", /.+/);
      }
      await expect(main.locator("video")).toHaveCount(2);
      for (const img of await main.locator("img").all()) {
        await expect(img).toHaveAttribute("width", /\d+/);
        await expect(img).toHaveAttribute("height", /\d+/);
      }
      // No Markazi, copper or brown left.
      const fonts = await main.evaluate((element) =>
        [...element.querySelectorAll("*")].map((node) => getComputedStyle(node).fontFamily).filter((font) => /markazi/i.test(font))
      );
      expect(fonts).toEqual([]);
      await shoot(page, `6b-metwekpeida-${variant.name}`);
      expectClean(guard);
    });

    for (const state of STATES) {
      test(`${CONTEST}: ${state.key} — a guest sees the state as the API gives it`, async ({ page, baseURL }) => {
        const { guard } = await prepare(page, baseURL, { competition: state.key });
        await open(page, CONTEST);
        await settle(page);
        await expectStructure(page, variant, NAME);
        const main = page.locator("main");
        const hero = main.locator("section").first();
        await expect(hero.getByText(state.pill, { exact: true })).toBeVisible();
        await expect(hero.getByText(TAGLINE, { exact: true })).toBeVisible();
        await expect(hero.getByRole("button", { name: "شارك الآن" })).toHaveCount(state.join ? 1 : 0);
        if (state.note) await expect(hero.getByText(state.note)).toBeVisible();
        // The count and the prize to win, only where they still mean something.
        const facts = hero.locator("p.text-label-lg");
        if (state.facts) {
          await expect(facts).toHaveCount(1);
          await expect(facts.locator("span")).toHaveText(state.facts.map((fact) => new RegExp(`^${fact}`)));
        } else {
          await expect(facts).toHaveCount(0);
        }
        if (!["upcoming", "open", "paused"].includes(state.key)) {
          for (const promise of ["اربح حتى", "لا مشاركين بعد", "لا مشاركات بعد", "حين يشارك الكتّاب"]) {
            await expect(main).not.toContainText(promise);
          }
        }
        await expect(hero.getByRole("link", { name: "المزيد من التفاصيل" })).toHaveAttribute("href", "#details");
        // The schedule marks the phase happening now, or none before it opens.
        const now = main.locator('li[aria-current="step"]');
        if (state.now) {
          await expect(now).toHaveCount(1);
          await expect(now).toContainText(state.now);
          await expect(now).toContainText("الآن");
        } else {
          await expect(now).toHaveCount(0);
        }
        // Prizes «$40 / $35 / $25», no medal colours; the entry rules; the three rules pages.
        await expect(main.getByRole("region", { name: "الجوائز" }).getByText("\u2066$40\u2069", { exact: true })).toBeVisible();
        await expect(main.getByText("10 فصول منشورة على الأقل")).toBeVisible();
        await expect(main.getByText("عمر الرواية لا يتجاوز 20 يومًا")).toBeVisible();
        expect(await hrefs(main.getByRole("navigation", { name: "قواعد المسابقات" }).getByRole("link"))).toEqual([
          "/contests/judging-criteria",
          "/contests/winning-rules",
          "/contests/important-notes",
        ]);
        // The four ideas, as before.
        expect(await main.locator("h3").allTextContents()).toEqual(
          expect.arrayContaining(["المرتزق العائد", "أعتقد اني اغش", "تعويذة واحدة", "همسات لا يسمعها أحد"])
        );
        // The entries (the ranking) or none yet; the winners once finalized.
        const entries = page.getByRole("region", { name: "المشاركات" });
        if (state.entries) {
          const links = await hrefs(entries.locator('ol a[href^="/novel/"]'));
          expect(links.length).toBe(20);
          expect(links[0]).toBe(`/novel/${ENTRIES[0].novelSlug}`);
          // Each row's author links to her profile, outside the novel's link; the stats are named once.
          const authors = await hrefs(entries.locator('ol a[href^="/profile/"]'));
          expect(authors.length).toBe(20);
          expect(authors[0]).toBe(`/profile/${ENTRIES[0].author.userName}`);
          await expect(entries.locator("ol a a")).toHaveCount(0);
          await expect(entries.getByText("مشاهدات المسابقة منذ الانضمام")).toBeVisible();
          await expect(entries.getByRole("radiogroup", { name: "ترتيب المشاركات" })).toBeVisible();
          await expect(entries.getByRole("button", { name: "عرض المزيد" })).toBeVisible();
        } else {
          await expect(entries.getByText(state.empty, { exact: true })).toBeVisible();
          await expect(entries.getByText("حين يشارك الكتّاب برواياتهم تظهر هنا.")).toHaveCount(state.empty === "لا مشاركات بعد" ? 1 : 0);
          await expect(entries.getByRole("button", { name: "كن أول مشارك!" })).toHaveCount(0);
          // Nothing to order.
          await expect(entries.getByRole("radiogroup")).toHaveCount(0);
        }
        const winners = page.getByRole("region", { name: "الفائزون" });
        await expect(winners).toHaveCount(state.winners ? 1 : 0);
        if (state.winners) {
          expect((await hrefs(winners.locator('a[href^="/novel/"]'))).length).toBe(state.winners);
          expect(await hrefs(winners.locator('a[href^="/profile/"]'))).toEqual(
            ENTRIES.slice(0, 3).map((entry) => `/profile/${entry.author.userName}`)
          );
          await expect(winners.getByText("الجائزة", { exact: true })).toBeVisible();
        }
        await shoot(page, `6b-contest-${state.key}-${variant.name}`);
        expectClean(guard);
      });
    }

    for (const rules of RULES) {
      test(`${rules.path}: the owner's text, word for word, on the text template`, async ({ page, baseURL }) => {
        const { guard } = await prepare(page, baseURL);
        await open(page, rules.path);
        await settle(page);
        await expectStructure(page, variant, rules.title);
        const article = page.locator("main article");
        await expect(article.locator("header p")).toHaveText(rules.intro);
        await expect(article.locator("ol > li h2")).toHaveText(rules.items.map(([title]) => title));
        await expect(article.locator("ol > li h2 + p")).toHaveText(rules.items.map(([, text]) => text));
        if (rules.warning) {
          const note = article.getByRole("note", { name: rules.warning[0] });
          await expect(note).toContainText(rules.warning[1]);
        }
        await expect(article.locator(":scope > p").last()).toHaveText(rules.footer);
        // The column is the reading width; the back button; the three pages, this one marked.
        expect(await article.evaluate((element) => element.getBoundingClientRect().width)).toBeLessThanOrEqual(720);
        await expect(page.locator("main").getByRole("button", { name: "العودة" })).toBeVisible();
        const nav = page.getByRole("navigation", { name: "قواعد المسابقات" });
        await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute("href", rules.path);
        await shoot(page, `6b-rules-${rules.name}-${variant.name}`);
        expectClean(guard);
      });
    }
  });
}

// Spot checks at the two widths in between (C4).
for (const width of [768, 1024]) {
  test.describe(`about and contests at ${width}`, () => {
    test.use(contextOptions({ width, height: 900, theme: width === 768 ? "light" : "dark" }));
    for (const [name, path, title, overrides] of [
      ["about", "/about", "اكتشف عالماً من الإبداع"],
      ["metwekpeida", "/metwekpeida", "مرحباً بك في ويكبيديا سرد"],
      ["contest-open", CONTEST, NAME, { competition: "open" }],
      ["rules-winning-rules", "/contests/winning-rules", "قواعد الفوز"],
    ]) {
      test(`${name}: one h1, no horizontal scroll, clean`, async ({ page, baseURL }) => {
        const { guard } = await prepare(page, baseURL, overrides);
        await open(page, path);
        await settle(page);
        expect(await expectOneH1(page)).toBe(title);
        await expectNoHorizontalScroll(page);
        await shoot(page, `6b-${name}-${width}`);
        expectClean(guard);
      });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The competition page: members, joining, the entries.

test.describe("joining a competition", () => {
  for (const variant of [VARIANTS[0], VARIANTS[3]]) {
    test.describe(`at ${variant.name}`, () => {
      test.use(contextOptions(variant));

      test("a member joins with one of her novels: one request, the sheet says so, the page refreshes", async ({
        page,
        context,
        baseURL,
      }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL, { competition: "open", mine: [] });
        await open(page, CONTEST);
        await expect(page.getByRole("region", { name: "مشاركاتي في هذه المسابقة" })).toHaveCount(0);
        await page.getByRole("button", { name: "شارك الآن" }).click();
        const sheet = page.getByRole("dialog", { name: "الانضمام للمسابقة" });
        await expect(sheet).toBeVisible();
        await expect(sheet.getByText(NAME, { exact: true })).toBeVisible();
        // Her two eligible novels as radios, the one already in listed apart; the button waits for a choice.
        await expect(sheet.getByRole("radio")).toHaveCount(2);
        await expect(sheet.getByText("روايات مشاركة بالفعل")).toBeVisible();
        await expect(sheet.getByText(ELIGIBLE[2].title)).toBeVisible();
        await expect(sheet.getByText("اختر رواية لتنضم بها.")).toBeVisible();
        const submit = sheet.getByRole("button", { name: "انضم للمسابقة" });
        await expect(submit).toBeDisabled();
        await animationsDone(sheet);
        await screenshot(page, `6b-join-sheet-${variant.name}`, { fullPage: false });
        if (variant.width < 600) expect(await smallTargets(page, { root: "dialog[open]" }), "sheet touch targets").toEqual([]);

        await sheet.getByRole("radio", { name: new RegExp(ELIGIBLE[1].title) }).check();
        await expect(submit).toBeEnabled();
        const before = state.requests.length;
        await submit.click();
        await expect(sheet.getByText("تم الانضمام للمسابقة بنجاح!")).toBeVisible();
        await expect(sheet.getByText("نتمنى لك حظاً موفقاً في المسابقة")).toBeVisible();
        expect(state.writes).toEqual([`POST /api/competition/${COMPETITION_ID}/join ${JSON.stringify({ novelId: ELIGIBLE[1].id })}`]);
        // The competition's queries on screen are asked again: itself, its entries, her participations and novels.
        await expect
          .poll(() => state.requests.slice(before).map((request) => request.split("?")[0]).sort())
          .toEqual(
            expect.arrayContaining([
              "/api/competition/im-special",
              "/api/competition/my-participations",
              `/api/competition/${COMPETITION_ID}/my-eligible-novels`,
              `/api/competition/${COMPETITION_ID}/novels`,
            ])
          );
        await animationsDone(sheet);
        await screenshot(page, `6b-join-success-${variant.name}`, { fullPage: false });
        await sheet.getByRole("button", { name: "إغلاق" }).last().click();
        await expect(sheet).toBeHidden();
        await expect(page.getByRole("button", { name: "شارك الآن" })).toBeFocused();
        expectClean(guard);
      });

      test("a refused join shows the API's Arabic message and keeps the sheet open", async ({ page, context, baseURL }) => {
        await signIn(context, baseURL);
        const { guard, state } = await prepare(page, baseURL, { competition: "open", refuse: "NotEnoughPublishedChapters" });
        await open(page, CONTEST);
        await page.getByRole("button", { name: "شارك الآن" }).click();
        const sheet = page.getByRole("dialog", { name: "الانضمام للمسابقة" });
        await sheet.getByRole("radio").first().check();
        await sheet.getByRole("button", { name: "انضم للمسابقة" }).click();
        const alert = sheet.getByRole("alert");
        await expect(alert).toHaveText(REFUSALS.NotEnoughPublishedChapters);
        await expect(sheet).toBeVisible();
        await expect(sheet.getByRole("button", { name: "انضم للمسابقة" })).toBeEnabled();
        expect(state.writes).toHaveLength(1);
        await screenshot(page, `6b-join-refused-${variant.name}`, { fullPage: false });
        // Choosing again clears it.
        await sheet.getByRole("radio").nth(1).check();
        await expect(alert).toHaveCount(0);
        expectCleanBut(guard, [403]);
      });
    });
  }

  test.describe("at 390", () => {
    test.use(contextOptions({ width: 390, height: 844, theme: "dark" }));

    test("a double press sends one join (dblclick, and two clicks in one frame)", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, { competition: "open", joinDelay: 800 });
      await open(page, CONTEST);
      await page.getByRole("button", { name: "شارك الآن" }).click();
      const sheet = page.getByRole("dialog", { name: "الانضمام للمسابقة" });
      await sheet.getByRole("radio").first().check();
      const submit = sheet.getByRole("button", { name: "انضم للمسابقة" });
      await submit.dblclick();
      await expect(submit).toHaveAttribute("aria-busy", "true");
      await expect(sheet.getByText("تم الانضمام للمسابقة بنجاح!")).toBeVisible();
      expect(state.writes).toHaveLength(1);

      // Again, with two clicks dispatched in the same task (before React can re-render the button as busy).
      await page.reload();
      await expect(h1(page)).toBeVisible();
      await page.getByRole("button", { name: "شارك الآن" }).click();
      await sheet.getByRole("radio").first().check();
      await sheet.getByRole("button", { name: "انضم للمسابقة" }).evaluate((button) => {
        button.click();
        button.click();
      });
      await expect(sheet.getByText("تم الانضمام للمسابقة بنجاح!")).toBeVisible();
      expect(state.writes).toHaveLength(2);
      expectClean(guard);
    });

    test("a guest is asked to sign in before joining", async ({ page, baseURL }) => {
      const { guard, state } = await prepare(page, baseURL, { competition: "open" });
      await open(page, CONTEST);
      await page.getByRole("button", { name: "شارك الآن" }).click();
      const sheet = page.getByRole("dialog", { name: "يجب تسجيل الدخول" });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByText(/^للمشاركة في المسابقة، سجّل الدخول/)).toBeVisible();
      await expect(sheet.getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute("href", "/login");
      expect(state.requests.filter((request) => request.includes("my-eligible-novels"))).toEqual([]);
      await animationsDone(sheet);
      await screenshot(page, "6b-join-guest-390-dark", { fullPage: false });
      expectClean(guard);
    });

    test("a guest who signs in from the join sheet comes back to the competition", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL, { competition: "open" });
      // Signing in is a write: answered here, never sent anywhere.
      const logins = [];
      await page.route("https://api-sareed.runasp.net/api/identity/Login", (route) => {
        logins.push(route.request().method());
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accessToken: "visual-token" }) });
      });
      await open(page, CONTEST);
      await page.getByRole("button", { name: "شارك الآن" }).click();
      await page.getByRole("dialog", { name: "يجب تسجيل الدخول" }).getByRole("link", { name: "تسجيل الدخول" }).click();
      await expect(page).toHaveURL(/\/login$/);
      const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")));
      expect(saved.path).toBe(CONTEST);
      await page.locator("#loginCardinality").fill("reader@example.com");
      await page.locator("#password").fill("secret123");
      await page.locator('form button[type="submit"]').click();
      await expect(page).toHaveURL(new RegExp(`${CONTEST}$`));
      await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
      expect(logins).toEqual(["POST"]);
      expect(guard.errors).toEqual([]);
    });

    test("the wiki guide's sign-in sheet remembers the studio", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL);
      await open(page, "/metwekpeida");
      await page.getByRole("link", { name: "ابدأ استكشاف ويكبيديا" }).click();
      const sheet = page.getByRole("dialog", { name: "يجب تسجيل الدخول" });
      await expect(sheet.getByText(/^للوصول إلى أدوات الكاتب، سجّل الدخول/)).toBeVisible();
      await sheet.getByRole("link", { name: "إنشاء حساب جديد" }).click();
      await expect(page).toHaveURL(/\/register$/);
      const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("sard-return-path")));
      expect(saved.path).toBe("/dashboard/works");
      expectClean(guard);
    });

    test("her entries in this competition; none eligible; all already in", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard } = await prepare(page, baseURL, {
        competition: "open",
        eligible: [{ ...ELIGIBLE[2] }],
      });
      await open(page, CONTEST);
      const mine = page.getByRole("region", { name: "مشاركاتي في هذه المسابقة" });
      await expect(mine.locator("li")).toHaveCount(1);
      expect(await hrefs(mine.getByRole("link", { name: ELIGIBLE[2].title }))).toEqual([`/novel/${ELIGIBLE[2].slug}`]);
      await expect(mine).toContainText("1,640");
      await expect(mine).toContainText("3,750");
      await expect(mine.getByText("* المشاهدات تُحسب من تاريخ انضمامك للمسابقة")).toBeVisible();
      await shoot(page, "6b-contest-member-joined-390-dark");
      await screenshot(page, "6b-contest-member-entries-390-dark", { locator: mine, margin: 8 });
      await page.getByRole("button", { name: "شارك الآن" }).click();
      const sheet = page.getByRole("dialog", { name: "الانضمام للمسابقة" });
      await expect(sheet.getByText("أنت مشارك بالفعل")).toBeVisible();
      await expect(sheet.getByRole("button", { name: "انضم للمسابقة" })).toHaveCount(0);
      await screenshot(page, "6b-join-all-joined-390-dark", { fullPage: false });
      expectClean(guard);
    });

    test("no eligible novel says why; a failed list says so with a retry", async ({ page, context, baseURL }) => {
      await signIn(context, baseURL);
      const { guard, state } = await prepare(page, baseURL, { competition: "open", eligible: [], fail: new Set(["eligible"]) });
      await open(page, CONTEST);
      await page.getByRole("button", { name: "شارك الآن" }).click();
      const sheet = page.getByRole("dialog", { name: "الانضمام للمسابقة" });
      await expect(sheet.getByRole("alert")).toContainText("تعذّر تحميل رواياتك المؤهلة");
      state.fail.delete("eligible");
      await sheet.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(sheet.getByText("لا توجد روايات مؤهلة")).toBeVisible();
      await expect(sheet.getByRole("button", { name: "انضم للمسابقة" })).toHaveCount(0);
      expectCleanBut(guard, [503]);
    });

    test("the newest order is a cover grid of links; «عرض المزيد» brings the second page", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL, { competition: "open" });
      await open(page, CONTEST);
      const entries = page.getByRole("region", { name: "المشاركات" });
      await expect(entries.getByText("26 مشاركة")).toBeVisible();
      await entries.getByRole("radio", { name: "الأحدث" }).click();
      const grid = entries.getByRole("list", { name: "المشاركات، الأحدث أولاً" });
      await expect(grid.locator("li")).toHaveCount(20);
      await expect(grid.locator('a[href^="/novel/"]').first()).toBeVisible();
      await entries.getByRole("button", { name: "عرض المزيد" }).click();
      await expect(grid.locator("li")).toHaveCount(26);
      await expect(entries.getByRole("button", { name: "عرض المزيد" })).toHaveCount(0);
      await settle(page);
      await shoot(page, "6b-contest-newest-390-dark");
      // Back to the ranking: its own pages, ranks by weight in a 32 column.
      await entries.getByRole("radio", { name: "الأكثر نقاطاً" }).click();
      const ranking = entries.getByRole("list", { name: "المشاركات، الأكثر نقاطاً أولاً" });
      await expect(ranking.locator("li")).toHaveCount(20);
      await expect(ranking.locator("li").first()).toContainText("المرتبة 1");
      expectClean(guard);
    });

    test("failures say so with a retry: the entries, and the competition itself; a missing one says so", async ({
      page,
      baseURL,
    }) => {
      const { guard, state } = await prepare(page, baseURL, { competition: "open", fail: new Set(["novels"]) });
      await open(page, CONTEST);
      const entries = page.getByRole("region", { name: "المشاركات" });
      await expect(entries.getByRole("alert")).toContainText("تعذّر تحميل المشاركات");
      await expect(entries.getByText("لا مشاركات بعد")).toHaveCount(0);
      state.fail.delete("novels");
      await entries.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(entries.locator('ol a[href^="/novel/"]')).toHaveCount(20);

      state.fail.add("competition");
      await page.reload();
      await expect(page.locator("main").getByRole("alert")).toContainText("تعذّر تحميل المسابقة");
      await expect(h1(page)).toHaveCount(1);
      await screenshot(page, "6b-contest-error-390-dark", { fullPage: false });
      state.fail.delete("competition");
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();
      await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();

      state.notFound = true;
      await page.reload();
      // (Its title and noindex are react-helmet-async's, which the dev server drops: checked on a build.)
      await expect(page.getByRole("heading", { level: 1, name: "المسابقة غير موجودة" })).toBeVisible();
      await expect(h1(page)).toHaveCount(1);
      await screenshot(page, "6b-contest-not-found-390-dark", { fullPage: false });
      // Expected failures (503 and 404 answers) are logged by the browser; nothing else is.
      expectCleanBut(guard, [503, 404]);
    });

    test("a production-like competition whose image link has expired shows the trophy art", async ({ page, baseURL }) => {
      const { guard } = await prepare(page, baseURL, { competition: "ended" });
      await page.route("https://images.test/competitions/**", (route) => route.fulfill({ status: 404, body: "" }));
      await open(page, CONTEST);
      await expect(page.getByRole("img", { name: `صورة مسابقة ${NAME}` })).toBeVisible();
      await expect(page.locator('main img[src*="competitions"]')).toHaveCount(0);
      expectCleanBut(guard, [404]);
    });
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The novel's old leaderboard address.

test.describe("the novel's leaderboard address", () => {
  test.use(contextOptions({ width: 390, height: 844, theme: "light" }));

  test("opens the novel's supporters (ranked rows linking to profiles), replacing the history entry", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    const slug = "3f9a2-ظل-الأمير-الأخير";
    await page.goto("/about");
    await expect(h1(page)).toBeVisible();
    await page.goto(`/novel/${encodeURIComponent(slug)}/leaderboard`);
    await expect(page).toHaveURL(new RegExp(`/novel/${encodeURIComponent(slug)}/supporters$`));
    await expect(page.getByRole("heading", { level: 1, name: /لوحة الداعمين/ })).toBeVisible();
    const profiles = await hrefs(page.locator('main ol a[href^="/profile/"]'));
    expect(profiles.length).toBeGreaterThan(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
    expectClean(guard);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// C10 keyboard, C11 reduced motion.

test.describe("keyboard and motion", () => {
  test.use(contextOptions({ width: 1440, height: 900, theme: "light" }));

  test("the join sheet by keyboard: open, choose with the arrows, Escape returns focus; the order by arrows", async ({
    page,
    context,
    baseURL,
  }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { competition: "open", mine: [] });
    await open(page, CONTEST);
    const join = page.getByRole("button", { name: "شارك الآن" });
    await join.focus();
    await expect(join).toBeFocused();
    expect(await join.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "الانضمام للمسابقة" });
    await expect(sheet).toBeVisible();
    await expect.poll(() => focused(page)).toMatchObject({ inDialog: true });
    // Focus starts on the first radio; the arrows choose.
    await expect(sheet.getByRole("radio").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(sheet.getByRole("radio").nth(1)).toBeChecked();
    // Tab stays in the sheet.
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press("Tab");
      expect((await focused(page)).inDialog).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(join).toBeFocused();

    // The order of the entries is a radio group: the arrows move it (in RTL the left arrow goes to the next).
    const order = page.getByRole("radiogroup", { name: "ترتيب المشاركات" });
    await order.getByRole("radio", { name: "الأكثر نقاطاً" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(order.getByRole("radio", { name: "الأحدث" })).toBeChecked();
    await expect(order.getByRole("radio", { name: "الأحدث" })).toBeFocused();
    await expect(page.getByRole("list", { name: "المشاركات، الأحدث أولاً" })).toBeVisible();

    // «المزيد من التفاصيل» moves to the schedule.
    await page.getByRole("link", { name: "المزيد من التفاصيل" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#details$/);
    expectClean(guard);
  });

  test("joining by keyboard keeps the focus in the sheet: on «إغلاق» after success, on the button after a refusal", async ({
    page,
    context,
    baseURL,
  }) => {
    await signIn(context, baseURL);
    const { guard, state } = await prepare(page, baseURL, { competition: "open", mine: [], joinDelay: 400 });
    await open(page, CONTEST);
    await page.getByRole("button", { name: "شارك الآن" }).focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "الانضمام للمسابقة" });
    await expect(sheet.getByRole("radio").first()).toBeFocused();
    await page.keyboard.press("Space");
    await expect(sheet.getByRole("radio").first()).toBeChecked();

    // A refusal: the button keeps the focus while the request runs (aria-disabled, not disabled) and after it.
    state.refuse = "CompetitionClosed";
    const submit = sheet.getByRole("button", { name: "انضم للمسابقة" });
    await submit.focus();
    await page.keyboard.press("Enter");
    await expect(submit).toHaveAttribute("aria-disabled", "true");
    await expect(submit).toBeFocused();
    await expect(sheet.getByRole("alert")).toHaveText(REFUSALS.CompetitionClosed);
    await expect(submit).toBeFocused();
    await expect(submit).not.toHaveAttribute("aria-disabled", "true");
    await screenshot(page, "6b-join-refused-focus-1440-light", { fullPage: false });
    await page.keyboard.press("Tab");
    expect((await focused(page)).inDialog).toBe(true);

    // A success: «إغلاق» takes the focus; Enter closes the sheet and the focus returns to «شارك الآن».
    state.refuse = null;
    await submit.focus();
    await page.keyboard.press("Enter");
    await expect(sheet.getByText("تم الانضمام للمسابقة بنجاح!")).toBeVisible();
    const close = sheet.getByRole("button", { name: "إغلاق" }).last();
    await expect(close).toBeFocused();
    expect(await close.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    await animationsDone(sheet);
    await screenshot(page, "6b-join-success-focus-1440-light", { fullPage: false });
    await page.keyboard.press("Tab");
    expect((await focused(page)).inDialog).toBe(true);
    await close.focus();
    await page.keyboard.press("Enter");
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: "شارك الآن" })).toBeFocused();
    expect(state.writes).toHaveLength(2);
    expectCleanBut(guard, [403]);
  });

  test("tab order on /about and /metwekpeida follows the page, focus always visible", async ({ page, baseURL }) => {
    const { guard } = await prepare(page, baseURL);
    for (const [path, first] of [
      ["/about", "ابدأ القراءة الآن"],
      ["/metwekpeida", "ابدأ الدليل"],
    ]) {
      await open(page, path);
      const target = page.locator("main").getByRole("link", { name: first });
      for (let i = 0; i < 40; i += 1) {
        await page.keyboard.press("Tab");
        if (await target.evaluate((element) => element === document.activeElement)) break;
      }
      await expect(target).toBeFocused();
      expect(await target.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    }
    expectClean(guard);
  });

  test("reduced motion: no autoplaying video, no running animations on the pages or in the sheet", async ({
    page,
    context,
    baseURL,
  }) => {
    await signIn(context, baseURL);
    const { guard } = await prepare(page, baseURL, { competition: "open" }, { reducedMotion: "reduce" });
    await open(page, "/metwekpeida");
    for (const video of await page.locator("main video").all()) {
      expect(await video.evaluate((element) => ({ autoplay: element.autoplay, paused: element.paused }))).toEqual({
        autoplay: false,
        paused: true,
      });
    }
    const long = () =>
      page.evaluate(() =>
        document
          .getAnimations()
          .filter((animation) => animation.playState === "running")
          .map((animation) => animation.effect?.getComputedTiming?.().duration)
          .filter((duration) => duration > 20 || duration === Infinity)
      );
    expect(await long()).toEqual([]);
    for (const path of ["/about", CONTEST]) {
      await open(page, path);
      expect(await long(), path).toEqual([]);
    }
    await page.getByRole("button", { name: "شارك الآن" }).click();
    await expect(page.getByRole("dialog", { name: "الانضمام للمسابقة" })).toBeVisible();
    expect(await long()).toEqual([]);
    expectClean(guard);
  });
});
