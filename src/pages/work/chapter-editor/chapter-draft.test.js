// Unit tests for src/pages/work/chapter-editor/chapter-draft.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTENT_MAX,
  asSentence,
  TEXT_MAX,
  chapterComments,
  chapterCounts,
  chapterState,
  cleanContent,
  commentsAtRisk,
  countWords,
  draftProblem,
  failureOutcome,
  fromLocalInput,
  hasUnsaved,
  isBlank,
  nextSession,
  paragraphExcerpt,
  plainText,
  revisionAfterWrite,
  savedElsewhere,
  scheduleProblem,
  successKey,
  suggestedSchedule,
  toLocalInput,
  visibleText,
  writeRequest,
} from "./chapter-draft.js";

test("countWords: the backend's examples (ChapterWords.cs, README #77)", () => {
  assert.equal(countWords("قَالَ الرَّجُلُ: «مَرْحَبًا يَا صَدِيقِي!» — ثُمَّ مَضَى ..."), 7);
  assert.equal(countWords("جمـــيل جدًا ـــ"), 2, "tatweel alone isn't a word");
  assert.equal(countWords("عام ٢٠٢٦ أو 2026، بنسبة 15%"), 6, "numbers are words");
  assert.equal(countWords("كلمة واحدة"), 2);
  assert.equal(countWords("سطر\nسطر"), 2, "a line break separates words");
  assert.equal(countWords("— … ؟"), 0, "punctuation alone isn't a word");
  assert.equal(countWords(""), 0);
  assert.equal(countWords(null), 0);
});

test("visibleText: whitespace runs (line breaks, no-break spaces) are one space, none at the ends", () => {
  assert.equal(visibleText("  سطر\nسطر\u00a0 آخر  "), "سطر سطر آخر");
  assert.equal(visibleText(undefined), "");
});

test("chapterCounts: words and visible characters per block; a break counts nothing, a caption counts", () => {
  const blocks = [
    { kind: "text", text: "كان الليل طويلاً\nوالريح تعوي." },
    { kind: "center", text: "بيت" },
    { kind: "break" },
    { kind: "image", src: "https://x/y.webp", caption: "خريطة المدينة" },
    { kind: "image", src: "https://x/z.webp", caption: "" },
    { kind: "text", text: "   " },
  ];
  assert.deepEqual(chapterCounts(blocks), {
    words: 5 + 1 + 2,
    characters: "كان الليل طويلاً والريح تعوي.".length + "بيت".length + "خريطة المدينة".length,
  });
  assert.deepEqual(chapterCounts([]), { words: 0, characters: 0 });
});

test("isBlank: no words and no picture; a scene break alone is blank", () => {
  assert.equal(isBlank([]), true);
  assert.equal(isBlank([{ kind: "text", text: " \n " }, { kind: "break" }]), true);
  assert.equal(isBlank([{ kind: "image", src: "https://x/y.webp", caption: "" }]), false);
  assert.equal(isBlank([{ kind: "quote", text: "رسالة" }]), false);
});

test("cleanContent: empty paragraphs of any kind go; pictures, breaks and text stay", () => {
  const html =
    '<p></p><p>نص</p><p data-kind="center"> </p><p data-kind="quote"><br></p><p>&nbsp;<br>&nbsp;</p>' +
    '<hr class="sard-scene-break"><p data-kind="image"><img src="https://x/y.webp"></p><p></p>';
  assert.equal(cleanContent(html), '<p>نص</p><hr class="sard-scene-break"><p data-kind="image"><img src="https://x/y.webp"></p>');
  assert.equal(cleanContent("<p></p>"), "");
  assert.equal(cleanContent(null), "");
});

test("draftProblem: the title, an empty chapter, the visible limit and the size with formatting", () => {
  const words = [{ kind: "text", text: "نص" }];
  assert.equal(draftProblem({ title: "عنوان", blocks: words, content: "<p>نص</p>" }), null);
  assert.equal(draftProblem({ title: "ع".repeat(51), blocks: words }), "titleTooLong");
  assert.equal(draftProblem({ title: `  ${"ع".repeat(50)}  `, blocks: words }), null, "the title is counted trimmed");
  assert.equal(draftProblem({ title: "", blocks: [{ kind: "break" }] }), "empty");
  assert.equal(draftProblem({ title: "", blocks: [{ kind: "text", text: "ب".repeat(TEXT_MAX + 1) }] }), "textTooLong");
  assert.equal(draftProblem({ title: "", blocks: [{ kind: "text", text: "ب".repeat(TEXT_MAX) }] }), null);
  assert.equal(draftProblem({ title: "", blocks: words, content: "x".repeat(CONTENT_MAX + 1) }), "contentTooLarge");
});

