// Unit tests for src/pages/profile/delete-account/confirm-word.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isConfirmWord, normalizeWord } from "./confirm-word.js";

test("normalizeWord drops diacritics, tatweel and surrounding spaces", () => {
  assert.equal(normalizeWord("حَذْف"), "حذف");
  assert.equal(normalizeWord("  حـذف "), "حذف");
  assert.equal(normalizeWord(null), "");
});

test("isConfirmWord", () => {
  assert.equal(isConfirmWord("حذف", "حذف"), true);
  assert.equal(isConfirmWord(" حَذْف ", "حذف"), true);
  assert.equal(isConfirmWord("احذف", "حذف"), false);
  assert.equal(isConfirmWord("حذف الحساب", "حذف"), false);
  assert.equal(isConfirmWord("", "حذف"), false);
  assert.equal(isConfirmWord("", ""), false);
});
