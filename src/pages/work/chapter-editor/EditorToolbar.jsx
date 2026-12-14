import { useRef, useState } from "react";
import { useEditorState } from "@tiptap/react";
import {
  AlignCenter,
  Bold,
  CornerDownLeft,
  ImagePlus,
  Italic,
  Redo2,
  Save,
  SeparatorHorizontal,
  Strikethrough,
  TextQuote,
  Underline,
  Undo2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Container from "../../../ui/Container";
import Icon from "../../../ui/Icon";
import Spinner from "../../../ui/Spinner";
import Tooltip from "../../../ui/Tooltip";
import { rovingIndex } from "../../../ui/keys";
import { edgeFade, revealFocusedItem, useScrollEdges } from "../../../ui/useScrollEdges";
import { cx } from "../../../utils/cx";

const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const MOD = MAC ? "⌘" : "Ctrl";

/** A shortcut as a tooltip shows it («Ctrl+B», «⌘+B») and as aria-keyshortcuts says it («Control+B», «Meta+B»). */
const shortcut = (keys, mod = true) =>
  keys
    ? {
        shown: mod ? `${MOD}+${keys}` : keys,
        aria: mod ? `${MAC ? "Meta" : "Control"}+${keys}` : keys,
      }
    : null;

// The tools in their groups (the app's EditorToolbar: undo and redo, the marks, the paragraph's kind, then what is
// inserted). `toggle` reads whether the tool is on; `when` whether it can act where the cursor is.
const GROUPS = [
  [
    { id: "undo", icon: Undo2, mirror: true, keys: "Z", when: (s) => s.canUndo, run: (e) => e.chain().focus().undo().run() },
    { id: "redo", icon: Redo2, mirror: true, keys: "Shift+Z", when: (s) => s.canRedo, run: (e) => e.chain().focus().redo().run() },
  ],
  [
    { id: "bold", icon: Bold, keys: "B", toggle: (s) => s.bold, when: (s) => s.inText, run: (e) => e.chain().focus().toggleBold().run() },
    { id: "italic", icon: Italic, keys: "I", toggle: (s) => s.italic, when: (s) => s.inText, run: (e) => e.chain().focus().toggleItalic().run() },
    {
      id: "underline",
      icon: Underline,
      keys: "U",
      toggle: (s) => s.underline,
      when: (s) => s.inText,
      run: (e) => e.chain().focus().toggleUnderline().run(),
    },
    {
      id: "strike",
      icon: Strikethrough,
      keys: "Shift+S",
      toggle: (s) => s.strike,
      when: (s) => s.inText,
      run: (e) => e.chain().focus().toggleStrike().run(),
    },
  ],
  [
    {
      id: "center",
      icon: AlignCenter,
      keys: "Shift+E",
      toggle: (s) => s.center,
      when: (s) => s.inText,
      run: (e) => e.chain().focus().toggleParagraphKind("center").run(),
    },
    {
      id: "quote",
      icon: TextQuote,
      mirror: true,
      keys: "Shift+B",
      toggle: (s) => s.quote,
      when: (s) => s.inText,
      run: (e) => e.chain().focus().toggleParagraphKind("quote").run(),
    },
  ],
  [
    {
      id: "lineBreak",
      icon: CornerDownLeft,
      mirror: true,
      keys: "Shift+Enter",
      plainKeys: true,
      when: (s) => s.inText,
      run: (e) => e.chain().focus().setHardBreak().run(),
    },
    {
      id: "sceneBreak",
      icon: SeparatorHorizontal,
      when: (s) => s.inText,
      // At the end of what is selected: a selection is never replaced by the break.
      run: (e) => e.chain().focus().setTextSelection(e.state.selection.to).insertSceneBreak().run(),
    },
    { id: "picture", icon: ImagePlus, when: (s) => s.inText },
  ],
];

const TOOLS = GROUPS.flat();

/** What the toolbar shows for the editor's selection, read on each transaction (useEditorState). */
const readState = ({ editor }) =>
  editor && !editor.isDestroyed
    ? {
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        underline: editor.isActive("underline"),
        strike: editor.isActive("strike"),
        center: editor.isActive("paragraph", { kind: "center" }),
        quote: editor.isActive("paragraph", { kind: "quote" }),
        inText: editor.isActive("paragraph"),
        canUndo: editor.can().undo(),
        canRedo: editor.can().redo(),
      }
    : null;

/**
 * One tool: 40 to the eye, 48 to the touch (hit-target), 8 apart so the targets meet without overlapping. A tool that
 * is on inverts (primary), as a chosen chip does; one that can't act where the cursor is stays focusable and says so
 * (aria-disabled), so its tooltip still tells what it is. The mouse never takes the focus from the text.
 */
const ToolButton = ({ tool, label, on, enabled, busy, tabIndex, onPress, buttonRef, onKeyDown, onFocus }) => {
  const keys = shortcut(tool.keys, !tool.plainKeys);
  return (
    <Tooltip label={keys ? `${label} (${keys.shown})` : label}>
      <button
        ref={buttonRef}
        type="button"
        data-tool={tool.id}
        tabIndex={tabIndex}
        aria-label={label}
        aria-pressed={tool.toggle ? on : undefined}
        aria-disabled={!enabled || busy || undefined}
        aria-busy={busy || undefined}
        aria-keyshortcuts={keys?.aria}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (enabled && !busy) onPress();
        }}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        className={cx(
          "relative inline-flex size-10 shrink-0 items-center justify-center rounded-badge hit-target state-layer",
          on ? "bg-primary text-on-primary" : enabled ? "text-on-surface" : "text-on-surface/38",
          (!enabled || busy) && "cursor-default"
        )}
      >
        {busy ? <Spinner size={20} /> : <Icon icon={tool.icon} size={20} mirror={tool.mirror} />}
      </button>
    </Tooltip>
  );
};

