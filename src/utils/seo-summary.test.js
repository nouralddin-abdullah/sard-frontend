// Unit tests for summaryText and novelDescription (src/utils/seo.js, shared by the novel page and the SEO worker): the
// Markdown and hashtags authors type into summaries stay out of the descriptions (SEO S5). npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chapterDescription, novelDescription, summaryText } from "./seo.js";

test("Markdown headings and emphasis go, their words stay", () => {
  assert.equal(
    summaryText("# ألم أكن بضابطة الجحيم؟\r\n\r\n**التصنيف:** فانتازيا، غموض.\r\nفي عالمٍ اعتاد الخوف"),
    "ألم أكن بضابطة الجحيم؟ التصنيف: فانتازيا، غموض. في عالمٍ اعتاد الخوف"
  );
  assert.equal(summaryText("## ملخص رواية «ثمن المبادئ»\nفي عالمٍ تتصارع فيه المبادئ"), "ملخص رواية «ثمن المبادئ» في عالمٍ تتصارع فيه المبادئ");
  assert.equal(summaryText("عاش **سيف** يحب ابنة عمه __سيليا__ بصمت، *ولم* يقل شيئاً."), "عاش سيف يحب ابنة عمه سيليا بصمت، ولم يقل شيئاً.");
  // A lone «*» or «_» in a sentence, a number or a name stays as written.
  assert.equal(summaryText("الفصل 3 * 2 من قصة ali_99 وحساب Hajar__26"), "الفصل 3 * 2 من قصة ali_99 وحساب Hajar__26");
  // A rule of underscores or stars between two sentences goes.
  assert.equal(summaryText("نهاية الجزء الأول ______ بداية الثاني ***"), "نهاية الجزء الأول بداية الثاني");
});

test("tag lists of hashtags go; a lone hashtag in a sentence keeps its words", () => {
  assert.equal(
    summaryText("يخافها.\r\n#سفينة_الفكر #رواية #روايات\r\n\r\n1. #أدب_المقاومة\r\n\r\n2. #الكتابة_تقاوم\r\n:\r\n"),
    "يخافها."
  );
  assert.equal(summaryText("قصة من #جنون_العقلاء عن الحب."), "قصة من جنون العقلاء عن الحب.");
  assert.equal(summaryText("نهاية القصة #رعب #غموض"), "نهاية القصة");
});

test("lines of dots or dashes, list markers and HTML go", () => {
  assert.equal(summaryText("..............................."), "");
  assert.equal(summaryText("<p>حكاية حب</p><p>- في مدينة</p><p>---</p>"), "حكاية حب في مدينة");
  assert.equal(summaryText("&quot;اقتباس&quot; &amp; نص"), '"اقتباس" & نص');
  assert.equal(summaryText(null), "");
});

test("novel and chapter descriptions read the cleaned summary", () => {
  const novel = { title: "رسل التطهير", status: "Completed", summary: "**رسل التطهير**\nبعد أن يفقد محرر صحفي ابنيه في حادث تحطم طائرة مأساوي، تبدأ تراوده أحلام مقلقة." };
  const description = novelDescription(novel, { free: true });
  assert.ok(description.startsWith("رسل التطهير بعد أن يفقد محرر صحفي ابنيه"), description);
  assert.equal(description.includes("*"), false);
  // A summary that is only hashtags is no summary: the reading sentence alone.
  assert.equal(
    novelDescription({ title: "قلب واحد", status: "Ongoing", summary: "#حب #دراما" }),
    "اقرأ رواية قلب واحد على سرد، أو حمّلها في التطبيق لتقرأها بدون إنترنت."
  );
  // A chapter without a story to quote falls back to the summary, cleaned the same way; a locked one never does.
  const chapter = { novel: { title: "قلب واحد", summary: "# البداية\n**حب** قديم." }, title: "الفصل 9", position: 9, texts: [] };
  assert.equal(chapterDescription(chapter), "الفصل 9 من رواية قلب واحد على سرد. البداية حب قديم.");
  assert.equal(
    chapterDescription({ ...chapter, locked: true }),
    "الفصل 9 من رواية قلب واحد: فصل ضمن الوصول المبكر على سرد. اشترك مرة واحدة لتقرأه مع بقية الفصول المقفلة، والفصول الأولى مجانية."
  );
});
