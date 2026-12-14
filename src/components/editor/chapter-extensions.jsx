import { useEffect, useRef, useState } from "react";
import { Extension, Node, NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { ImageOff, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Icon from "../../ui/Icon";
import { cx } from "../../utils/cx";
import { safeImageSrc } from "../../utils/chapter-paragraphs";
import { BLOCK_KINDS, pastedKind } from "./paste";

/**
 * Inserts `content` (a block and the empty paragraph after it, to type in) where the cursor is, never in place of
 * anything: after a selected picture or scene break (clicked, or reached with the arrows), and after the end of a
 * selected run of words (the words stay).
 */
const insertBlockAtCursor = (chain, state, content) => {
  const { selection } = state;
  if (selection.node) return chain().insertContentAt(selection.to, content).run();
  if (!selection.empty && selection.$to.parent.inlineContent) {
    return chain().setTextSelection(selection.to).insertContent(content).run();
  }
  return chain().insertContent(content).run();
};

// Tiptap extensions for chapter format v1 (backend #74), so the web editor reads and writes what the app's editor does:
// a paragraph's kind (text, center, quote), scene breaks and pictures with captions. What getHTML() gives is what the
// server stores, written the way it reads it back, so loading and saving an unchanged chapter changes nothing.

/**
 * A paragraph's kind as the attribute `kind` ("text", "center", "quote"), read from and written to `data-kind`.
 * Pressing Enter keeps the kind (a poem's next line, a letter's next paragraph); the toolbar turns it back to text.
 */
export const ParagraphKind = Extension.create({
  name: "paragraphKind",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          kind: {
            default: "text",
            keepOnSplit: true,
            parseHTML: pastedKind,
            renderHTML: (attributes) =>
              BLOCK_KINDS.includes(attributes.kind) ? { "data-kind": attributes.kind } : {},
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setParagraphKind:
        (kind) =>
        ({ commands }) =>
          commands.updateAttributes("paragraph", { kind: BLOCK_KINDS.includes(kind) ? kind : "text" }),
      toggleParagraphKind:
        (kind) =>
        ({ editor, commands }) =>
          commands.updateAttributes("paragraph", {
            kind: editor.isActive("paragraph", { kind }) ? "text" : kind,
          }),
    };
  },

  // Ctrl/⌘+Shift+E centers the paragraph (as alignment shortcuts do), Ctrl/⌘+Shift+B sets it off as a quote (Tiptap's
  // blockquote shortcut).
  addKeyboardShortcuts() {
    return {
      "Mod-Shift-e": () => this.editor.commands.toggleParagraphKind("center"),
      "Mod-Shift-b": () => this.editor.commands.toggleParagraphKind("quote"),
    };
  },
});

/** A scene break: `<hr>` (or the stored `<p data-kind="break">`), shown as the reader shows it: «· · ·». */
export const SceneBreak = Node.create({
  name: "sceneBreak",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  parseHTML() {
    return [{ tag: "hr" }, { tag: 'p[data-kind="break" i]', priority: 100 }];
  },

  renderHTML() {
    return ["hr", { class: "sard-scene-break" }];
  },

  renderText() {
    return "\n";
  },

  addCommands() {
    return {
      insertSceneBreak:
        () =>
        ({ chain, state }) =>
          insertBlockAtCursor(chain, state, [{ type: this.name }, { type: "paragraph" }]),
    };
  },
});

// <p data-kind="image"><img src="…">caption</p> with exactly one picture, or a <p> holding one picture and no words, or a
// bare <img>: a picture whose address the site can load. Anything else is not a picture (a paragraph's rule reads it).
const pictureFromParagraph = (element, requireKind) => {
  const images = element.querySelectorAll("img");
  if (images.length !== 1) return false;
  const src = safeImageSrc(images[0].getAttribute("src"));
  if (!src) return false;
  const caption = (element.textContent || "").replace(/\s+/g, " ").trim();
  if (!requireKind && caption) return false;
  return { src, caption: caption || null };
};

/**
 * A picture in the editor, as the reader shows it (as wide as the text at most, rounded and framed), with its caption
 * as a field under it and a delete button on it. Selected (clicked, or reached with the arrows) it gets the accent
 * ring. The caption is part of the chapter as she types it (each change goes into the document, so the save state, a
 * save and the leave guard see it at once); leaving the field or Enter tidies its spaces, as the server stores it.
 */
const ChapterImageView = ({ node, updateAttributes, deleteNode, selected, editor }) => {
  const { t } = useTranslation();
  const [caption, setCaption] = useState(node.attrs.caption ?? "");
  const [failed, setFailed] = useState(false);
  const editable = editor?.isEditable;
  const latest = useRef({ caption, node, updateAttributes });
  latest.current = { caption, node, updateAttributes };

  // Undo/redo can change the caption under the field.
  useEffect(() => {
    setCaption(node.attrs.caption ?? "");
  }, [node.attrs.caption]);

  /** Puts the caption into the document: as typed (`tidy` false), or with its spaces tidied (leaving the field). */
  const commitCaption = (value, tidy = true) => {
    const next = (tidy ? value.replace(/\s+/g, " ").trim() : value) || null;
    if (next !== (latest.current.node.attrs.caption ?? null)) latest.current.updateAttributes({ caption: next });
  };

  return (
    <NodeViewWrapper
      as="figure"
      className={cx(
        "sard-chapter-image relative m-0 flex flex-col items-center gap-2 rounded-input p-2",
        selected && "ring-2 ring-accent"
      )}
      data-drag-handle=""
      contentEditable={false}
    >
      {failed ? (
        <span className="flex w-full flex-col items-center gap-2 rounded-card bg-surface-container px-4 py-8 font-sans text-body-sm text-on-surface-variant">
          <Icon icon={ImageOff} size={28} />
          {t("studio.editor.pictureFailedToShow")}
        </span>
      ) : (
        <span className="relative inline-block max-w-full overflow-hidden rounded-cover image-frame">
          <img
            src={node.attrs.src}
            alt={node.attrs.caption || t("reader.imageAlt")}
            className="block h-auto max-h-[80dvh] max-w-full"
            draggable={false}
            onError={() => setFailed(true)}
          />
        </span>
      )}
      {editable ? (
        <input
          type="text"
          value={caption}
          maxLength={300}
          placeholder={t("studio.editor.captionPlaceholder")}
          aria-label={t("studio.editor.captionLabel")}
          onChange={(event) => {
            setCaption(event.target.value);
            commitCaption(event.target.value, false);
          }}
          onBlur={(event) => commitCaption(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitCaption(event.currentTarget.value);
              editor.commands.focus();
            }
          }}
          className="h-12 w-full max-w-md rounded-input bg-transparent px-3 text-center font-sans text-body-sm text-on-surface-variant outline-hidden placeholder:text-on-surface-variant hover:bg-surface-container focus:bg-surface-container-high focus:text-on-surface focus:inset-ring focus:inset-ring-outline-strong"
        />
      ) : (
        node.attrs.caption && (
          <figcaption className="text-center font-sans text-body-sm text-on-surface-variant">{node.attrs.caption}</figcaption>
        )
      )}
      {editable && (
        <button
          type="button"
          onClick={() => deleteNode()}
          aria-label={t("studio.editor.deletePicture")}
          title={t("studio.editor.deletePicture")}
          className="absolute end-4 top-4 inline-flex size-10 items-center justify-center rounded-full bg-surface-container-high text-on-surface hit-target state-layer"
        >
          <Icon icon={Trash2} size={20} />
        </button>
      )}
    </NodeViewWrapper>
  );
};

