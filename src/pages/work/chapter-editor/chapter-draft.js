// The chapter editor's rules (docs/design/page-inventory.md Phase 5B), as the API checks and counts them: plain
// functions, no React and no DOM (chapter-draft.test.js).
//
// - Chapter format v1 (backend #74): the editor sends its HTML; the server keeps the paragraph kinds (text, center,
//   quote, break, image) and drops empty paragraphs. The limits are ChapterTextRules: a title of at most 50 characters,
//   100,000 characters of text a reader sees (formatting doesn't count), 400,000 as sent with its formatting.
// - Words (#77, Application/Chapters/Paragraphs/ChapterWords.cs): a run between whitespace with at least one letter or
//   digit, in any script; tatweel alone isn't one. The visible text (ParagraphText.VisibleText): a paragraph's text with
//   every run of whitespace (a line break included) one space and none at the ends; an image's caption; nothing for a
//   scene break.
// - What a write sends (#75, #77, #88): only what changed. The title and text with the revision they were loaded at
//   (`baseRevision`, so a save from an older copy is refused with 409 and nothing is lost), a status only when the
//   author changes it (a save without one leaves a chapter its schedule has just published as it is), a schedule only
//   when she sets or removes one.

export const TITLE_MAX = 50;
export const TEXT_MAX = 100000;
/** From here on the counts say how much room is left (the app's visibleTextWarning). */
export const TEXT_WARNING = 90000;
export const CONTENT_MAX = 400000;

const TATWEEL = "ـ";
const LETTER_OR_DIGIT = /[\p{L}\p{Nd}]/u;

/** A paragraph's text as the server measures it: every run of whitespace one space, none at the ends. */
export const visibleText = (text) => String(text ?? "").replace(/\s+/gu, " ").trim();

/** The words of a visible text: runs between whitespace holding a letter or a digit (tatweel isn't one). */
export const countWords = (text) => {
  let words = 0;
  for (const run of String(text ?? "").split(/\s+/u)) {
    for (const character of run) {
      if (character !== TATWEEL && LETTER_OR_DIGIT.test(character)) {
        words += 1;
        break;
      }
    }
  }
  return words;
};

/**
 * The chapter's counts from its blocks ({ kind, text } for text, center and quote, with "\n" for a line break inside
 * the paragraph; { kind: "image", caption }; { kind: "break" }): its words and the characters a reader sees.
 */
export const chapterCounts = (blocks = []) => {
  let words = 0;
  let characters = 0;
  for (const block of blocks) {
    if (block.kind === "break") continue;
    const text = visibleText(block.kind === "image" ? block.caption : block.text);
    words += countWords(text);
    characters += text.length;
  }
  return { words, characters };
};

/** Whether the chapter has nothing a reader would see: no words and no picture (a scene break alone is nothing). */
export const isBlank = (blocks = []) =>
  !blocks.some((block) => block.kind === "image" || (block.kind !== "break" && visibleText(block.text) !== ""));

// An empty paragraph as the editor writes it (getHTML): <p></p>, of any kind, or holding only spaces and line breaks.
const EMPTY_PARAGRAPH = /<p(?:\s+data-kind="(?:text|center|quote)")?>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi;

/**
 * The editor's HTML as it is sent: without the empty paragraphs a reader wouldn't see (the server drops them too; the
 * editor keeps one after a picture or a scene break to type in). Pictures and scene breaks stay.
 */
export const cleanContent = (html) => String(html ?? "").replace(EMPTY_PARAGRAPH, "").trim();

/**
 * Why the chapter can't be sent as it is, or null: "titleTooLong" (over 50 characters), "empty" (nothing a reader would
 * see), "textTooLong" (over 100,000 visible characters), "contentTooLarge" (over 400,000 with its formatting).
 */
export const draftProblem = ({ title = "", blocks = [], content = "" }) => {
  if (title.trim().length > TITLE_MAX) return "titleTooLong";
  if (isBlank(blocks)) return "empty";
  if (chapterCounts(blocks).characters > TEXT_MAX) return "textTooLong";
  if (content.length > CONTENT_MAX) return "contentTooLarge";
  return null;
};

/** The intents a write can have: the buttons and menu items of the editor. */
export const INTENTS = ["save", "publish", "unpublish", "schedule", "unschedule"];

