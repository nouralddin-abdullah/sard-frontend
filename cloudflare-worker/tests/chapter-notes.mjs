// P2-2 (SEO S5): chapter title tags without the novel's stored status, and chapter descriptions that skip the author's
// notes line by line. The fixtures are the openings of seven live chapters whose descriptions started with a note on
// 2026-12-15 (fixtures/chapter-openings.json; writers' names and accounts replaced by placeholders): the description
// must start with the story's first words, and the title with the chapter and the novel's displayed name.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chapterDescription, chapterPageTitle, chapterTexts, displayNovelTitle } from "../../src/utils/seo.js";

const OPENINGS = JSON.parse(readFileSync(new URL("./fixtures/chapter-openings.json", import.meta.url), "utf8"));

// Where each live chapter's story starts (its first words as plain text).
const STORY_STARTS = {
  "08ef5/74377923": "الحراس صوتهم هم عله ويردون يسكتونها",
  "af5bc/a2dfa849": "حسنًا كان محرجًا أن تسقط أمامه بهذا الشكل المخزي",
  "af5bc/feedf55d": "ها هي منذ دقائق طويلة تقف أمامه",
  "6949f/5809f180": "ترتدي شمس العباءة السوداء الفضاضة",
  "e7ae7/d98b78d6": "الأعين اتسعت بصدمة والقلوب ازدادت دقاتها",
  "68472/0b015e32": "كان قلب ادهم يضرب بقوة في صدره",
  "a8520/da1c55ee": "كان يجلس كعادته في الغرفة المجاورة للمسجد",
};

test("the seven live chapters that opened with a note: the description starts with the story", () => {
  assert.equal(OPENINGS.length, 7);
  for (const opening of OPENINGS) {
    const novel = { title: opening.novelTitle };
    const description = chapterDescription({ novel, title: opening.chapterTitle, position: 3, texts: chapterTexts(opening.paragraphs) });
    const name = displayNovelTitle(opening.novelTitle);
    const lead = `${opening.chapterTitle.replace(/\s+/g, " ").trim()} من رواية ${name}: `;
    assert.ok(description.startsWith(lead), `${opening.chapter}: ${description}`);
    assert.ok(description.slice(lead.length).startsWith(STORY_STARTS[opening.chapter]), `${opening.chapter}: ${description}`);
    assert.ok(description.length <= 160, description);
  }
});

test("chapter title tags name the novel as search results show it: no stored status", () => {
  const cases = [
    ["الفصل التاسع عشر", "ديجور الهوى/ كاملة", "الفصل التاسع عشر - ديجور الهوى | سرد"],
    ["البارت الحادي عشر", "روح ملاكي ( جاري تعديل السرد )", "البارت الحادي عشر - روح ملاكي | سرد"],
    ["كوميك الفصل العاشر", "لعنة الفراعنة  (قيد التعديل )", "كوميك الفصل العاشر - لعنة الفراعنة | سرد"],
    ["الخامس عشر", "ما بين الألف وكوز الذرة (مكتملة )", "الخامس عشر - ما بين الألف وكوز الذرة | سرد"],
    ["(١١) أميرة مشكى حية ؟!", 'مملكة سفيد " أول الآثمين"', '(١١) أميرة مشكى حية ؟! - مملكة سفيد "أول الآثمين" | سرد'],
    // A series name in brackets is the title, not a status; the chapter's own title stays as written.
    ["Part 1", "فراعنة الالفينات (لعنة الفراعنة ٣)", "Part 1 - فراعنة الالفينات (لعنة الفراعنة ٣) | سرد"],
    // A title that is only a status keeps it (displayNovelTitle's fallback).
    ["فصل", "( مكتملة )", "فصل - (مكتملة) | سرد"],
  ];
  for (const [chapter, novel, expected] of cases) {
    assert.equal(chapterPageTitle({ chapter: { title: chapter }, novel: { title: novel } }), expected);
  }
});

const novel = { title: "ظل الأمير الأخير", summary: "ملخص الرواية." };
const describe = (texts, title = "الفصل الأول") => chapterDescription({ novel, title, position: 1, texts });
const story = (description) => description.replace(/^.*? من رواية ظل الأمير الأخير: /, "");

test("notes are judged line by line in a long paragraph, as a whole in a short one", () => {
  // A long paragraph that holds a note and the story: the story's lines stay.
  const scene = "كانت الشمس تغيب خلف التلال حين وصل الغريب إلى القرية الصغيرة، يحمل حقيبة قديمة وعصا من خشب الزيتون. ";
  const texts = chapterTexts([{ orderIndex: 0, content: `<p>متنسوش التصويت<br>${scene.repeat(3).trim()}</p>` }]);
  assert.deepEqual(texts, [`متنسوش التصويت\n${scene.repeat(3).trim()}`]);
  assert.ok(story(describe(texts)).startsWith("كانت الشمس تغيب خلف التلال"), describe(texts));
  // A short paragraph that is a note as a whole: every line of it, though only the first has a note's words.
  const tale = "فكر معايا شوية كده: هتعمل ايه لو عرفت في يوم أن أجدادك عايشين بينا حالياً؟";
  const greeting = "اولا السلام عليكم جميعا<br>ثانيا كل سنة وانتم طيبين<br>ثالثا قربوا كده شوية عشان عندنا ميعاد مع الضحكة الحلوة";
  assert.equal(story(describe(chapterTexts([{ orderIndex: 0, content: greeting }, { orderIndex: 1, content: tale }]))), tale);
  // An account alone on its line, and a short line in another script, before the story.
  assert.equal(story(describe(["حسابي الانستا", "writer_account", "..", "开始吧", tale])), tale);
  assert.equal(story(describe(["@writer.name", tale])), tale);
});

