// Loaded in the page by tests/chapter-editor-review/review.spec.js (R7a): builds a headless Tiptap editor with the
// chapter extensions and checks that what it writes for a chapter's HTML is that same HTML again (chapter format v1 is
// canonical: loading and saving an unchanged chapter changes nothing), and that cleanContent removes empty paragraphs
// exactly as the editor before Phase 5B did (its cleanEmptyParagraphs, kept here as the reference).
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { ChapterImage, ParagraphKind, SceneBreak } from "../../src/components/editor/chapter-extensions.jsx";
import { cleanContent } from "../../src/pages/work/chapter-editor/chapter-draft.js";
import { parseHtml } from "../../src/utils/safe-html.js";

const kit = () =>
  StarterKit.configure({
    heading: false,
    codeBlock: false,
    code: false,
    blockquote: false,
    horizontalRule: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    listKeymap: false,
    link: false,
    underline: false,
    hardBreak: { keepMarks: true },
  });

const make = (html) => {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: [kit(), Underline, ParagraphKind, SceneBreak, ChapterImage.extend({ addNodeView: null })],
    content: html,
  });
  const out = editor.getHTML();
  editor.destroy();
  return out;
};

// The editor's cleaning before Phase 5B (4bed03f:src/pages/work/chapter-editor.jsx, cleanEmptyParagraphs).
const oldClean = (html) => {
  if (!html) return html;
  const body = parseHtml(html);
  body.querySelectorAll("p").forEach((p) => {
    const isPicture = p.querySelector("img") !== null;
    const isBreak = (p.getAttribute("data-kind") || "").toLowerCase() === "break";
    if (!isPicture && !isBreak && !p.textContent.trim()) p.remove();
  });
  return body.innerHTML;
};

export const compare = (input) => {
  const extra = `${input}<p></p><p>  </p><p data-kind="quote"><br></p><p><strong> </strong></p><p>a&nbsp;b &amp; &lt;x&gt; "q"</p>`;
  const written = make(extra);
  return {
    input,
    roundTrip: make(input),
    twice: make(make(input)),
    newClean: cleanContent(written.trim()),
    oldClean: oldClean(written.trim()),
  };
};