test("writeRequest: a new chapter is created as a draft, published, or scheduled", () => {
  const base = { isNew: true, textChanged: true, title: "الفصل", content: "<p>نص</p>", revision: null };
  assert.deepEqual(writeRequest({ ...base, intent: "save" }), {
    method: "POST",
    body: { title: "الفصل", content: "<p>نص</p>", status: "Draft" },
    checksComments: false,
  });
  assert.equal(writeRequest({ ...base, intent: "publish" }).body.status, "Published");
  assert.deepEqual(writeRequest({ ...base, intent: "schedule", publishAt: "2026-12-20T18:00:00.000Z" }).body, {
    title: "الفصل",
    content: "<p>نص</p>",
    status: "Draft",
    publishAt: "2026-12-20T18:00:00.000Z",
  });
  assert.equal(writeRequest({ ...base, intent: "unpublish" }), null);
});

test("writeRequest: a saved chapter sends only what changed, the text with its revision", () => {
  const base = { isNew: false, title: "الفصل", content: "<p>نص</p>", revision: 7 };
  // A plain save: the text and the revision, never a status or a schedule (they stay as the chapter has them).
  assert.deepEqual(writeRequest({ ...base, intent: "save", textChanged: true }), {
    method: "PATCH",
    body: { title: "الفصل", content: "<p>نص</p>", baseRevision: 7 },
    checksComments: true,
  });
  assert.equal(writeRequest({ ...base, intent: "save", textChanged: false }), null, "nothing changed: nothing sent");
  // Publishing: the status alone, or with the text when it changed.
  assert.deepEqual(writeRequest({ ...base, intent: "publish", textChanged: false }).body, { status: "Published" });
  assert.deepEqual(writeRequest({ ...base, intent: "publish", textChanged: true }).body, {
    title: "الفصل",
    content: "<p>نص</p>",
    baseRevision: 7,
    status: "Published",
  });
  // Unpublishing and removing a schedule never carry the text.
  assert.deepEqual(writeRequest({ ...base, intent: "unpublish", textChanged: true }), {
    method: "PATCH",
    body: { status: "Draft" },
    checksComments: false,
  });
  assert.deepEqual(writeRequest({ ...base, intent: "unschedule", textChanged: true }).body, { publishAt: null });
  // Scheduling: the time, with the text when it changed.
  assert.deepEqual(writeRequest({ ...base, intent: "schedule", textChanged: false, publishAt: "T" }).body, { publishAt: "T" });
  assert.deepEqual(writeRequest({ ...base, intent: "schedule", textChanged: true, publishAt: "T" }).body, {
    title: "الفصل",
    content: "<p>نص</p>",
    baseRevision: 7,
    publishAt: "T",
  });
  // A chapter without a known revision (an old answer): the text goes without one (the API then doesn't check).
  assert.deepEqual(writeRequest({ ...base, revision: null, intent: "save", textChanged: true }).body, {
    title: "الفصل",
    content: "<p>نص</p>",
  });
});

test("chapterState: published, scheduled or draft", () => {
  assert.equal(chapterState({ status: "Published", publishAt: null }), "published");
  assert.equal(chapterState({ status: "published" }), "published");
  assert.equal(chapterState({ status: "Draft", publishAt: "2026-12-20T18:00:00Z" }), "scheduled");
  assert.equal(chapterState({ status: "Draft", publishAt: null }), "draft");
  assert.equal(chapterState(null), "draft");
});

test("paragraphExcerpt: words without tags or entities, a caption, «صورة», cut at the end", () => {
  assert.equal(paragraphExcerpt({ contentType: "text", content: "كان <strong>الليل</strong><br>طويلاً &amp; باردًا" }), "كان الليل طويلاً & باردًا");
  assert.equal(paragraphExcerpt({ contentType: "image", content: "https://x/y.webp", caption: "خريطة" }), "خريطة");
  assert.equal(paragraphExcerpt({ contentType: "image", content: "https://x/y.webp", caption: null }), "صورة");
  assert.equal(paragraphExcerpt({ contentType: "text", content: "ب".repeat(80) }, { max: 10 }), `${"ب".repeat(10)}…`);
  assert.equal(paragraphExcerpt(undefined), "");
});

