// P1-3, P2-2, P2-3 and P2-6 (docs/seo/audit-actions.md): novel and chapter titles and descriptions from the shared
// helpers in src/utils/seo.js (the app uses the same ones), the download question on novel pages, noindex for novels
// without chapters and chapters without text, and links to the author's other novels and to similar ones.
import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAPTER_MIN_LETTERS,
  chapterDescription,
  chapterTexts,
  isThinChapter,
  novelDescription,
  novelDownloadFaq,
  novelTitle,
} from "../../src/utils/seo.js";
import { NOVELS, SITE, call, canonical, fakeApi, jsonLd, meta, novelUrl, title } from "./helpers/fake-api.mjs";

test("novel title tags: the name as typed, «كاملة» only when complete, «قراءة وتحميل» when it fits, never pdf", () => {
  assert.equal(novelTitle({ title: "خارج ارادتى", status: "Completed" }), "رواية خارج ارادتى كاملة - قراءة وتحميل | سرد");
  // The author wrote «مكتملة» into the title: the name says it already, no second «كاملة».
  assert.equal(novelTitle({ title: "شيخ في محراب قلبي ( مكتملة )", status: "Ongoing" }), "رواية شيخ في محراب قلبي ( مكتملة ) - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "يوميات طبيب نفسي - مكتملة", status: "Ongoing" }), "رواية يوميات طبيب نفسي - مكتملة - قراءة وتحميل | سرد");
  // Not a status: «كاملة» inside the name, an editing note.
  assert.equal(novelTitle({ title: "كاملة الأوصاف", status: "Ongoing" }), "رواية كاملة الأوصاف - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "لعنة الفراعنة (قيد التعديل)", status: "Ongoing" }), "رواية لعنة الفراعنة (قيد التعديل) - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "رواية خارج ارادتى", status: "completed" }), "رواية خارج ارادتى كاملة - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "ديجور الهوى/ كاملة", status: 1 }), "رواية ديجور الهوى/ كاملة - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "ديجور الهوى/كاملة", status: 1 }), "رواية ديجور الهوى/كاملة - قراءة وتحميل | سرد");
  // Too long for «قراءة وتحميل»: the title stays whole.
  assert.equal(
    novelTitle({ title: "أحفاد اليخاندرو ( ابواب الجحيم التسعة)", status: "Ongoing" }),
    "رواية أحفاد اليخاندرو ( ابواب الجحيم التسعة) | سرد"
  );
  // Longer still: our words go one by one, never the name's.
  const words = (count) => Array.from({ length: count }, () => "كلمة").join(" ");
  assert.equal(novelTitle({ title: words(8), status: "Completed" }), `رواية ${words(8)} كاملة | سرد`);
  assert.equal(novelTitle({ title: words(9), status: "Completed" }), `رواية ${words(9)} | سرد`);
  assert.equal(novelTitle({ title: words(10), status: "Completed" }), `${words(10)} | سرد`);
  const long = "حكاية طويلة جداً عن مدينة بعيدة وأناس كثيرين لا يعرفون بعضهم أبداً";
  assert.equal(novelTitle({ title: long, status: "Completed" }), `${long} | سرد`);
  for (const novel of Object.values(NOVELS)) {
    const t = novelTitle(novel);
    assert.ok(t.length <= 60 && !/pdf/i.test(t) && t.startsWith(`رواية ${novel.title}`), t);
  }
  // Never «رواية رواية» and never a second «كاملة», a title that is only a status included.
  assert.equal(novelTitle({ title: "رواية (مكتملة)", status: "Ongoing" }), "رواية (مكتملة) - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "( مكتملة )", status: "Completed" }), "رواية ( مكتملة ) - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "رواية( سراع على  المبادئ )", status: "Ongoing" }), "رواية( سراع على  المبادئ ) - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "روايات الرعب", status: "Ongoing" }), "رواية روايات الرعب - قراءة وتحميل | سرد");
  assert.equal(novelTitle({ title: "رواية حب", status: "Completed" }), "رواية حب كاملة - قراءة وتحميل | سرد");
  assert.equal(novelDownloadFaq({ title: "رواية (مكتملة)", status: "Completed" }).question, "هل يمكن تحميل رواية (مكتملة) pdf؟");
  // No writer in any title, description or answer (the account shown is often the uploader's).
  const novel = { title: "قلب واحد", status: "Completed", author: { displayName: "كاتب هـ" }, summary: "حب." };
  for (const text of [novelTitle(novel), novelDescription(novel, { free: true }), novelDownloadFaq(novel).answer,
    chapterDescription({ novel, title: "فصل", position: 1, texts: ["نص الفصل الأول من القصة."] })]) {
    assert.equal(/بقلم|كاتب هـ/.test(text), false, text);
  }
});