/**
 * What a write sends, or null when there is nothing to send (a save with nothing changed).
 *
 * - A new chapter (`isNew`): POST { title, content, status, publishAt? }: «حفظ المسودة» and «جدولة» create a draft
 *   (scheduled with publishAt), «نشر» a published chapter.
 * - A saved one: PATCH with what changed. The title and text (when `textChanged`) go with `baseRevision`; «نشر» adds
 *   status Published, «إلغاء النشر» sends status Draft alone (the text stays unsaved in the editor), «جدولة» publishAt,
 *   «إزالة الموعد» publishAt null alone. A plain save sends no status and no schedule: the chapter keeps both.
 *
 * `checksComments`: the body holds text, so a dry run first says whether the save would delete readers' comments.
 */
export const writeRequest = ({ intent, isNew, textChanged, title, content, revision, publishAt }) => {
  if (isNew) {
    if (intent === "unpublish" || intent === "unschedule") return null;
    const body = { title, content, status: intent === "publish" ? "Published" : "Draft" };
    if (intent === "schedule") body.publishAt = publishAt;
    return { method: "POST", body, checksComments: false };
  }
  const body = {};
  if (textChanged && intent !== "unpublish" && intent !== "unschedule") {
    body.title = title;
    body.content = content;
    if (Number.isInteger(revision)) body.baseRevision = revision;
  }
  if (intent === "publish") body.status = "Published";
  else if (intent === "unpublish") body.status = "Draft";
  else if (intent === "schedule") body.publishAt = publishAt;
  else if (intent === "unschedule") body.publishAt = null;
  if (Object.keys(body).length === 0) return null;
  return { method: "PATCH", body, checksComments: "content" in body };
};

/** "published", "scheduled" (a draft with a publishAt, #77) or "draft". */
export const chapterState = (chapter) => {
  if (String(chapter?.status ?? "").toLowerCase() === "published") return "published";
  return chapter?.publishAt ? "scheduled" : "draft";
};

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** A stored paragraph's words as plain text (its inline HTML without tags; a picture's caption, or «صورة»). */
export const paragraphExcerpt = (paragraph, { max = 60, picture = "صورة" } = {}) => {
  if (!paragraph) return "";
  const kind = String(paragraph.contentType ?? "text").toLowerCase();
  let text;
  if (kind === "image") text = visibleText(paragraph.caption) || picture;
  else if (kind === "break") text = "";
  else {
    text = visibleText(
      String(paragraph.content ?? "")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]*>/g, "")
        .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity])
    );
  }
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
};

/**
 * What a dry run (#75) says a save would delete: the readers' comments it counts (`commentsDeleted`) and the paragraphs
 * holding them that the save removes, each with its excerpt from the chapter as loaded (`paragraphs`), in order.
 */
export const commentsAtRisk = (preview, paragraphs = [], options) => {
  const count = Math.max(0, Number(preview?.commentsDeleted) || 0);
  const byId = new Map((paragraphs ?? []).map((paragraph) => [String(paragraph.id), paragraph]));
  const lost = (Array.isArray(preview?.removed) ? preview.removed : [])
    .filter((item) => (Number(item?.commentsCount) || 0) > 0)
    .map((item) => ({
      id: String(item.paragraphId),
      comments: Number(item.commentsCount),
      excerpt: paragraphExcerpt(byId.get(String(item.paragraphId)), options),
    }));
  return { count, paragraphs: lost };
};

/** All the comments on a chapter as loaded: its paragraphs' counts (the author's chapter has no total). */
export const chapterComments = (paragraphs = []) =>
  (paragraphs ?? []).reduce((sum, paragraph) => sum + (Number(paragraph?.commentsCount) || 0), 0);

/** The chapter as plain text, for «نسخ»: the title, then each block, a blank line between them («* * *» for a break). */
export const plainText = (title, blocks = []) =>
  [
    String(title ?? "").trim(),
    ...blocks.map((block) => {
      if (block.kind === "break") return "* * *";
      if (block.kind === "image") return visibleText(block.caption);
      return String(block.text ?? "").trim();
    }),
  ]
    .filter(Boolean)
    .join("\n\n");

const pad = (number) => String(number).padStart(2, "0");

/** A moment as a datetime-local input's value in the browser's time zone: "2026-12-20T21:00". */
export const toLocalInput = (value) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** A datetime-local value (the browser's time zone) as a Date, or null. */
export const fromLocalInput = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(value ?? ""));
  if (!match) return null;
  const [, year, month, day, hours, minutes] = match.map(Number);
  const date = new Date(year, month - 1, day, hours, minutes);
  return Number.isFinite(date.getTime()) ? date : null;
};

/** The schedule a picker suggests: tomorrow, on the next whole hour. */
export const suggestedSchedule = (now = Date.now()) => {
  const date = new Date(now + 24 * 3600e3);
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
};