test("commentsAtRisk: the count, and the paragraphs with comments that the save removes, with their excerpts", () => {
  const paragraphs = [
    { id: "p0", contentType: "text", content: "الفقرة الأولى", commentsCount: 2 },
    { id: "p1", contentType: "text", content: "الفقرة الثانية", commentsCount: 0 },
    { id: "p2", contentType: "quote", content: "رسالة", commentsCount: 1 },
  ];
  const preview = {
    paragraphsRemoved: 3,
    commentsDeleted: 3,
    removed: [
      { paragraphId: "p0", commentsCount: 2 },
      { paragraphId: "p1", commentsCount: 0 },
      { paragraphId: "p2", commentsCount: 1 },
    ],
  };
  assert.deepEqual(commentsAtRisk(preview, paragraphs), {
    count: 3,
    paragraphs: [
      { id: "p0", comments: 2, excerpt: "الفقرة الأولى" },
      { id: "p2", comments: 1, excerpt: "رسالة" },
    ],
  });
  assert.deepEqual(commentsAtRisk({}, paragraphs), { count: 0, paragraphs: [] });
  assert.deepEqual(commentsAtRisk(null), { count: 0, paragraphs: [] });
  assert.equal(chapterComments(paragraphs), 3);
  assert.equal(chapterComments(undefined), 0);
});

test("plainText: the title, then the blocks a blank line apart; «* * *» for a break", () => {
  assert.equal(
    plainText(" الفصل ", [
      { kind: "text", text: "سطر\nسطر" },
      { kind: "break" },
      { kind: "image", caption: "خريطة" },
      { kind: "image", caption: "" },
      { kind: "text", text: "  " },
    ]),
    "الفصل\n\nسطر\nسطر\n\n* * *\n\nخريطة"
  );
});

test("schedule: the picker's local value, the suggestion, and the API's rule (a time to come)", () => {
  const date = new Date(2026, 11, 20, 21, 5);
  assert.equal(toLocalInput(date), "2026-12-20T21:05");
  assert.equal(fromLocalInput("2026-12-20T21:05").getTime(), date.getTime());
  assert.equal(fromLocalInput(""), null);
  assert.equal(toLocalInput("not a date"), "");
  const now = new Date(2026, 11, 14, 10, 30).getTime();
  const suggestion = suggestedSchedule(now);
  assert.equal(suggestion.getTime(), new Date(2026, 11, 15, 11, 0).getTime());
  assert.equal(scheduleProblem("", now), "required");
  assert.equal(scheduleProblem("2026-12-14T10:30", now), "past");
  assert.equal(scheduleProblem("2026-12-14T10:31", now), null);
});

test("failureOutcome: a conflict, a chapter deleted elsewhere, a schedule used meanwhile, or a problem to say", () => {
  assert.deepEqual(failureOutcome({ status: 409, code: "ChapterChanged" }, "save"), { kind: "conflict" });
  assert.deepEqual(failureOutcome({ status: 404, code: "ChapterNotFound" }, "publish"), { kind: "gone" });
  // Its schedule published it meanwhile: read again, on removing the time and on moving it (as the app does).
  assert.deepEqual(failureOutcome({ status: 400, code: "ScheduleRequiresDraft" }, "unschedule"), { kind: "publishedMeanwhile", textUnsaved: false });
  assert.deepEqual(failureOutcome({ status: 400, code: "ScheduleRequiresDraft" }, "schedule"), { kind: "publishedMeanwhile", textUnsaved: false });
  assert.deepEqual(
    failureOutcome({ status: 400, code: "ScheduleRequiresDraft" }, "schedule", { hadText: true }),
    { kind: "publishedMeanwhile", textUnsaved: true },
    "her text went with the time: not saved either"
  );
  assert.deepEqual(failureOutcome({ status: 400, code: "ValidationFailed" }, "save"), { kind: "problem", retry: false });
  assert.deepEqual(failureOutcome({ status: 403, code: "NotOwner" }, "save"), { kind: "problem", retry: false });
  assert.deepEqual(failureOutcome({ status: 500 }, "save"), { kind: "problem", retry: true });
  assert.deepEqual(failureOutcome({ status: 429 }, "save"), { kind: "problem", retry: true });
  assert.deepEqual(failureOutcome(new Error("offline"), "save"), { kind: "problem", retry: true }, "no answer at all");
  assert.deepEqual(failureOutcome({ status: 400 }, "save", { offline: true }), { kind: "problem", retry: true }, "the browser is offline");
});

