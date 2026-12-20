// The editor's document (ProseMirror, the schema of editor/chapter-extensions.jsx) read the way chapter-draft.js
// counts and compares it: plain functions over the nodes, no DOM (editor-doc.test.js builds documents with the same
// node names).

/** Whether a top-level node is an empty paragraph: no words, only spaces or line breaks (the server drops it). */
const blankParagraph = (node) =>
  node.type.name === "paragraph" && node.textBetween(0, node.content.size, "\n", "\n").trim() === "";

/**
 * The chapter's blocks in order: { kind: "text" | "center" | "quote", text } (a line break inside the paragraph as
 * "\n"), { kind: "image", src, caption }, { kind: "break" }.
 */
export const blocksOf = (doc) => {
  const blocks = [];
  doc?.forEach((node) => {
    const name = node.type.name;
    if (name === "sceneBreak") blocks.push({ kind: "break" });
    else if (name === "chapterImage") blocks.push({ kind: "image", src: node.attrs.src, caption: node.attrs.caption ?? "" });
    else if (name === "paragraph") {
      const kind = node.attrs.kind === "center" || node.attrs.kind === "quote" ? node.attrs.kind : "text";
      blocks.push({ kind, text: node.textBetween(0, node.content.size, "\n", "\n") });
    }
  });
  return blocks;
};

const keptNodes = (doc) => {
  const nodes = [];
  doc?.forEach((node) => {
    if (!blankParagraph(node)) nodes.push(node);
  });
  return nodes;
};

/**
 * Whether two documents hold the same chapter as it would be saved: the same blocks, kinds, marks and words, the empty
 * paragraphs (dropped on save, and the one the editor keeps after a picture) aside. Unchanged nodes are shared between
 * versions of a document, so this is quick even for a long chapter.
 */
export const sameText = (a, b) => {
  if (a === b) return true;
  if (!a || !b) return false;
  const x = keptNodes(a);
  const y = keptNodes(b);
  return x.length === y.length && x.every((node, index) => node.eq(y[index]));
};