test("novel descriptions name both intents honestly and stay within 160 characters", () => {
  const novel = { title: "مدينة الضباب (مكتملة)", status: "Completed", author: { displayName: "♡ 𝓛𝓪𝔂𝓪𝓵𝓲 ♡" }, summary: "<p>حكاية حب</p> في مدينة لا ينقشع عنها الضباب. ".repeat(6) };
  // A real summary leads; the reading and download sentence for this novel closes it.
  const free = novelDescription(novel, { free: true });
  assert.ok(free.startsWith("حكاية حب في مدينة لا ينقشع عنها الضباب."), free);
  assert.ok(free.endsWith("… اقرأها كاملة مجاناً على سرد أو حمّلها في التطبيق."), free);
  assert.ok(free.length <= 160, free);
  assert.equal(free.includes("<p>"), false);
  // A summary too short to lead follows the full sentence. Not free and not complete: neither word.
  const plain = novelDescription({ title: "قلب واحد", status: "Ongoing", summary: "حب." });
  assert.equal(plain, "اقرأ رواية قلب واحد على سرد، أو حمّلها في التطبيق لتقرأها بدون إنترنت. حب.");
  const none = novelDescription({ title: "قلب واحد", status: "Ongoing" });
  assert.equal(none, "اقرأ رواية قلب واحد على سرد، أو حمّلها في التطبيق لتقرأها بدون إنترنت.");
});

test("the download question has an honest answer that matches the novel's status", () => {
  const ongoing = novelDownloadFaq({ title: "ممالك النار", status: "Ongoing" }, { free: true });
  assert.equal(ongoing.question, "هل يمكن تحميل رواية ممالك النار pdf؟");
  assert.equal(ongoing.answer, "لا يوفّر سرد ملفات pdf، لكن يمكنك قراءة رواية ممالك النار مجاناً ومتابعة فصولها الجديدة على موقع سرد، وتحميلها في تطبيق سرد لأندرويد لتقرأها بدون إنترنت.");
  assert.ok(ongoing.answer.includes(ongoing.appLinkText));
  const complete = novelDownloadFaq({ title: "مدينة الضباب (مكتملة)", status: "Completed" });
  assert.equal(complete.answer, "لا يوفّر سرد ملفات pdf، لكن يمكنك قراءة رواية مدينة الضباب (مكتملة) على موقع سرد، وتحميلها في تطبيق سرد لأندرويد لتقرأها بدون إنترنت.");
});

test("chapter descriptions skip the author's notes and start with the story", () => {
  const novel = { title: "جنون العقلاء", author: { displayName: "نورالدين" }, summary: "ملخص الرواية." };
  const texts = ["#جنون_العقلاء", "الكاتبة : ساره جعفر", "متنساش قبل القراءة تعمل تصويت 🌸🌸", "مساء الخير اتمنى تكونوا بخير ❤️", "..",
    "اسفة على التأخير والله أنا بره البيت", "__&&&", "Part 1", "جنون العقلاء",
    "عدلت الابكوت واني امشي ببتسامه، اخذت نفس مرتاحه من هم ثقيل على كتوفي.", "..", "قاطع افكاري صوت بنيه مريضه."];
  assert.equal(
    chapterDescription({ novel, title: "Part 1", position: 2, texts }),
    "Part 1 من رواية جنون العقلاء: عدلت الابكوت واني امشي ببتسامه، اخذت نفس مرتاحه من هم ثقيل على كتوفي. قاطع افكاري صوت بنيه مريضه."
  );
  // A long first paragraph is story even when it has a greeting in it.
  const greeting = `مرحبا يا سارة، قالها وهو يغلق الباب خلفه ${"ثم جلس صامتاً ينظر إلى النافذة طويلاً ".repeat(6)}`;
  assert.ok(chapterDescription({ novel, title: "الفصل الأول", position: 1, texts: [greeting] }).startsWith("الفصل الأول من رواية جنون العقلاء: مرحبا يا سارة"));
  // A title without letters: the chapter's position.
  assert.ok(chapterDescription({ novel, title: ".", position: 43, texts: [".."] }).startsWith("الفصل 43 من رواية جنون العقلاء على سرد. ملخص الرواية."));
  // Only notes: the novel's summary, nothing of the chapter (SEO S5: notes and sign-offs can name the writer).
  assert.equal(chapterDescription({ novel, title: "إعلان", position: 1, texts: ["لا تنسوا التصويت"] }), "إعلان من رواية جنون العقلاء على سرد. ملخص الرواية.");
  assert.ok(chapterDescription({ novel, title: "طويل", position: 1, texts: ["كلمة ".repeat(100)] }).length <= 160);
});