test("revisionAfterWrite / savedElsewhere: only her text moves her copy's revision; a newer one without it says the chapter changed", () => {
  const text = { title: "t", content: "<p>x</p>", baseRevision: 7 };
  assert.equal(revisionAfterWrite(text, { revision: 8 }, 7), 8, "her text saved: its revision");
  assert.equal(revisionAfterWrite({ status: "Draft" }, { revision: 8 }, 7), 7, "a status alone: hers stays (the phone's text is at 8)");
  assert.equal(revisionAfterWrite({ publishAt: null }, { revision: 9 }, 7), 7);
  assert.equal(revisionAfterWrite(text, {}, 7), 7, "an answer without a revision");
  assert.equal(savedElsewhere({ status: "Published" }, { revision: 8 }, 7), true);
  assert.equal(savedElsewhere({ status: "Published" }, { revision: 7 }, 7), false, "nothing saved elsewhere");
  assert.equal(savedElsewhere(text, { revision: 8 }, 7), false, "her own save moved it");
  assert.equal(savedElsewhere({ publishAt: "T" }, { revision: 8 }, null), false, "no revision to compare");
});

test("successKey: by what she did and what the chapter was", () => {
  assert.equal(successKey("save", "new"), "savedNewDraft");
  assert.equal(successKey("save", "draft"), "savedDraft");
  assert.equal(successKey("save", "published"), "savedPublished");
  assert.equal(successKey("save", "scheduled", "Draft"), "savedScheduled");
  assert.equal(successKey("save", "scheduled", "Published"), "savedAfterPublish", "its schedule published it meanwhile");
  assert.equal(successKey("publish", "new"), "published");
  assert.equal(successKey("unpublish", "published"), "unpublished");
  assert.equal(successKey("schedule", "draft"), "scheduled");
  assert.equal(successKey("schedule", "scheduled"), "scheduleMoved");
  assert.equal(successKey("unschedule", "scheduled"), "scheduleRemoved");
});

test("hasUnsaved (the leave guard): changed text, a changed title (trimmed), or a copy kept aside", () => {
  assert.equal(hasUnsaved({ textChanged: false, title: "الفصل", savedTitle: "الفصل" }), false);
  assert.equal(hasUnsaved({ textChanged: false, title: "الفصل ", savedTitle: "الفصل" }), false, "spaces around aren't a change");
  assert.equal(hasUnsaved({ textChanged: true, title: "الفصل", savedTitle: "الفصل" }), true);
  assert.equal(hasUnsaved({ textChanged: false, title: "عنوان آخر", savedTitle: "الفصل" }), true);
  assert.equal(hasUnsaved({ textChanged: false, title: "", savedTitle: "", asides: 1 }), true, "her copy aside would be lost");
  assert.equal(hasUnsaved({ textChanged: false }), false, "a new chapter left blank");
});

test("nextSession: a created chapter's address goes on in the same editor; any other chapter starts a new one", () => {
  const start = { chapterId: null, created: null, n: 0 };
  assert.equal(nextSession(start, null), start, "the same address: the same session");
  const created = { ...start, created: "c1" };
  assert.deepEqual(nextSession(created, "c1"), { chapterId: "c1", created: "c1", n: 0 }, "new → its own address");
  assert.deepEqual(nextSession({ chapterId: "c1", created: "c1", n: 0 }, "c2"), { chapterId: "c2", created: null, n: 1 });
  assert.deepEqual(nextSession({ chapterId: "c1", created: "c1", n: 0 }, null), { chapterId: null, created: null, n: 1 }, "«فصل جديد» again");
  assert.deepEqual(nextSession(start, "c9"), { chapterId: "c9", created: null, n: 1 }, "another chapter");
  // Deleted elsewhere and saved again: the old address becomes the new chapter's.
  assert.deepEqual(nextSession({ chapterId: "c1", created: "c3", n: 2 }, "c3"), { chapterId: "c3", created: "c3", n: 2 });
});

test("asSentence: the API's message ends with a full stop, once", () => {
  assert.equal(asSentence("يجب ألا يتجاوز نص الفصل 100000 حرف"), "يجب ألا يتجاوز نص الفصل 100000 حرف.");
  assert.equal(asSentence("حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل."), "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل.");
  assert.equal(asSentence("هل أنت متأكد؟"), "هل أنت متأكد؟");
  assert.equal(asSentence("  "), "");
});
