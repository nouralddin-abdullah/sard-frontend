// Unit tests for src/components/editor/paste.js: npm run test:unit (node --test, no DOM: the DOM rules are in
// tests/chapter-editor-paste.spec.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isChapterPicture, plainTextParagraphs } from "./paste.js";
import { COVER_BUCKET_ORIGIN } from "../../utils/cover-image.js";

test("isChapterPicture: Sard's bucket, under chapter-images/, only", () => {
  assert.equal(isChapterPicture(`${COVER_BUCKET_ORIGIN}/chapter-images/5a000000/1f2e.webp`), true);
  assert.equal(isChapterPicture("https://elsewhere.example/chapter-images/5a000000/1f2e.webp"), false, "another host with the same path");
  assert.equal(isChapterPicture(`${COVER_BUCKET_ORIGIN}/novel-covers/5a000000/a/640.webp`), false, "a cover is not a chapter's picture");
  assert.equal(isChapterPicture("https://lh7-rt.googleusercontent.com/docsz/abc"), false);
  assert.equal(isChapterPicture("file:///C:/Users/a/image001.png"), false);
  assert.equal(isChapterPicture("data:image/png;base64,AAAA"), false);
  assert.equal(isChapterPicture(null), false);
  assert.equal(isChapterPicture("https://images.test/chapter-images/a.webp", "https://images.test"), true, "the origin can be given");
});

test("plainTextParagraphs: a blank line ends a paragraph, a single line break stays in it (format v1)", () => {
  assert.deepEqual(plainTextParagraphs("سطر أول\nسطر ثانٍ\n\nفقرة ثالثة"), [["سطر أول", "سطر ثانٍ"], ["فقرة ثالثة"]]);
  assert.deepEqual(plainTextParagraphs("أ\r\n\r\nب"), [["أ"], ["ب"]], "Windows line ends");
  assert.deepEqual(plainTextParagraphs("أ\n \t \nب"), [["أ"], ["ب"]], "a line of spaces is blank");
  assert.deepEqual(plainTextParagraphs("أ\n\n\n\nب"), [["أ"], ["ب"]], "several blank lines: one break");
  assert.deepEqual(plainTextParagraphs("\n\nأ\n\n"), [["أ"]], "nothing empty");
  assert.deepEqual(plainTextParagraphs("   "), []);
  assert.deepEqual(plainTextParagraphs(""), []);
});
