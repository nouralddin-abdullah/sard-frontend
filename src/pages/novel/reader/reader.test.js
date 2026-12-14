// Unit tests for the chapter reader's rules (Phase 1C): npm run test:unit.
// design-ok-file: unit tests of the page themes' contrast and the custom theme's colours (literal colours are the data).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chapterCanonical,
  chapterHref,
  chapterNeighbours,
  isChapterId,
  isLockedForReader,
  isPageTap,
  mayTurnPage,
  openedFromLink,
  orderedParagraphs,
  pageTurn,
  scrollProgress,
  chapterComments,
} from "./reader.js";
import { MIN_CONTRAST, contrastRatio, customTokens, isLightPage, mix, shownRatio } from "./reader-colors.js";

const list = ["a1", "b2", "c3"].map((id) => ({ id: `${id}000000-0000-4000-8000-000000000000`, title: id }));

test("previous and next follow the author's order; ids compare case-insensitively", () => {
  const middle = chapterNeighbours(list, list[1].id.toUpperCase());
  assert.equal(middle.index, 1);
  assert.equal(middle.position, 2);
  assert.equal(middle.previous, list[0]);
  assert.equal(middle.next, list[2]);
  assert.equal(chapterNeighbours(list, list[0].id).previous, null);
  assert.equal(chapterNeighbours(list, list[2].id).next, null);
  // A draft its author previews isn't listed: no place, no neighbours.
  assert.deepEqual(chapterNeighbours(list, "ffffffff-0000-4000-8000-000000000000"), { index: -1, position: null, previous: null, next: null });
  assert.deepEqual(chapterNeighbours(undefined, "x"), { index: -1, position: null, previous: null, next: null });
});

test("the reader's addresses: the encoded slug and the lower-case id, as the SEO worker", () => {
  const slug = "3f9a2-ظل-الأمير";
  const id = "8D2E4F6A-1B3C-4D5E-8F90-A1B2C3D4E5F2";
  assert.equal(chapterHref(slug, id), `/novel/${encodeURIComponent(slug)}/chapter/8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f2`);
  assert.equal(
    chapterCanonical(slug, id),
    `https://www.sardnovels.com/novel/${encodeURIComponent(slug)}/chapter/8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f2`
  );
  assert.equal(isChapterId(id), true);
  assert.equal(isChapterId("1"), false);
  assert.equal(isChapterId("8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f"), false);
});

test("paragraphs in order; locked means no text for this reader; the chapter's own comments", () => {
  assert.deepEqual(orderedParagraphs([{ id: "b", orderIndex: 1 }, { id: "a", orderIndex: 0 }]).map((p) => p.id), ["a", "b"]);
  assert.equal(isLockedForReader({ isLocked: true, paragraphs: [] }), true);
  assert.equal(isLockedForReader({ isLocked: true, paragraphs: [{ id: "p" }] }), false, "a subscriber or the author reads it");
  assert.equal(isLockedForReader({ isLocked: false, paragraphs: [] }), false);
  // The chapter's own thread, never its paragraphs' (production 2e3210c6…: 0 of its own, 2 in total).
  assert.equal(chapterComments({ totalCommentsCount: 4, commentsCount: 1 }), 1);
  assert.equal(chapterComments({ totalCommentsCount: 2, commentsCount: 0 }), 0);
  assert.equal(chapterComments({ commentsCount: 2 }), 2);
  assert.equal(chapterComments({}), 0);
});

test("?p= opens a paragraph's comments, ?comments the chapter's (the app's addresses)", () => {
  const paragraphs = [{ id: "P1", contentType: "text" }, { id: "p2", contentType: "break" }];
  assert.deepEqual(openedFromLink("?p=p1", paragraphs), { type: "paragraph", paragraph: paragraphs[0] });
  assert.equal(openedFromLink("?p=p2", paragraphs), null, "a scene break has no comments");
  assert.deepEqual(openedFromLink("?p=gone&comments=1", paragraphs), { type: "chapter" });
  assert.deepEqual(openedFromLink("?comments=1", paragraphs), { type: "chapter" });
  assert.equal(openedFromLink("", paragraphs), null);
});

