// Unit tests for src/pages/work/chapter-editor/editor-doc.js: npm run test:unit. The documents use a schema with the
// node names of editor/chapter-extensions.jsx (paragraph with its kind, hard break, scene break, chapter image, bold).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Schema } from "@tiptap/pm/model";
import { blocksOf, sameText } from "./editor-doc.js";
import { chapterCounts } from "./chapter-draft.js";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "inline*", attrs: { kind: { default: "text" } } },
    text: { group: "inline" },
    hardBreak: { group: "inline", inline: true },
    sceneBreak: { group: "block", atom: true },
    chapterImage: { group: "block", atom: true, attrs: { src: { default: null }, caption: { default: null } } },
  },
  marks: { bold: {} },
});

const p = (text, kind = "text", marks = []) =>
  schema.nodes.paragraph.create({ kind }, text ? [].concat(text).map((part) => (typeof part === "string" ? schema.text(part, marks) : part)) : null);
const br = () => schema.nodes.hardBreak.create();
const doc = (...nodes) => schema.nodes.doc.create(null, nodes);
const image = (src, caption = null) => schema.nodes.chapterImage.create({ src, caption });
const sceneBreak = () => schema.nodes.sceneBreak.create();

const CHAPTER = doc(
  p(["كان الليل طويلاً", br(), "والريح تعوي."]),
  p("بيت في المنتصف", "center"),
  p("عزيزي أحمد", "quote"),
  sceneBreak(),
  image("https://images.test/map.webp", "خريطة المدينة"),
  p("")
);

test("blocksOf: each block's kind and text, a line break as \\n; pictures and breaks", () => {
  assert.deepEqual(blocksOf(CHAPTER), [
    { kind: "text", text: "كان الليل طويلاً\nوالريح تعوي." },
    { kind: "center", text: "بيت في المنتصف" },
    { kind: "quote", text: "عزيزي أحمد" },
    { kind: "break" },
    { kind: "image", src: "https://images.test/map.webp", caption: "خريطة المدينة" },
    { kind: "text", text: "" },
  ]);
  assert.equal(chapterCounts(blocksOf(CHAPTER)).words, 5 + 3 + 2 + 2);
  assert.deepEqual(blocksOf(null), []);
});

test("sameText: empty paragraphs aside, any change of words, kind, mark, picture or caption counts", () => {
  const same = doc(
    p(["كان الليل طويلاً", br(), "والريح تعوي."]),
    p(""),
    p("بيت في المنتصف", "center"),
    p("عزيزي أحمد", "quote"),
    sceneBreak(),
    image("https://images.test/map.webp", "خريطة المدينة")
  );
  assert.equal(sameText(CHAPTER, same), true, "an empty paragraph more or less is no change (the server drops it)");
  assert.equal(sameText(CHAPTER, doc(p("كان الليل"), p("بيت في المنتصف", "center"))), false);

  const words = doc(p(["كان الليل طويلاً", br(), "والريح تعوي!"]), p("بيت في المنتصف", "center"), p("عزيزي أحمد", "quote"), sceneBreak(), image("https://images.test/map.webp", "خريطة المدينة"));
  assert.equal(sameText(CHAPTER, words), false, "a changed word");
  const kind = doc(p(["كان الليل طويلاً", br(), "والريح تعوي."]), p("بيت في المنتصف"), p("عزيزي أحمد", "quote"), sceneBreak(), image("https://images.test/map.webp", "خريطة المدينة"));
  assert.equal(sameText(CHAPTER, kind), false, "a paragraph's kind");
  const caption = doc(p(["كان الليل طويلاً", br(), "والريح تعوي."]), p("بيت في المنتصف", "center"), p("عزيزي أحمد", "quote"), sceneBreak(), image("https://images.test/map.webp", "خريطة"));
  assert.equal(sameText(CHAPTER, caption), false, "a picture's caption");
  const bold = doc(p(["كان الليل طويلاً", br(), "والريح تعوي."]), p("بيت في المنتصف", "center", [schema.marks.bold.create()]), p("عزيزي أحمد", "quote"), sceneBreak(), image("https://images.test/map.webp", "خريطة المدينة"));
  assert.equal(sameText(CHAPTER, bold), false, "bold text");
  assert.equal(sameText(doc(p("")), doc(p(" "), p(""))), true, "blank is blank");
  assert.equal(sameText(CHAPTER, null), false);
  assert.equal(sameText(CHAPTER, CHAPTER), true);
});
