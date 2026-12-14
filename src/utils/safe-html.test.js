// Unit tests for the article sanitiser's class rule (safe-html.js): npm run test:unit. The sanitising itself needs a
// browser DOM: tests/visual/wiki.spec.js runs safeArticleHtml in the page against overlay and clobbering attempts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { articleClasses } from "./safe-html.js";

test("an article keeps only the editor's font classes", () => {
  assert.equal(articleClasses("noto-sans-arabic-extrabold"), "noto-sans-arabic-extrabold");
  assert.equal(articleClasses(" noto-sans-arabic-regular  noto-sans-arabic-regular "), "noto-sans-arabic-regular");
  assert.equal(articleClasses("noto-sans-arabic-bold fixed inset-0 z-50"), "noto-sans-arabic-bold");
});

test("the site's own utilities and anything else are dropped (no overlay, no borrowed colours)", () => {
  assert.equal(articleClasses("fixed inset-0 z-50 bg-error text-on-error p-8"), null);
  assert.equal(articleClasses("sard-sheet"), null);
  assert.equal(articleClasses("noto-sans-arabic-extrabold-x"), null);
  assert.equal(articleClasses("NOTO-SANS-ARABIC-BOLD"), null);
  assert.equal(articleClasses(""), null);
  assert.equal(articleClasses(undefined), null);
});
