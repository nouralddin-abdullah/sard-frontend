import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Extension } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { Bold, CircleAlert, Italic, Underline } from "lucide-react";
import { useTranslation } from "react-i18next";
import ArticleBody, { ENTRY_PROSE } from "../../pages/novel/wiki/ArticleBody";
import { ARTICLE_FONTS, articleExtensions } from "../../pages/novel/wiki-edit/article-extensions";
import { LIMITS, articleChanges, droppedArticleParts, hasArticleText } from "../../pages/novel/wiki-edit/entry-edit.js";
import Button from "../../ui/Button";
import FieldMessage from "../../ui/FieldMessage";
import Icon from "../../ui/Icon";
import IconButton from "../../ui/IconButton";
import SegmentedControl from "../../ui/SegmentedControl";
import Sheet from "../../ui/Sheet";
import TextField from "../../ui/TextField";
import { cx } from "../../utils/cx";
import { safeArticleHtml } from "../../utils/safe-html";

/** A toolbar toggle: an icon button that keeps the editor's selection (the press doesn't take the focus). */
const ToolButton = ({ icon, label, pressed, onPress, disabled }) => (
  <IconButton
    icon={icon}
    label={label}
    pressed={pressed}
    disabled={disabled}
    onMouseDown={(event) => event.preventDefault()}
    onClick={onPress}
    className={pressed ? "bg-surface-container-highest" : undefined}
  />
);

/**
 * An article of a wiki entry, new or edited (docs/design/page-inventory.md Phase 5C: the old modal as a Sheet): its
 * title (optional, 200 at most), the text in Tiptap (article-extensions.js: bold, italic, underline and the old
 * editor's two fonts on the toolbar; headings, lists and quotes by their Markdown shortcuts), and «معاينة»: the text as
 * the entry's page shows it (ArticleBody, through safeArticleHtml). A stored article is opened through safeArticleHtml
 * too, so what she edits is what readers see; when it holds what the editor can't keep (pictures, tables), she is told.
 *
 * The sheet stays mounted while her draft lives (the page keys it per article), so closing it loses nothing: the page
 * asks before throwing the draft away. `onSave({ title, html, changes }, { asNew })` is the page's write (one at a
 * time); it rejects with the API's error, which the sheet shows (role="alert") while keeping every word, and offers
 * «إضافة كمقالة جديدة» when the article was deleted elsewhere. Done, the sheet calls `onDone`; text typed while the save
 * was on its way is not lost: the sheet stays open with it, unsaved (a new article is then the page's article, so the
 * next save updates it). `onDirtyChange` tells the page whether there is unsaved text (the leave guard).
 */