/**
 * The editor's toolbar (docs/design/web-design-system.md §12, studio: a sticky 48-tall row on surface-container-low;
 * the app's EditorToolbar): undo and redo, bold, italic, underline and strikethrough, center and quote, a line break
 * inside the paragraph (phones have no Shift+Enter), a scene break and a picture. One row that scrolls sideways where
 * it doesn't fit, fading the edge where more tools hide. At its end, where her words are and «حفظ», so saving is a tap
 * away anywhere in a long chapter.
 *
 * Keyboard (APG toolbar): one Tab stop; the arrows move between the tools (in RTL the left arrow goes to the next),
 * Home and End jump; Alt+F10 in the text comes here (`focusRef` gets the function). `onPicture(files)` gets the
 * pictures she picked.
 */
const EditorToolbar = ({ editor, uploading, onPicture, saveState, onSave, focusRef }) => {
  const { t } = useTranslation();
  const state = useEditorState({ editor, selector: readState });
  const scroller = useRef(null);
  const fade = edgeFade(useScrollEdges(scroller));
  const buttons = useRef([]);
  const fileInput = useRef(null);
  // The file picker is open: a second press (a double click) doesn't open another, so one press picks once.
  const picking = useRef(false);
  const [current, setCurrent] = useState(0);

  if (focusRef) {
    focusRef.current = () => buttons.current[current]?.focus();
  }

  const press = (tool) => {
    if (!editor) return;
    if (tool.id === "picture") {
      if (picking.current) return;
      picking.current = true;
      // Closed without a choice: the window gets its focus back (the input's cancel event where there is one).
      window.addEventListener("focus", () => setTimeout(() => (picking.current = false), 500), { once: true });
      fileInput.current?.click();
      return;
    }
    tool.run(editor);
  };

  const onKeyDown = (event, index) => {
    const next = rovingIndex(event, index, TOOLS.length, { vertical: false });
    if (next === null) {
      // Escape goes back to the text.
      if (event.key === "Escape") editor?.commands.focus();
      return;
    }
    event.preventDefault();
    setCurrent(next);
    buttons.current[next]?.focus();
  };

  let index = -1;
  return (
    <div data-editor-toolbar="" className="border-b border-outline-variant bg-surface-container-low">
      <Container width="content" className="relative flex h-12 items-center gap-2">
        <div
          ref={scroller}
          role="toolbar"
          aria-label={t("studio.editor.toolbar")}
          aria-controls="chapter-text"
          style={fade.style}
          onFocus={revealFocusedItem}
          className={cx(
            "-my-1 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto scroll-px-1 px-1 py-1 scrollbar-none lg:justify-center-safe",
            fade.className
          )}
        >
          {GROUPS.map((group, groupIndex) => (
            <div key={groupIndex} className="flex shrink-0 items-center gap-2">
              {groupIndex > 0 && <span aria-hidden="true" className="h-5 w-px shrink-0 bg-outline-variant" />}
              {group.map((tool) => {
                index += 1;
                const own = index;
                return (
                  <ToolButton
                    key={tool.id}
                    tool={tool}
                    label={t(`studio.editor.tools.${tool.id}`)}
                    on={Boolean(state && tool.toggle?.(state))}
                    enabled={Boolean(state && tool.when(state))}
                    busy={tool.id === "picture" && uploading}
                    tabIndex={own === current ? 0 : -1}
                    buttonRef={(element) => {
                      buttons.current[own] = element;
                    }}
                    onPress={() => press(tool)}
                    onKeyDown={(event) => onKeyDown(event, own)}
                    onFocus={() => setCurrent(own)}
                  />
                );
              })}
            </div>
          ))}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
            onChange={(event) => {
              picking.current = false;
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length) onPicture(files);
            }}
            onCancel={() => {
              picking.current = false;
            }}
          />
        </div>
        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-outline-variant lg:hidden" />
        {/* From lg the tools are centered over the text column and this group keeps to the row's end. */}
        <div className="flex shrink-0 items-center gap-1 lg:absolute lg:end-8 lg:top-1/2 lg:-translate-y-1/2">
          {saveState}
          <Tooltip label={`${t("studio.editor.save")} (${MOD}+S)`}>
            <button
              type="button"
              aria-label={t("studio.editor.save")}
              aria-keyshortcuts={MAC ? "Meta+S" : "Control+S"}
              onClick={onSave}
              className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface hit-target state-layer"
            >
              <Icon icon={Save} size={20} />
            </button>
          </Tooltip>
        </div>
      </Container>
      <span role="status" className="sr-only">
        {uploading ? t("studio.editor.uploading") : ""}
      </span>
    </div>
  );
};

export default EditorToolbar;