test("the notes the audit found: prayers, Quran quotes, accounts, sponsored posts, hashtags, the chapter's own title", () => {
  const tale = "فتحت سلمى النافذة ونظرت طويلاً إلى الشارع الفارغ، ثم عادت إلى مكتبها لتكمل الرسالة.";
  const notes = [
    "صلوا على النبي",
    "إنَّ الصَّلَاةَ علىٰ النَّبيِّ تِجَارَةٌ",
    "صَلِّ عليهِ بِكُلِّ يومٍ",
    "حتى تفوز بمثلها عشرات ﷺ",
    "۞ وَبَشِّرِ الصَّابِرِين ۞",
    "﴿ إِنَّ مَعَ الْعُسْرِ يُسْرًا ﴾",
    "اذكروا الله",
    "تواصل انستگرام writer_account",
    "حسابي على انستجرام",
    "فصل اعلان ممول نزل امبارح",
    "#مقتبسة",
    "الفصل الثالث من #ظل_الأمير_الأخير",
    "متنسوش الفوت والكومنت",
    "الفصل الأول",
  ];
  for (const note of notes) {
    assert.equal(story(describe([note, tale])), tale, note);
  }
  // A first line that repeats the chapter's title, with its own spacing and bars.
  assert.equal(story(describe(["السابع عشر | وأُحكمت المصيدة |", tale], "السابع عشر |وأُحكمت المصيدة |")), tale);
});

test("an epigraph or a verse between notes gives way to the story that follows the last note", () => {
  const tale = "مشى الحارس في الممر الطويل وهو يعد الأبواب واحداً بعد آخر، حتى توقف عند الباب الأخير.";
  // A quote, then a prayer, then a separator: the story is after them.
  assert.equal(story(describe(["قراءة ممتعة", '"من وسائل الطمأنينة أن الله معك"', "صلوا على نبي الرحمة", "_____", tale])), tale);
  // Quotes each tagged #مقتبسة, as some chapters open.
  assert.equal(story(describe(["أرى بك شيئاً مختلفاً عن البقية\n#مقتبسة", "ضائع بيني وبيني\n#مقتبسة", "____", tale])), tale);
});

test("story text stays story: words a story says, short lines and separators inside the story", () => {
  const first = "وصلوا على الموعد تماماً، وجلسوا ينتظرون.";
  const second = "حصل عليه أخيراً بعد سنوات من البحث في المدن البعيدة والقرى المنسية.";
  // «وصلوا على» and «حصل عليه» are not «صلوا على» and «صل عليه»; «يفوت» is not «فوت»; «ملايكة» is not «لايك».
  assert.equal(story(describe([first, second])), `${first} ${second}`);
  assert.equal(story(describe(["الوقت يفوت بسرعة يا ملايكة البيت", second])), `الوقت يفوت بسرعة يا ملايكة البيت ${second}`);
  // English words that hold «vote» or «insta» are story too (a few novels on Sard are in English).
  const english = "In an instant the devoted crew turned the ship toward the storm, and nobody said a word for a long time.";
  assert.equal(chapterDescription({ novel: { title: "Ship" }, title: "One", position: 1, texts: [english, english] }).startsWith(`One من رواية Ship: ${english}`), true);
  // A greeting in the story's dialogue, after it started, stays (it is a weak note: skipped only before the story).
  assert.equal(story(describe(["دخل أحمد الغرفة.", "- السلام عليكم", second])), `دخل أحمد الغرفة. - السلام عليكم ${second}`);
  // A separator inside the story is skipped, the story around it kept.
  assert.equal(story(describe(["عدلت الابكوت وأنا أمشي بابتسامة.", "..", "قاطع أفكاري صوت بنية مريضة."])), "عدلت الابكوت وأنا أمشي بابتسامة. قاطع أفكاري صوت بنية مريضة.");
  // Once the story has run 200 letters, a note after it belongs to the chapter.
  const long = "كانت المدينة نائمة تحت المطر الخفيف، والشوارع خالية إلا من قطة تبحث عن مأوى. ".repeat(4);
  assert.ok(story(describe([long, "صلوا على النبي", second])).startsWith("كانت المدينة نائمة تحت المطر الخفيف"));
  // A long paragraph is story even when it has a prayer in it.
  const prayer = `صلوا على النبي، قالها الشيخ وهو يفتح الباب للمصلين ${"ثم جلس صامتاً ينظر إلى المحراب طويلاً ".repeat(6)}`;
  assert.ok(story(describe([prayer])).startsWith("صلوا على النبي، قالها الشيخ"));
});
