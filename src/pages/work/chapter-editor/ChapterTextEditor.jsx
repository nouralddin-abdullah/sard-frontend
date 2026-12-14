import { useEffect, useRef } from "react";
import { DOMParser as SchemaParser } from "@tiptap/pm/model";
import { EditorContent, Extension, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import { ChapterImage, ParagraphKind, SceneBreak } from "../../../components/editor/chapter-extensions";
import { clipboardHasWords, pastedHtml, plainTextParagraphs } from "../../../components/editor/paste";
import { parseHtml } from "../../../utils/safe-html";

const imageFilesOf = (dataTransfer) =>
  Array.from(dataTransfer?.files ?? []).filter((file) => file.type.startsWith("image/"));

/**
 * The chapter's text (Tiptap on ProseMirror; the `.ProseMirror` element is what the specs type into), in chapter format
 * v1 as the app's editor writes it (backend #74): Enter starts a new paragraph (each paragraph is what readers comment
 * on), Shift+Enter breaks the line inside one; a paragraph can be centered or a quote; scene breaks and pictures with
 * captions are blocks of their own. Marks: bold, italic, underline, strikethrough. Nothing else exists in the schema,
 * so whatever is pasted from Word, Google Docs or a page keeps only that (headings, lists and table cells become
 * paragraphs, links their text, colours and fonts go; pastedHtml drops pictures that aren't Sard's). Plain text is read
 * as the format reads it: a blank line ends a paragraph, a single line break stays in it. A picture pasted as a file is
 * uploaded (`onFiles`), and words that come with it are pasted too; one dropped goes where it was dropped.
 *
 * Uncontrolled: `initialContent` is the chapter as loaded; the page loads another copy with editor commands
 * (ChapterEditor) and reads the document from `onDocChange`. `onReady(editor)` gives the page the editor.
 * `onFiles(files, at)` gets pictures pasted or dropped as files (`at`: the drop's position); `onPicturesDropped(count)`
 * says pasted pictures went;
 * `onToolbar` is Alt+F10 (to the toolbar, as editors do). Ctrl/⌘+S is the page's (ChapterEditor).
 */
const ChapterTextEditor = ({ initialContent, placeholder, label, describedBy, onReady, onDocChange, onFiles, onPicturesDropped, onToolbar }) => {
  // The page's latest handlers, read when an event comes (the editor is created once).
  const handlers = useRef({});
  handlers.current = { onReady, onDocChange, onFiles, onPicturesDropped, onToolbar };
  // A paste whose picture goes up from its own file: its HTML's copy of that picture isn't "a picture not pasted".
  const withFiles = useRef(false);

  const editor = useEditor({
    extensions: [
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
      }),
      Underline,
      ParagraphKind,
      SceneBreak,
      ChapterImage,
      Placeholder.configure({ placeholder, emptyEditorClass: "is-editor-empty" }),
      Extension.create({
        name: "chapterEditorKeys",
        addKeyboardShortcuts: () => ({
          "Alt-F10": () => {
            handlers.current.onToolbar?.();
            return true;
          },
        }),
      }),
    ],
    content: initialContent || "",
    editorProps: {
      attributes: {
        class: "sard-editor-text",
        dir: "rtl",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      },
      handleDOMEvents: {
        // Before ProseMirror reads the clipboard: picture files are uploaded; the words beside them (an Office app puts
        // a picture of the selection next to its text) are pasted by ProseMirror as usual. Only a picture: nothing else.
        paste: (_view, event) => {
          const data = event.clipboardData;
          const files = imageFilesOf(data);
          if (!files.length) return false;
          handlers.current.onFiles?.(files);
          if (!clipboardHasWords({ html: data.getData("text/html"), plain: data.getData("text/plain") }, parseHtml)) {
            event.preventDefault();
            return true;
          }
          withFiles.current = true;
          queueMicrotask(() => {
            withFiles.current = false;
          });
          return false;
        },
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = imageFilesOf(event.dataTransfer);
        if (!files.length) return false;
        event.preventDefault();
        handlers.current.onFiles?.(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
      transformPastedHTML: (html) => {
        const { html: kept, dropped } = pastedHtml(html, parseHtml);
        if (dropped > 0 && !withFiles.current) handlers.current.onPicturesDropped?.(dropped);
        return kept;
      },
      // Plain text as format v1 reads it (ProseMirror's own would make every line a paragraph, and so every line of a
      // poem a paragraph readers comment on separately).
      clipboardTextParser: (text, $context, _plain, view) => {
        const holder = document.createElement("div");
        for (const lines of plainTextParagraphs(text)) {
          const paragraph = document.createElement("p");
          lines.forEach((line, index) => {
            if (index > 0) paragraph.appendChild(document.createElement("br"));
            paragraph.appendChild(document.createTextNode(line));
          });
          holder.appendChild(paragraph);
        }
        return SchemaParser.fromSchema(view.state.schema).parseSlice(holder, { preserveWhitespace: true, context: $context });
      },
    },
    // Only the live editor's changes: in development React's StrictMode makes a second editor it never shows.
    onUpdate: ({ editor: updated }) => {
      if (updated === live.current) handlers.current.onDocChange?.(updated.state.doc);
    },
  });
  const live = useRef(editor);
  live.current = editor;

  // The page gets the editor that is shown (not from onCreate, which the discarded StrictMode editor fires too).
  useEffect(() => {
    if (editor) handlers.current.onReady?.(editor);
  }, [editor]);

  return <EditorContent editor={editor} />;
};

export default ChapterTextEditor;