const AddArticleModal = ({ open, onClose, onDone, article = null, onSave, saving = false, blocked = false, onDirtyChange }) => {
  const { t } = useTranslation();
  const formId = useId();
  const bodyId = useId();
  const bodyMessageId = useId();
  const [title, setTitle] = useState(article?.title ?? "");
  const [mode, setMode] = useState("write");
  const [bodyError, setBodyError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [base, setBase] = useState({ title: article?.title ?? "", html: null });
  const [html, setHtml] = useState("");
  const [notice, setNotice] = useState(null);
  // What she has now, for after an await (the submit's own values are what it sent).
  const latest = useRef({ title: "", html: "" });
  latest.current = { title, html };
  const editing = Boolean(article?.id);
  // ProseMirror keeps Escape to itself (it prevents the keydown), so the dialog never hears it: the editor passes it on
  // as the × does (the page asks first when there is unsaved text). Not while a save is on its way.
  const escape = useRef(null);
  escape.current = () => {
    if (!saving) onClose?.();
  };
  const initial = useMemo(() => safeArticleHtml(article?.content ?? ""), [article?.content]);
  const dropped = useMemo(() => droppedArticleParts(article?.content ?? ""), [article?.content]);

  const editor = useEditor({
    extensions: [
      ...articleExtensions(),
      Extension.create({
        name: "closeOnEscape",
        addKeyboardShortcuts: () => ({
          Escape: () => {
            escape.current?.();
            return true;
          },
        }),
      }),
    ],
    content: initial,
    editorProps: {
      attributes: {
        id: bodyId,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": t("wikiEditor.articles.sheet.body"),
        dir: "rtl",
        class: cx(
          ENTRY_PROSE,
          "max-w-none min-h-60 max-h-[50dvh] overflow-y-auto rounded-input bg-surface-container-high px-4 py-3 outline-hidden focus:inset-ring focus:inset-ring-outline-strong"
        ),
      },
    },
    onCreate: ({ editor: created }) => {
      const start = created.getHTML();
      setHtml(start);
      setBase((current) => ({ ...current, html: start }));
    },
    onUpdate: ({ editor: updated }) => {
      setHtml(updated.getHTML());
      setBodyError(null);
    },
  });

  const marks = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current?.isActive("bold") ?? false,
      italic: current?.isActive("italic") ?? false,
      underline: current?.isActive("underline") ?? false,
      heavy: current?.isActive("textStyle", { fontFamily: ARTICLE_FONTS.heavy }) ?? false,
    }),
  });

  const changes = base.html === null ? {} : articleChanges({ title, html }, base);
  const dirty = Object.keys(changes).length > 0;
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    if (dirtyRef.current === dirty) return;
    dirtyRef.current = dirty;
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // The aria-invalid and the message follow the body's error (Tiptap renders its own element).
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          ...editor.options.editorProps.attributes,
          "aria-invalid": bodyError ? "true" : "false",
          ...(bodyError ? { "aria-describedby": bodyMessageId } : {}),
        },
      },
    });
  }, [editor, bodyError, bodyMessageId]);

  const press = (command) => editor?.chain().focus()[command]().run();
  const setFont = (heavy) => {
    if (!editor) return;
    if (heavy) editor.chain().focus().setFontFamily(ARTICLE_FONTS.heavy).run();
    else editor.chain().focus().unsetFontFamily().run();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!editor) return;
    if (!hasArticleText(html)) {
      setBodyError(t("wikiEditor.articles.sheet.bodyRequired"));
      setMode("write");
      editor.commands.focus();
      return;
    }
    if (editing && !dirty) {
      onDone?.();
      return;
    }
    await send({ asNew: false });
  };

  /** Sends what she has now; `asNew`: as a new article (the one she edited was deleted elsewhere). */
  const send = async ({ asNew }) => {
    setSubmitError(null);
    setNotice(null);
    const sent = { title, html };
    try {
      const done = await onSave({ title: title.trim(), html, changes: asNew ? { title: title.trim(), content: html } : changes }, { asNew });
      // Refused because another write was running: nothing was sent, nothing to say.
      if (done === undefined) return;
      setBase(sent);
      const now = latest.current;
      if (now.title === sent.title && now.html === sent.html) onDone?.();
      // She kept typing while it was on its way: that stays here, unsaved.
      else setNotice(t("wikiEditor.articles.sheet.typedDuringSave"));
    } catch (error) {
      setSubmitError({
        message: error?.userMessage ?? t("wikiEditor.saveFailed"),
        gone: error?.code === "ArticleNotFound",
      });
    }
  };

  const titleLabel = editing
    ? article.title?.trim()
      ? t("wikiEditor.articles.sheet.editTitle", { title: article.title.trim() })
      : t("wikiEditor.articles.sheet.editUntitled")
    : t("wikiEditor.articles.sheet.newTitle");
  const droppedNames = dropped.map((tag) => t(`wikiEditor.articles.sheet.parts.${tag}`, { defaultValue: tag }));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      title={titleLabel}
      closeOnBackdrop={!dirty && !saving}
      dismissible={!saving}
      initialFocus="input"
      footer={
        <Button type="submit" form={formId} loading={saving} disabled={blocked && !saving}>
          {editing ? t("wikiEditor.articles.sheet.save") : t("wikiEditor.articles.sheet.add")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4 pt-1">
        {dropped.length > 0 && (
          <p className="flex items-start gap-2 rounded-input bg-surface-container-high p-3 text-body-md text-on-surface">
            <Icon icon={CircleAlert} size={20} className="mt-0.5 text-on-surface-variant" />
            <span>{t("wikiEditor.articles.sheet.dropped", { parts: droppedNames.join("، ") })}</span>
          </p>
        )}
        <TextField
          label={t("wikiEditor.articles.sheet.title")}
          value={title}
          maxLength={LIMITS.articleTitle}
          showCount
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            label={t("wikiEditor.articles.sheet.mode")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "write", label: t("wikiEditor.articles.sheet.write") },
              { value: "preview", label: t("wikiEditor.articles.sheet.preview") },
            ]}
          />
        </div>
        <div className={cx("flex flex-col gap-3", mode !== "write" && "hidden")}>
          <div role="toolbar" aria-label={t("wikiEditor.articles.sheet.toolbar")} aria-controls={bodyId} className="flex flex-wrap items-center gap-1">
            <ToolButton icon={Bold} label={t("wikiEditor.articles.sheet.bold")} pressed={marks?.bold} onPress={() => press("toggleBold")} />
            <ToolButton icon={Italic} label={t("wikiEditor.articles.sheet.italic")} pressed={marks?.italic} onPress={() => press("toggleItalic")} />
            <ToolButton
              icon={Underline}
              label={t("wikiEditor.articles.sheet.underline")}
              pressed={marks?.underline}
              onPress={() => press("toggleUnderline")}
            />
            <span aria-hidden="true" className="mx-1 h-6 w-px bg-outline-variant" />
            <span className="text-body-sm text-on-surface-variant">{t("wikiEditor.articles.sheet.font")}</span>
            {[
              [false, t("wikiEditor.articles.sheet.fontRegular")],
              [true, t("wikiEditor.articles.sheet.fontHeavy")],
            ].map(([heavy, label]) => {
              const pressed = Boolean(marks?.heavy) === heavy;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={pressed}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setFont(heavy)}
                  className={cx(
                    "relative inline-flex h-8 items-center rounded-full border border-transparent px-3 text-label-md state-layer hit-target",
                    pressed ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface",
                    heavy ? "font-extrabold" : "font-normal"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div>
            <EditorContent editor={editor} />
            <FieldMessage id={bodyMessageId} error={bodyError} helper={bodyError ? null : t("wikiEditor.articles.sheet.bodyHelper")} />
          </div>
        </div>
        {mode === "preview" && (
          <div className="min-h-60 rounded-input bg-surface-container px-4 py-4">
            {hasArticleText(html) ? (
              <>
                {title.trim() && <p className="mb-3 text-title-md text-on-surface lg:text-title-lg">{title.trim()}</p>}
                <ArticleBody html={html} titled={Boolean(title.trim())} />
              </>
            ) : (
              <p className="text-body-md text-on-surface-variant">{t("wikiEditor.articles.sheet.previewEmpty")}</p>
            )}
          </div>
        )}
        {notice && (
          <p role="status" className="rounded-input bg-surface-container-high p-3 text-body-md text-on-surface">
            {notice}
          </p>
        )}
        {submitError && (
          <div role="alert" className="flex flex-col items-start gap-2 rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            <p>{submitError.message}</p>
            {submitError.gone && (
              <Button variant="outlined" size="compact" disabled={blocked} onClick={() => send({ asNew: true })}>
                {t("wikiEditor.articles.sheet.addAsNew")}
              </Button>
            )}
          </div>
        )}
      </form>
    </Sheet>
  );
};

export default AddArticleModal;