const element = (matches) => ({ closest: (selector) => (matches.some((m) => selector.includes(m)) ? {} : null) });

test("a tap on the text toggles the bars; controls, selections and modified clicks don't", () => {
  const collapsed = { isCollapsed: true, toString: () => "" };
  assert.equal(isPageTap({ button: 0, target: element([]) }, collapsed), true);
  assert.equal(isPageTap({ button: 0, target: element(["button"]) }, collapsed), false);
  assert.equal(isPageTap({ button: 0, target: element(["a"]) }, collapsed), false);
  assert.equal(isPageTap({ button: 1, target: element([]) }, collapsed), false);
  assert.equal(isPageTap({ button: 0, ctrlKey: true, target: element([]) }, collapsed), false);
  assert.equal(isPageTap({ button: 0, defaultPrevented: true, target: element([]) }, collapsed), false);
  assert.equal(isPageTap({ button: 0, target: element([]) }, { isCollapsed: false, toString: () => "كلمة" }), false);
});

test("the arrows turn the page only where they aren't someone else's: in RTL left is next", () => {
  assert.equal(pageTurn("ArrowLeft"), "next");
  assert.equal(pageTurn("ArrowRight"), "previous");
  assert.equal(pageTurn("ArrowLeft", "ltr"), "previous");
  assert.equal(pageTurn("ArrowDown"), null);
  assert.equal(mayTurnPage({ target: element([]) }), true);
  assert.equal(mayTurnPage({ target: element(["input"]) }), false);
  assert.equal(mayTurnPage({ target: element(["[role='radiogroup']"]) }), false);
  assert.equal(mayTurnPage({ target: element(["dialog"]) }), false);
  assert.equal(mayTurnPage({ altKey: true, target: element([]) }), false);
});

test("reading progress from the scroll position", () => {
  assert.equal(scrollProgress(0, 3000, 800), 0);
  assert.equal(scrollProgress(1100, 3000, 800), 50);
  assert.equal(scrollProgress(2400, 3000, 800), 100);
  assert.equal(scrollProgress(0, 700, 800), 100, "a chapter that fits the screen is read");
});

test("contrast as WCAG computes it: the page themes of §6", () => {
  assert.equal(contrastRatio("#FFFFFF", "#1D1D1D").toFixed(2), "16.86");
  assert.equal(contrastRatio("#F4ECD8", "#5B4636").toFixed(2), "7.51");
  assert.equal(contrastRatio("#1B1B1B", "#D6D6D6").toFixed(2), "11.85");
  assert.equal(contrastRatio("#2c2c2c", "#ffffff") >= MIN_CONTRAST, true);
  assert.equal(contrastRatio("#777777", "#999999") < MIN_CONTRAST, true);
  assert.equal(shownRatio(4.49), 4.4);
});

test("a custom page gets the built-in themes' tones from its own two colours", () => {
  const tokens = customTokens({ page: "#ffffff", ink: "#1d1d1d" });
  // The light reader theme is lerp(#FFFFFF, #1D1D1D, t): the same tones come out.
  assert.equal(tokens["--surface-container"], mix("#ffffff", "#1d1d1d", 0.06));
  assert.equal(tokens["--surface-container"], "#f1f1f1");
  assert.equal(tokens["--surface-container-highest"], "#e2e2e2");
  assert.equal(tokens["--on-surface"], "#1d1d1d");
  assert.equal(tokens.colorScheme, "light");
  assert.equal(tokens["--accent-text"], "#0A66C2");
  const dark = customTokens({ page: "#102030", ink: "#f0f0f0" });
  assert.equal(dark.colorScheme, "dark");
  assert.equal(dark["--accent-text"], "#4DA3FD");
  assert.equal(isLightPage("#f4ecd8"), true);
  assert.equal(isLightPage("#2c2c2c"), false);
});
