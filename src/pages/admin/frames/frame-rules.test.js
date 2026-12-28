import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changedParts, draftOf, emptyDraft, frameOf, pictureProblem, problemsOf, refusalOf, shelvesOf } from "./frame-rules.js";

const strings = JSON.parse(readFileSync(new URL("../../../locale/ar/admin.json", import.meta.url), "utf8")).admin.frames;
const CAT = {
  key: "cat", name: "قطة المكتبة", line: "تخربش صورتك.", shelf: "ناعمة", price: 600, image: "cat.webp", stillImage: "cat-still.webp",
  imageUrl: "https://x.test/cat.webp", stillImageUrl: "https://x.test/cat-still.webp", order: 10, isOn: true, members: 3, sold: 2,
};

test("a frame goes through its form and back as it was, but for what the server counts", () => {
  const { imageUrl: _, stillImageUrl: __, members: ___, sold: ____, ...sent } = CAT;
  assert.deepEqual(frameOf(draftOf(CAT)), sent);
  assert.equal(frameOf(draftOf({ ...CAT, price: null })).price, null);
  assert.equal(problemsOf(draftOf(CAT), { isNew: false }), null);
  // Switched to «not for sale», the price that was typed isn't sent.
  assert.equal(frameOf({ ...draftOf(CAT), isSold: false }).price, null);
});

test("a new one is off, after the others, and says of every field what is missing", () => {
  const draft = emptyDraft([CAT, { ...CAT, order: 120 }]);
  assert.equal(draft.isOn, false);
  assert.equal(draft.order, "130");
  const problems = problemsOf(draft, { isNew: true });
  assert.deepEqual(Object.keys(problems).sort(), ["image", "key", "line", "name", "price", "shelf", "stillImage"]);
  for (const name of Object.values(problems)) assert.ok(strings.problems[name], name);
});

test("numbers in Arabic digits, and what isn't a price", () => {
  const draft = draftOf(CAT);
  assert.equal(frameOf({ ...draft, price: "٩٠٠" }).price, 900);
  assert.equal(frameOf({ ...draft, price: "1,200" }).price, 1200);
  for (const price of ["", "0", "-5", "6.5", "كثير", "100001"]) assert.equal(problemsOf({ ...draft, price }, { isNew: false }).price, "price", price);
  assert.equal(problemsOf({ ...draft, price: "", isSold: false }, { isNew: false }), null);
});

test("what somebody else changed: the form's fields, never the counts", () => {
  assert.deepEqual(changedParts(CAT, { ...CAT, members: 9, sold: 8 }), []);
  assert.deepEqual(changedParts(CAT, { ...CAT, price: 900, isOn: false }), ["price", "isOn"]);
  for (const part of ["name", "line", "shelf", "price", "order", "isOn", "image", "stillImage"]) assert.ok(strings.parts[part], part);
});

test("the server's refusal goes to its field, or over the form", () => {
  assert.deepEqual(refusalOf({ code: "FrameExists", message: "يوجد" }), { fields: { key: "يوجد" }, message: null });
  const details = { validationErrors: { StillImage: ["الصورة مطلوبة"], "Frame.Name": ["الاسم مطلوب"] } };
  assert.deepEqual(refusalOf({ code: "ValidationFailed", message: "x", details }), { fields: { stillImage: "الصورة مطلوبة", name: "الاسم مطلوب" }, message: null });
  assert.deepEqual(refusalOf({ message: "خطأ" }), { fields: {}, message: "خطأ" });
});

test("pictures: WebP, 288 by 288, up to 2 MB moving and 100 KB still", () => {
  const webp = { type: "image/webp", size: 90_000 };
  assert.equal(pictureProblem(webp, { width: 288, height: 288 }, false), null);
  assert.equal(pictureProblem(webp, {}, false), null);
  assert.equal(pictureProblem({ ...webp, type: "image/png" }, {}, true).name, "pictureType");
  assert.equal(pictureProblem({ ...webp, size: 1_500_000 }, {}, true), null);
  assert.equal(pictureProblem({ ...webp, size: 1_500_000 }, {}, false).name, "stillBig");
  assert.equal(pictureProblem({ ...webp, size: 3_000_000 }, {}, true).name, "movingBig");
  assert.deepEqual(pictureProblem(webp, { width: 512, height: 512 }, true), { name: "pictureSide", width: 512, height: 512 });
});

test("the shelves there are, each once", () => {
  assert.deepEqual(shelvesOf([CAT, { ...CAT, shelf: "كنوز" }, CAT]), ["ناعمة", "كنوز"]);
});
