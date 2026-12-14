// Unit tests for src/pages/work/studio/novel-form.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GENRES_MAX,
  createFields,
  detailsChanged,
  emptyValues,
  novelIssues,
  sameGenres,
  serverFieldErrors,
  toggleGenre,
  changedDetails,
  changedFields,
  rebaseDetails,
  valuesOf,
} from "./novel-form.js";

const WORK = {
  id: "w1",
  title: "ظل الأمير",
  summary: "رواية عن أمير يعيش في الظل.",
  status: "Ongoing",
  genresList: [
    { id: 3, name: "Fantasy" },
    { id: 1, name: "Romance" },
  ],
};

test("valuesOf: the work's details; nothing for a missing work", () => {
  assert.deepEqual(valuesOf(WORK), { title: "ظل الأمير", summary: WORK.summary, genreIds: [3, 1], status: "Ongoing" });
  assert.deepEqual(valuesOf(null), { title: "", summary: "", genreIds: [], status: "" });
  // A status the form doesn't offer stays as it is (sent only if she picks another).
  assert.equal(valuesOf({ ...WORK, status: "Hiatus" }).status, "Hiatus");
});

test("sameGenres and detailsChanged: genres as a set, spaces around text are no change", () => {
  assert.equal(sameGenres([1, 3], [3, 1]), true);
  assert.equal(sameGenres([1, 3], [1]), false);
  const saved = valuesOf(WORK);
  assert.equal(detailsChanged({ ...saved, genreIds: [1, 3] }, saved), false);
  assert.equal(detailsChanged({ ...saved, title: " ظل الأمير  " }, saved), false);
  assert.equal(detailsChanged({ ...saved, title: "ظل الملك" }, saved), true);
  assert.equal(detailsChanged({ ...saved, status: "Completed" }, saved), true);
  assert.equal(detailsChanged({ ...saved, genreIds: [3] }, saved), true);
});

test("toggleGenre: adds, removes, and never a fifth", () => {
  assert.deepEqual(toggleGenre([], 2), [2]);
  assert.deepEqual(toggleGenre([2, 4], 2), [4]);
  const full = [1, 2, 3, 4];
  assert.equal(full.length, GENRES_MAX);
  assert.deepEqual(toggleGenre(full, 5), full);
  assert.deepEqual(toggleGenre(full, 3), [1, 2, 4]);
});

test("novelIssues: the API's rules (4–40, 4–2000, 1–4 genres, a cover on create)", () => {
  assert.deepEqual(novelIssues(emptyValues(), { coverRequired: true }), {
    title: "required",
    summary: "required",
    genres: "required",
    cover: "required",
  });
  assert.deepEqual(novelIssues({ ...valuesOf(WORK) }), {});
  assert.deepEqual(novelIssues({ ...valuesOf(WORK) }, { coverRequired: true, hasCover: true }), {});
  assert.equal(novelIssues({ ...valuesOf(WORK), title: "   " }).title, "required");
  assert.equal(novelIssues({ ...valuesOf(WORK), title: "أبج" }).title, "short");
  assert.equal(novelIssues({ ...valuesOf(WORK), title: " أبجد " }).title, undefined);
  assert.equal(novelIssues({ ...valuesOf(WORK), title: "ا".repeat(41) }).title, "long");
  assert.equal(novelIssues({ ...valuesOf(WORK), title: "ا".repeat(40) }).title, undefined);
  assert.equal(novelIssues({ ...valuesOf(WORK), summary: "ا".repeat(2001) }).summary, "long");
  assert.equal(novelIssues({ ...valuesOf(WORK), summary: "abc" }).summary, "short");
  assert.equal(novelIssues({ ...valuesOf(WORK), genreIds: [1, 2, 3, 4, 5] }).genres, "tooMany");
});

test("changedDetails: only what she changed, trimmed; a status only when an author may set it; nothing when nothing changed", () => {
  const saved = valuesOf(WORK);
  assert.deepEqual(changedDetails(saved, saved), {});
  assert.deepEqual(changedDetails({ ...saved, title: " ظل الأمير " }, saved), {});
  assert.deepEqual(changedDetails({ ...saved, summary: " نبذة جديدة " }, saved), { summary: "نبذة جديدة" });
  assert.deepEqual(changedDetails({ ...saved, genreIds: [1, 3] }, saved), {});
  assert.deepEqual(changedDetails({ ...saved, genreIds: [3] }, saved), { genreIds: [3] });
  assert.deepEqual(changedDetails({ ...saved, status: "Completed", title: "ظل الملك" }, saved), {
    title: "ظل الملك",
    status: "Completed",
  });
  // A status the form doesn't offer is never sent.
  assert.deepEqual(changedDetails({ ...saved, status: "" }, saved), {});
  assert.deepEqual(changedFields({ ...saved, genreIds: [3], status: "Completed" }, saved), ["genres", "status"]);
});

test("novelIssues with fields: only the fields to send are checked (a legacy summary over 2000 doesn't stop a status)", () => {
  const legacy = { ...valuesOf(WORK), summary: "س".repeat(2015), title: "ظل" };
  assert.deepEqual(novelIssues(legacy, { fields: ["status"] }), {});
  assert.deepEqual(novelIssues(legacy, { fields: ["summary"] }), { summary: "long" });
  assert.deepEqual(novelIssues(legacy, { fields: ["title", "genres"] }), { title: "short" });
  assert.deepEqual(novelIssues(legacy), { title: "short", summary: "long" });
});

test("rebaseDetails: untouched fields follow the server, her changes stay", () => {
  const baseline = valuesOf(WORK);
  const server = { ...baseline, title: "عنوان من التطبيق", status: "Completed", genreIds: [3] };
  const mine = { ...baseline, summary: "نبذة كتبتها هنا" };
  assert.deepEqual(rebaseDetails(mine, baseline, server), {
    title: "عنوان من التطبيق",
    summary: "نبذة كتبتها هنا",
    genreIds: [3],
    status: "Completed",
  });
  // She changed the title too: hers stays (and still differs from the server's).
  assert.equal(rebaseDetails({ ...mine, title: "عنواني" }, baseline, server).title, "عنواني");
  // Nothing touched: the server's copy.
  assert.deepEqual(rebaseDetails(baseline, baseline, server), server);
});

test("createFields: Title, Summary and GenreIds[i] as the web has always sent them, no isDraft", () => {
  assert.deepEqual(createFields({ title: " ظل ", summary: "نبذة الرواية", genreIds: [3, 7], status: "Ongoing" }), [
    ["Title", "ظل"],
    ["Summary", "نبذة الرواية"],
    ["GenreIds[0]", "3"],
    ["GenreIds[1]", "7"],
  ]);
});

test("serverFieldErrors: the validation problem's fields mapped to the form's", () => {
  assert.deepEqual(
    serverFieldErrors({
      Title: ["يجب أن يكون عنوان الرواية من 4 إلى 40 حرفًا"],
      GenreIds: ["اختر من 1 إلى 4 تصنيفات"],
      CoverImageUrl: ["صورة الغلاف مطلوبة"],
      "$.summary": ["تعذّرت قراءة البيانات المرسلة."],
      Unknown: ["?"],
    }),
    {
      title: "يجب أن يكون عنوان الرواية من 4 إلى 40 حرفًا",
      genres: "اختر من 1 إلى 4 تصنيفات",
      cover: "صورة الغلاف مطلوبة",
      summary: "تعذّرت قراءة البيانات المرسلة.",
    }
  );
  assert.deepEqual(serverFieldErrors(null), {});
});