test("the longest names allowed (70 characters) in the worker's pages: whole in the title tags, no words of ours but the site's name", async () => {
  const name = "حكاية الأميرة التي عبرت صحراء الظلال السبع بحثا عن مدينة لا يذكرها أحد";
  const chapter = "الفصل الثالث والعشرون: حين انطفأت مصابيح المدينة وعاد الغريب إلى بيتها";
  assert.deepEqual([name.length, chapter.length], [70, 70]);
  const id = "70c4a000-0000-4000-8000-000000000001";
  const paragraphs = [{ orderIndex: 0, content: "كان المطر يهطل على المدينة القديمة حين فتح سالم الباب للمرة الأخيرة، ولم يكن يعرف ما ينتظره." }];
  for (const status of ["Ongoing", "Completed"]) {
    const novel = { ...NOVELS.fantasy, title: name, status, chapters: [{ id, title: chapter, paragraphs }] };
    const api = fakeApi([novel]);
    try {
      const page = await (await call(novelUrl(novel))).text();
      assert.equal(title(page), `${name} | سرد`);
      assert.equal(title(page), novelTitle(novel));
      assert.equal(meta(page, "og:title"), name);
      const read = await (await call(novelUrl(novel, id))).text();
      assert.equal(title(read), `${chapter} - ${name} | سرد`);
      // Both names still fit in the description, so every chapter's is its own.
      const description = meta(read, "description");
      assert.ok(description.startsWith(`${chapter} من رواية ${name}:`) && description.length <= 160, description);
    } finally { api.restore(); }
  }
});