/** Why a picked schedule can't be sent, or null: "required" (none), "past" (now or before: the API's PublishAtInPast). */
export const scheduleProblem = (value, now = Date.now()) => {
  const date = fromLocalInput(value);
  if (!date) return "required";
  return date.getTime() <= now ? "past" : null;
};

/**
 * What a failed write means for the editor (the API's codes, backend #75, #77, #80, #88):
 * - "conflict": 409 ChapterChanged, saved elsewhere since it was loaded; nothing was saved (the conflict dialog);
 * - "gone": 404 ChapterNotFound, deleted elsewhere; her text stays and becomes a new chapter's on the next save;
 * - "publishedMeanwhile": a schedule set, moved or removed on a chapter its schedule has just published
 *   (ScheduleRequiresDraft): read it again, as the app does; `textUnsaved` when her text went with it (and so wasn't
 *   saved either, which the page says);
 * - "problem": anything else, said under the toolbar with the API's words; `retry` where sending again can help (no
 *   answer, too many requests, the server's own failure), never for a refusal.
 * `offline`: the browser says it is offline; `hadText`: the body carried her text.
 */
export const failureOutcome = (error, intent, { offline = false, hadText = false } = {}) => {
  const status = error?.status;
  if (status === 409 && error?.code === "ChapterChanged") return { kind: "conflict" };
  if (status === 404 && error?.code === "ChapterNotFound") return { kind: "gone" };
  if ((intent === "schedule" || intent === "unschedule") && error?.code === "ScheduleRequiresDraft") {
    return { kind: "publishedMeanwhile", textUnsaved: hadText };
  }
  return { kind: "problem", retry: offline || !status || status === 429 || status >= 500 };
};

/**
 * Her copy's revision after a write (#75, #77, #88): the answer's when the body carried her text (that text is now the
 * chapter's, at that revision). A write without her text (a status, a schedule) is checked against no revision, and
 * its answer is the chapter's revision as it is now: taking it would make an older copy look current, and her next
 * save would overwrite text saved elsewhere without the 409. So hers stays.
 */
export const revisionAfterWrite = (body, answer, current) =>
  body && "content" in body && Number.isInteger(answer?.revision) ? answer.revision : current;

/** Whether a write without her text found the chapter saved elsewhere since her copy (its answer's revision is newer). */
export const savedElsewhere = (body, answer, current) =>
  Boolean(body) && !("content" in body) && Number.isInteger(answer?.revision) && Number.isInteger(current) && answer.revision > current;

/**
 * The words that say a write went through (studio.editor.*): by what she did and what the chapter was before it ("new",
 * "draft", "scheduled", "published"); a save of a scheduled draft says whether its schedule published it meanwhile
 * (the answer's status, #88).
 */
export const successKey = (intent, was, answerStatus) => {
  switch (intent) {
    case "publish":
      return "published";
    case "unpublish":
      return "unpublished";
    case "schedule":
      return was === "scheduled" ? "scheduleMoved" : "scheduled";
    case "unschedule":
      return "scheduleRemoved";
    default:
      if (was === "new") return "savedNewDraft";
      if (was === "published") return "savedPublished";
      if (was === "scheduled") return String(answerStatus).toLowerCase() === "published" ? "savedAfterPublish" : "savedScheduled";
      return "savedDraft";
  }
};

/**
 * Whether leaving would lose something (the leave guard's question): her text or title differ from the saved copy, or
 * a copy of hers is kept aside on the page.
 */
export const hasUnsaved = ({ textChanged, title = "", savedTitle = "", asides = 0 }) =>
  Boolean(textChanged) || title.trim() !== savedTitle.trim() || asides > 0;

/**
 * The editor's session for the route's chapter (`null` for /new): the same session goes on when the address becomes
 * the chapter it just created (no reload, her text stays); any other chapter, or /new again, starts a new one (`n`, the
 * editor's key). `session` is { chapterId, created, n }.
 */
export const nextSession = (session, chapterId) => {
  if (session.chapterId === chapterId) return session;
  const continues = chapterId !== null && chapterId === session.created;
  return { chapterId, created: continues ? session.created : null, n: continues ? session.n : session.n + 1 };
};

/** A message ended as a sentence (the API's validation messages have no full stop), so the next one reads apart. */
export const asSentence = (message) => {
  const text = String(message ?? "").trim();
  return !text || /[.!؟?…:]$/.test(text) ? text : `${text}.`;
};