/** A picture paragraph: its https address (from POST /api/novel/{novelId}/chapter-images) and an optional caption. */
export const ChapterImage = Node.create({
  name: "chapterImage",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      caption: { default: null },
    };
  },

  parseHTML() {
    return [
      { tag: 'p[data-kind="image" i]', priority: 100, getAttrs: (element) => pictureFromParagraph(element, true) },
      { tag: "p", priority: 90, getAttrs: (element) => pictureFromParagraph(element, false) },
      {
        tag: "img[src]",
        getAttrs: (element) => {
          const src = safeImageSrc(element.getAttribute("src"));
          return src ? { src, caption: null } : false;
        },
      },
    ];
  },

  renderHTML({ node }) {
    const picture = ["img", { src: node.attrs.src }];
    return node.attrs.caption
      ? ["p", { "data-kind": "image" }, picture, node.attrs.caption]
      : ["p", { "data-kind": "image" }, picture];
  },

  renderText({ node }) {
    return node.attrs.caption ? `\n${node.attrs.caption}\n` : "\n";
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChapterImageView);
  },

  addCommands() {
    return {
      insertChapterImage:
        ({ src, caption = null }) =>
        ({ chain, state }) => {
          const safe = safeImageSrc(src);
          if (!safe) return false;
          return insertBlockAtCursor(chain, state, [{ type: this.name, attrs: { src: safe, caption } }, { type: "paragraph" }]);
        },
    };
  },
});