test("a locked chapter's description is its own: the novel, the chapter and early access, never the novel's summary or its text", async () => {
  const novel = { title: "جنون العقلاء", author: { displayName: "نورالدين" }, summary: "ملخص الرواية." };
  const locked = (title, position, extra) => chapterDescription({ novel: { ...novel, ...extra }, title, position, texts: ["سر"], locked: true });
  assert.equal(
    locked("الفصل 9", 9),
    "الفصل 9 من رواية جنون العقلاء: فصل ضمن الوصول المبكر على سرد. اشتراك واحد يفتح فصول الرواية المقفلة كلها."
  );
  // A title without letters: the chapter's position, so two of them differ.
  assert.ok(locked(".", 43).startsWith("الفصل 43 من رواية جنون العقلاء: فصل ضمن الوصول المبكر"));
  assert.notEqual(locked(".", 43), locked(".", 44));
  // Too long for both sentences: the first alone, whole. Longer still: the names are cut, not what the page is.
  const long = "عنوان فصل طويل يحكي ما سيحدث في هذا الفصل من أوله إلى آخره وما بعده";
  assert.equal(locked(long, 12), `${long} من رواية جنون العقلاء: فصل ضمن الوصول المبكر على سرد.`);
  const longer = locked(`${long} ${long}`, 12, { title: "ملحمة سفينة الفكر" });
  assert.ok(longer.length <= 160 && longer.endsWith("…: فصل ضمن الوصول المبكر على سرد."), longer);

  // On the worker's page: every locked chapter its own, none the novel's, still indexable and in the sitemap.
  const ids = [1, 2, 3].map((n) => `10ced000-0000-4000-8000-00000000000${n}`);
  const site = {
    ...NOVELS.fantasy,
    chapters: ids.map((id, i) => ({ id, title: `الفصل ${i + 1}`, isLocked: i > 0, paragraphs: i ? [] : [{ orderIndex: 0, content: "كان المطر يهطل على المدينة القديمة حين فتح سالم الباب للمرة الأخيرة." }] })),
  };
  const api = fakeApi([site]);
  try {
    const novelText = meta(await (await call(novelUrl(site))).text(), "description");
    const sitemap = await (await call("/sitemap.xml")).text();
    const seen = new Set([novelText]);
    for (const [i, id] of ids.entries()) {
      const response = await call(novelUrl(site, id));
      const html = await response.text();
      const description = meta(html, "description");
      assert.equal(seen.has(description), false, description);
      seen.add(description);
      assert.equal(meta(html, "og:description"), description);
      if (i > 0) assert.equal(description, chapterDescription({ novel: site, title: `الفصل ${i + 1}`, position: i + 1, locked: true }));
      assert.equal(response.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
      assert.ok(sitemap.includes(`/chapter/${id}</loc>`));
    }
  } finally { api.restore(); }
});

test("chapter text counts every paragraph kind a reader sees; under 50 letters is thin", () => {
  const texts = chapterTexts([
    { orderIndex: 2, contentType: "image", content: "https://img/x.webp", caption: "خريطة المملكة" },
    { orderIndex: 0, contentType: "center", content: "<p>الجزء الأول</p>" },
    { orderIndex: 1, contentType: "break", content: "***" },
    { orderIndex: 3, contentType: "quote", content: "<p>&quot;اقتباس&quot; &amp; نص</p>" },
    { orderIndex: 4, content: "نص عادي" },
  ]);
  assert.deepEqual(texts, ["الجزء الأول", "خريطة المملكة", '"اقتباس" & نص', "نص عادي"]);
  assert.equal(CHAPTER_MIN_LETTERS, 50);
  assert.equal(isThinChapter([".."]), true);
  assert.equal(isThinChapter([]), true);
  assert.equal(isThinChapter(["الصيــــــاد"]), true);
  assert.equal(isThinChapter(["ب".repeat(49)]), true);
  assert.equal(isThinChapter(["ب".repeat(25), "ت".repeat(25)]), false);
});

test("a novel page has the new title and description, the download answer, and links to other novels", async () => {
  const api = fakeApi(Object.values(NOVELS));
  const { revolution, sameAuthor, fantasy, mystery, romance, empty } = NOVELS;
  try {
    const response = await call(novelUrl(revolution));
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(title(html), "رواية ثورة في العالم المظلم - قراءة وتحميل | سرد");
    assert.equal(meta(html, "description"), novelDescription(revolution, { free: true }));
    assert.equal(meta(html, "og:title"), "ثورة في العالم المظلم");
    // The visible byline stays as the app shows it; titles, descriptions and the answer name no writer.
    assert.equal(/بقلم أوريل/.test(meta(html, "description") + title(html)), false);
    assert.equal(canonical(html), `${SITE}${novelUrl(revolution)}`);
    assert.equal(response.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    assert.ok(html.includes("<p>الحالة: مستمرة</p>"));

    const faq = novelDownloadFaq(revolution, { free: true });
    assert.ok(html.includes(`<h2>${faq.question.replace(/"/g, "&quot;")}</h2>`));
    assert.ok(html.includes('وتحميلها في <a href="/android">تطبيق سرد لأندرويد</a> لتقرأها بدون إنترنت.'));
    assert.equal(jsonLd(html).some((block) => block["@type"] === "FAQPage"), false);

    const section = (heading) => html.match(new RegExp(`<h2>${heading}</h2>\\s*<ul>([\\s\\S]*?)</ul>`))?.[1] ?? "";
    const links = (part) => [...part.matchAll(/href="([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));
    // The same author's other novel (user names compared without case).
    assert.deepEqual(links(section("روايات أخرى نشرها أوريل")), [`/novel/${sameAuthor.slug}`]);
    assert.equal(html.includes("من أعمال الكاتب"), false);
    // Similar: the main genre (fantasy) first, then the other genres; never the author's own, a novel without chapters,
    // or one that shares no genre.
    assert.deepEqual(links(section("روايات مشابهة")), [`/novel/${fantasy.slug}`, `/novel/${mystery.slug}`]);
    assert.equal(html.includes(encodeURIComponent(empty.slug)), false);
    assert.equal(html.includes(encodeURIComponent(romance.slug)), false);
  } finally { api.restore(); }
});

test("a novel without published chapters stays reachable but is noindex; a complete one says so", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const empty = await call(novelUrl(NOVELS.empty));
    const html = await empty.text();
    assert.equal(empty.status, 200);
    assert.equal(empty.headers.get("X-Robots-Tag"), "noindex, follow");
    assert.ok(html.includes('<meta name="robots" content="noindex, follow">'));
    // No chapter: nothing is free to read yet.
    assert.equal(meta(html, "description").includes("مجاناً"), false);

    const complete = await (await call(novelUrl(NOVELS.sameAuthor))).text();
    assert.equal(title(complete), "رواية مدينة الضباب (مكتملة) - قراءة وتحميل | سرد");
    assert.ok(complete.includes("<p>الحالة: مكتملة</p>"));
    // The author's other novel links back.
    assert.ok(complete.includes(`<a href="${novelUrl(NOVELS.revolution)}">ثورة في العالم المظلم</a>`));
  } finally { api.restore(); }
});

test("chapter pages: the description starts with the story; a chapter without text is noindex, a centered one is not", async () => {
  const api = fakeApi(Object.values(NOVELS));
  const { revolution } = NOVELS;
  const [story, thin, centered] = revolution.chapters;
  try {
    const page = await call(novelUrl(revolution, story.id));
    const html = await page.text();
    assert.equal(page.status, 200);
    assert.equal(meta(html, "description"), "الفصل الأول من رواية ثورة في العالم المظلم: كان المطر يهطل على المدينة القديمة حين فتح سالم الباب للمرة الأخيرة، ولم يكن يعرف أن الرسالة التي في جيبه ستغير كل…");
    assert.equal(page.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    // Prev/next links stay.
    assert.ok(html.includes(`<a rel="next" href="${novelUrl(revolution)}/chapter/${thin.id}">`));

    const empty = await call(novelUrl(revolution, thin.id));
    const emptyHtml = await empty.text();
    assert.equal(empty.status, 200);
    assert.equal(empty.headers.get("X-Robots-Tag"), "noindex, follow");
    assert.ok(meta(emptyHtml, "description").startsWith("الفصل 2 من رواية ثورة في العالم المظلم على سرد."));

    const center = await call(novelUrl(revolution, centered.id));
    assert.equal(center.headers.get("X-Robots-Tag"), "index, follow, max-image-preview:large");
    assert.ok(meta(await center.text(), "description").startsWith("الجزء الثاني من رواية ثورة في العالم المظلم: في صباح اليوم التالي"));
  } finally { api.restore(); }
});

test("the chapter body (PR #53) and chapterTexts read the same paragraphs, so the description and the thin rule match the page", async () => {
  const id = "9a9a9a9a-0000-4000-8000-000000000001";
  const paragraphs = [
    { orderIndex: 3, contentType: "image", content: "https://img.test/map.webp", caption: "خريطة المملكة القديمة" },
    { orderIndex: 0, contentType: "center", content: "<p>الجزء الأول</p>" },
    { orderIndex: 1, contentType: "text", content: "<p>كان الليل طويلاً <strong>والمدينة</strong> صامتة.</p>" },
    { orderIndex: 2, contentType: "break", content: "***" },
    { orderIndex: 4, contentType: "quote", content: "<p>&quot;لا تثق بأحد&quot; قالت العرّافة.</p>" },
    { orderIndex: 5, contentType: "text", content: "" },
  ];
  const novel = { ...NOVELS.fantasy, chapters: [{ id, title: "البداية", paragraphs }] };
  const api = fakeApi([novel]);
  try {
    const html = await (await call(novelUrl(novel, id))).text();
    const article = html.match(/<article>([\s\S]*?)<\/article>/)[1];
    // The chapter's paragraphs (the «من رواية …» line has links, so it isn't matched).
    const body = [...article.matchAll(/<p>([^<]*)<\/p>/g)].map((m) => m[1])
      .map((p) => p.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim());
    assert.deepEqual(body, chapterTexts(paragraphs));
    assert.deepEqual(body, ["الجزء الأول", "كان الليل طويلاً والمدينة صامتة.", "خريطة المملكة القديمة", '"لا تثق بأحد" قالت العرّافة.']);
  } finally { api.restore(); }
});
