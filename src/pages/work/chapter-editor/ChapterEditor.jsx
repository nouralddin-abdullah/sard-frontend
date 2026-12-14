import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "@fontsource/noto-naskh-arabic/latin-400.css";
import "@fontsource/noto-naskh-arabic/arabic-700.css";
import "@fontsource/noto-naskh-arabic/latin-700.css";
import PageMeta from "../../../components/common/PageMeta";
import { useCreateChapter } from "../../../hooks/work/useCreateChapter";
import { useDeleteChapter } from "../../../hooks/work/useDeleteChapter";
import { useGetChapterById } from "../../../hooks/work/useGetChapterById";
import { previewChapterUpdate, useUpdateChapter } from "../../../hooks/work/useUpdateChapter";
import { useUploadChapterImage } from "../../../hooks/work/useUploadChapterImage";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import FieldMessage from "../../../ui/FieldMessage";
import { errorMessage, isOffline } from "../../../ui/error-message";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { formatDayTime, formatNumber } from "../../../ui/format";
import { cx } from "../../../utils/cx";
import { paragraphsToEditorHtml } from "../../../utils/chapter-paragraphs";
import useLeaveGuard from "../studio/useLeaveGuard";
import useSingleFlight from "../studio/useSingleFlight";
import ChapterTextEditor from "./ChapterTextEditor";
import EditorCounts from "./EditorCounts";
import { CommentLossDialog, ConflictDialog } from "./EditorDialogs";
import EditorHeader from "./EditorHeader";
import { AsideBanner, ProblemBanner } from "./EditorNotices";
import EditorToolbar from "./EditorToolbar";
import SaveState from "./SaveState";
import ScheduleSheet from "./ScheduleSheet";
import {
  TITLE_MAX,
  asSentence,
  chapterComments,
  chapterCounts,
  chapterState,
  cleanContent,
  commentsAtRisk,
  draftProblem,
  failureOutcome,
  hasUnsaved,
  plainText,
  revisionAfterWrite,
  savedElsewhere,
  successKey,
  writeRequest,
} from "./chapter-draft";
import { blocksOf, sameText } from "./editor-doc";
import "./editor.css";

const PICTURE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const PICTURE_MAX_BYTES = 5 * 1024 * 1024;
// The writing column: the reader's (max-w-reader, 20 gutters), for the header and the text alike.
const COLUMN = "mx-auto w-full max-w-reader px-5";
const NO_SERVER = { status: "Draft", publishAt: null, revision: null, paragraphs: [], title: "" };

/** What the page keeps of the chapter as Sard has it: its status, schedule, revision, paragraphs and saved title. */
const serverOf = (chapter) =>
  chapter
    ? {
        status: typeof chapter.status === "string" ? chapter.status : "Draft",
        publishAt: chapter.publishAt ?? null,
        revision: Number.isInteger(chapter.revision) ? chapter.revision : null,
        paragraphs: Array.isArray(chapter.paragraphs) ? chapter.paragraphs : [],
        title: chapter.title ?? "",
      }
    : NO_SERVER;

/** A saved chapter as the editor's HTML: its paragraphs with their kinds, or the old text of a chapter from before. */
const htmlOf = (chapter) => {
  if (!chapter) return "";
  if (Array.isArray(chapter.paragraphs) && chapter.paragraphs.length > 0) return paragraphsToEditorHtml(chapter.paragraphs);
  return typeof chapter.content === "string" ? chapter.content : "";
};

/**
 * The chapter editor with its novel (and its chapter, unless it is new) loaded (docs/design/page-inventory.md Phase 5B;
 * the app's chapter editor): the header with where her words are and the actions, the sticky toolbar, the title, the
 * text as the reader shows it, and the counts.
 *
 * Saving (backend #74, #75, #77, #88; chapter-draft.js writeRequest): a write sends only what changed. Her text goes
 * with the revision it was loaded at; a save that would delete readers' comments asks first (the dry run); a save from
 * an older copy is refused (409) and the conflict dialog offers the saved copy, keeping hers aside on the page. A
 * failed write keeps her text in the editor and says why under the toolbar. A new chapter, once created, takes its own
 * address without leaving the page (`onCreated`, then the leave guard's renameTo). Every write is one at a time
 * (useSingleFlight: a double press sends once); so is every picture upload. Unsaved changes, and a copy kept aside,
 * ask before leaving (useLeaveGuard).
 *
 * The text is a ProseMirror document: what is "saved" is the document as last loaded or sent (`baseline`), compared by
 * blocks (editor-doc.js sameText), so typing during a save stays unsaved and is never replaced by what was sent.
 */
const ChapterEditor = ({ work, initial, onCreated }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const workId = work.id;
  const workTitle = work.title?.trim() || t("workPage.edit.header.untitled");
  const workHref = `/dashboard/works/${workId}/edit`;

  const [chapterId, setChapterId] = useState(initial?.id ?? null);
  const isNew = !chapterId;
  // While the chapter is being deleted it isn't read again (the delete's invalidation would ask for a chapter that is
  // gone, a 404 for nothing).
  const [deleting, setDeleting] = useState(false);
  const chapterQuery = useGetChapterById(workId, chapterId, { enabled: Boolean(chapterId) && !deleting });
  const create = useCreateChapter();
  const update = useUpdateChapter();
  const remove = useDeleteChapter();
  const upload = useUploadChapterImage();
  const [write, writing] = useSingleFlight();

  const [initialHtml] = useState(() => htmlOf(initial));
  const [server, setServer] = useState(() => serverOf(initial));
  const [title, setTitle] = useState(initial?.title ?? "");
  // The chapter as saved (or as loaded): its title and the editor's document of its text.
  const [baseline, setBaseline] = useState({ title: initial?.title ?? "", doc: null });
  const [doc, setDoc] = useState(null);
  // Her copies kept aside when a saved one was loaded in their place, the newest first: { title, blocks, html }.
  const [asides, setAsides] = useState([]);
  const [problem, setProblem] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [scheduleKey, setScheduleKey] = useState(0);
  const [activeIntent, setActiveIntent] = useState(null);
  const [reloading, setReloading] = useState(false);
  const [editor, setEditor] = useState(null);

  const editorRef = useRef(null);
  const titleRef = useRef(null);
  const toolbarFocus = useRef(null);
  const moreRef = useRef(null);
  const primaryRef = useRef(null);

  const textDirty = Boolean(doc && baseline.doc) && !sameText(doc, baseline.doc);
  const dirty = hasUnsaved({ textChanged: textDirty, title, savedTitle: baseline.title });
  const leave = useLeaveGuard(hasUnsaved({ textChanged: textDirty, title, savedTitle: baseline.title, asides: asides.length }));

  // When the last write's answer was taken in: a read of the chapter from before it says nothing newer (it would put
  // back the status or schedule the write just changed).
  const lastWriteAt = useRef(0);
  // Read by the effects and the listeners, which must see the latest without re-running.
  const live = useRef({});
  live.current = { dirty, asides, writing, server, chapterId };

  const deferredDoc = useDeferredValue(doc);
  const counts = useMemo(() => chapterCounts(blocksOf(deferredDoc)), [deferredDoc]);
  const kind = isNew ? "draft" : chapterState(server);
  const titleLength = title.trim().length;
  const titleTooLong = titleLength > TITLE_MAX;

  let saveState = "saved";
  if (writing && activeIntent && activeIntent !== "delete") saveState = activeIntent === "publish" ? "publishing" : "saving";
  else if (dirty) saveState = problem ? "failed" : "unsaved";
  else if (isNew) saveState = "new";

  // ----- the editor and the copies it shows

  const onReady = useCallback((ready) => {
    editorRef.current = ready;
    setEditor(ready);
    setDoc(ready.state.doc);
    setBaseline((current) => (current.doc ? current : { ...current, doc: ready.state.doc }));
  }, []);

  /** Shows a saved copy of the chapter in the editor: not an edit, so the undo history starts again from it. */
  const loadCopy = useCallback((chapter) => {
    const shown = editorRef.current;
    if (!shown || shown.isDestroyed) return;
    shown.chain().setMeta("addToHistory", false).setContent(htmlOf(chapter), { emitUpdate: false }).run();
    const { state } = shown;
    shown.view.updateState(EditorState.create({ doc: state.doc, plugins: state.plugins, selection: state.selection }));
    // An empty transaction tells the toolbar (it reads the editor on transactions): nothing to undo now.
    shown.view.dispatch(shown.state.tr.setMeta("addToHistory", false));
    const loaded = shown.state.doc;
    setDoc(loaded);
    setBaseline({ title: chapter.title ?? "", doc: loaded });
    setTitle(chapter.title ?? "");
    setServer(serverOf(chapter));
    setProblem(null);
  }, []);

  /** Her copy as it is now, to keep aside before a saved one takes its place. */
  const currentCopy = () => {
    const shown = editorRef.current;
    return { title: titleRef.current?.value ?? title, blocks: blocksOf(shown.state.doc), html: cleanContent(shown.getHTML()) };
  };

  // The chapter read again (after a write, a window coming back into focus): the same text brings its status, schedule
  // and comment counts as Sard has them now; a newer one (saved in the app or another tab: a write without her text
  // answers the chapter's current revision and so reveals it) is shown when she has nothing unsaved, and otherwise
  // waits, her copy still at the revision it was loaded at: her next save meets the 409 and the conflict dialog. An
  // older answer is never shown over what this page has saved. Looked at again when a write ends (an answer that came
  // during one waited).
  useEffect(() => {
    const data = chapterQuery.data;
    const { server: known, dirty: changed, asides: aside, writing: busy, chapterId: id } = live.current;
    if (!data || !id || String(data.id) !== String(id) || busy) return;
    if (chapterQuery.dataUpdatedAt <= lastWriteAt.current) return;
    const theirs = Number.isInteger(data.revision) ? data.revision : null;
    const ours = known.revision;
    if (theirs !== null && ours !== null && theirs < ours) return;
    if (theirs !== null && ours !== null && theirs > ours) {
      if (!changed && aside.length === 0) {
        loadCopy(data);
        toast.info(t("studio.editor.updatedElsewhere"));
      }
      return;
    }
    setServer((current) => ({
      ...current,
      status: typeof data.status === "string" ? data.status : current.status,
      publishAt: data.publishAt ?? null,
      paragraphs: Array.isArray(data.paragraphs) ? data.paragraphs : current.paragraphs,
    }));
  }, [chapterQuery.data, chapterQuery.dataUpdatedAt, writing, loadCopy, t]);

  // The title field grows with a long title where the browser has no field-sizing (Firefox, Safari).
  useLayoutEffect(() => {
    const field = titleRef.current;
    if (!field || (typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content"))) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }, [title]);

  // Ctrl/⌘+S anywhere on the page saves (the browser's "save page" never opens here).
  const saveShortcut = useRef(null);
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!document.querySelector("dialog[open]")) saveShortcut.current?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ----- writes

  const successMessage = (intent, before, answer, publishAt) =>
    t(`studio.editor.${successKey(intent, isNew ? "new" : chapterState(before), answer?.status)}`, {
      when: formatDayTime(publishAt),
    });

  const failed = (error, intent, publishAt, hadText = false) => {
    const outcome = failureOutcome(error, intent, { offline: isOffline(error), hadText });
    if (outcome.kind === "conflict") {
      setDialog({ type: "conflict" });
      return;
    }
    setDialog(null);
    if (outcome.kind === "gone") {
      // Deleted elsewhere: her text stays, and becomes a new chapter when she saves.
      setChapterId(null);
      setServer(NO_SERVER);
      setBaseline({ title: "", doc: editorRef.current?.schema.topNodeType.createAndFill() ?? null });
      setProblem({ intent, title: t("studio.editor.goneElsewhereTitle"), message: t("studio.editor.goneElsewhere") });
      return;
    }
    if (outcome.kind === "publishedMeanwhile") {
      // Its schedule published it a moment before (ScheduleRequiresDraft): read it again, so the page shows it out.
      chapterQuery.refetch();
      if (!outcome.textUnsaved) {
        toast.info(t(intent === "unschedule" ? "studio.editor.scheduleRemovedAfterPublish" : "studio.editor.scheduleChangedAfterPublish"));
        return;
      }
      // Her text went with the time and wasn't saved either: the banner says so, with the API's words.
    }
    setProblem({
      intent,
      publishAt,
      title: t(`studio.editor.failed.${intent}`),
      message: asSentence(errorMessage(error) ?? t("studio.editor.failedReason")),
      retry: outcome.retry,
    });
  };

  /**
   * One write (chapter-draft.js writeRequest): "save", "publish", "unpublish", "schedule" (with `publishAt`) or
   * "unschedule". `confirmed` once she accepted losing readers' comments (no second dry run).
   */
  const send = (intent, { publishAt = null, confirmed = false } = {}) =>
    write(async () => {
      const shown = editorRef.current;
      if (!shown || shown.isDestroyed) return;
      const sentDoc = shown.state.doc;
      const blocks = blocksOf(sentDoc);
      const sentTitle = title.trim() || t("studio.editor.untitled");
      const content = cleanContent(shown.getHTML());
      const textChanged = isNew || !sameText(sentDoc, baseline.doc) || title.trim() !== baseline.title.trim();
      const request = writeRequest({ intent, isNew, textChanged, title: sentTitle, content, revision: server.revision, publishAt });
      if (!request) {
        setDialog(null);
        toast.info(t("studio.edit.nothingChanged"));
        return;
      }
      if ("content" in request.body) {
        const issue = draftProblem({ title, blocks, content });
        if (issue) {
          setDialog(null);
          setProblem({ intent, title: t(`studio.editor.failed.${intent}`), message: t(`studio.editor.problems.${issue}`) });
          if (issue === "titleTooLong") titleRef.current?.focus();
          return;
        }
      }
      const before = server;
      setProblem(null);
      setActiveIntent(intent);
      try {
        if (request.method === "POST") {
          const created = await create.mutateAsync({ workId, payload: request.body });
          if (!created?.id) throw new Error(t("studio.editor.createFailed"));
          lastWriteAt.current = Date.now();
          queryClient.setQueryData(["my-works", workId, "chapters", created.id], created);
          setChapterId(created.id);
          setServer(serverOf({ ...created, title: sentTitle }));
          setBaseline({ title: sentTitle, doc: sentDoc });
          setTitle((current) => (current.trim() === "" ? sentTitle : current));
          setDialog(null);
          onCreated(created.id);
          leave.renameTo(`/dashboard/works/${workId}/chapters/${created.id}/edit`);
          toast.success(successMessage(intent, before, created, publishAt));
          return;
        }
        if (request.checksComments && !confirmed) {
          const preview = await previewChapterUpdate({ workId, chapterId, payload: request.body });
          const risk = commentsAtRisk(preview, before.paragraphs, { picture: t("reader.imageAlt") });
          if (risk.count > 0) {
            setDialog({ type: "comments", intent, publishAt, risk });
            return;
          }
        }
        const answer = await update.mutateAsync({ workId, chapterId, payload: request.body });
        lastWriteAt.current = Date.now();
        setServer((current) => ({
          ...current,
          // Only a save of her text moves her copy's revision. Without the text the server checks none and answers the
          // chapter's revision as it is now: newer, if it was saved elsewhere meanwhile, than the text she has here.
          revision: revisionAfterWrite(request.body, answer, current.revision),
          status: typeof answer?.status === "string" ? answer.status : (request.body.status ?? current.status),
          publishAt:
            answer && "publishAt" in answer
              ? (answer.publishAt ?? null)
              : "publishAt" in request.body
                ? request.body.publishAt
                : current.publishAt,
          title: "title" in request.body ? request.body.title : current.title,
        }));
        if ("content" in request.body) {
          setBaseline({ title: sentTitle, doc: sentDoc });
          setTitle((current) => (current.trim() === "" ? sentTitle : current));
        }
        setDialog(null);
        toast.success(successMessage(intent, before, answer, publishAt));
        // Saved elsewhere meanwhile (the answer says so): read it again. Clean, the newer copy is shown; with changes,
        // hers stays at its revision and her next save meets the conflict.
        if (savedElsewhere(request.body, answer, before.revision)) chapterQuery.refetch();
      } catch (error) {
        failed(error, intent, publishAt, "content" in request.body);
      } finally {
        setActiveIntent(null);
      }
    });

  saveShortcut.current = () => send("save");

  const confirmDelete = () =>
    write(async () => {
      setActiveIntent("delete");
      setDeleting(true);
      const back = () => leave.replaceWith(workHref, { state: { focusTab: "chapters" } });
      try {
        await remove.mutateAsync({ workId, chapterId });
        toast.success(t("studio.chapters.deleted"));
        back();
      } catch (error) {
        if (error?.status === 404) {
          toast.info(t("studio.chapters.alreadyDeleted"));
          back();
          return;
        }
        setDeleting(false);
        setDialog(null);
        toast.error(errorMessage(error) ?? t("studio.chapters.deleteFailed"));
      } finally {
        setActiveIntent(null);
      }
    });

  // ----- the saved copy in place of hers (conflict, «العودة إلى النسخة المحفوظة»), hers kept aside

  const loadSaved = async ({ fromConflict = false } = {}) => {
    if (reloading) return;
    setReloading(true);
    try {
      const result = await chapterQuery.refetch();
      if (!result.data) {
        toast.error(t("studio.editor.reloadFailed"));
        return;
      }
      // Her copy is taken now, before the saved one replaces it in the editor.
      if (live.current.dirty) {
        const mine = currentCopy();
        setAsides((list) => [mine, ...list]);
      }
      loadCopy(result.data);
      setDialog(null);
      window.scrollTo({ top: 0 });
      if (!fromConflict) toast.info(t("studio.editor.reverted"));
    } finally {
      setReloading(false);
    }
  };

  const restoreAside = () => {
    const [mine, ...older] = asides;
    if (!mine || !editorRef.current) return;
    // What the editor shows now goes aside in its turn if she changed it (the saved copy is on Sard anyway).
    setAsides(dirty ? [currentCopy(), ...older] : older);
    editorRef.current.chain().focus("start").setContent(mine.html, { emitUpdate: true }).run();
    setTitle(mine.title);
    toast.info(t("studio.editor.asideRestored"));
  };

  const copyText = async (copyTitle, blocks) => {
    try {
      await navigator.clipboard.writeText(plainText(copyTitle, blocks));
      toast.success(t("studio.editor.copied"));
    } catch {
      toast.error(t("studio.editor.copyFailed"));
    }
  };

  // ----- pictures

  // Pictures go up one at a time, in the order she gave them: one added while another is on its way waits its turn
  // (and she is told), never dropped. The ref decides at once (a second paste in the same moment waits too).
  const pictureQueue = useRef([]);
  const uploadingRef = useRef(false);
  const [uploading, setUploading] = useState(false);

  const uploadQueued = async () => {
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    setUploading(true);
    try {
      while (pictureQueue.current.length > 0) {
        const file = pictureQueue.current.shift();
        if (!PICTURE_TYPES.includes(file.type)) {
          toast.error(t("studio.editor.pictureType"));
          continue;
        }
        if (file.size > PICTURE_MAX_BYTES) {
          toast.error(t("studio.editor.pictureSize"));
          continue;
        }
        try {
          const url = await upload.mutateAsync({ novelId: workId, file });
          const shown = editorRef.current;
          if (!shown || shown.isDestroyed) return;
          // Where her cursor is now: after a selected picture or run of words, never in their place.
          shown.chain().focus().insertChapterImage({ src: url }).run();
        } catch (error) {
          toast.error(errorMessage(error) ?? t("studio.editor.pictureFailed"));
        }
      }
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  };

  /** Pictures picked, pasted or dropped (`at`: where they were dropped, which becomes the cursor). */
  const addPictures = (files, at) => {
    if (!files.length) return;
    const shown = editorRef.current;
    if (shown && !shown.isDestroyed && Number.isInteger(at)) {
      const { state } = shown;
      const place = TextSelection.near(state.doc.resolve(Math.max(0, Math.min(at, state.doc.content.size))));
      shown.view.dispatch(state.tr.setSelection(place));
    }
    if (uploadingRef.current) toast.info(t("studio.editor.uploadBusy"));
    pictureQueue.current.push(...files);
    uploadQueued();
  };

  // ----- dialogs

  const openDialog = (next) => setDialog(next);
  const closeDialog = () => {
    if (!writing && !reloading) setDialog(null);
  };
  // Where focus goes when a dialog closes: the button that opened it, else the text.
  const focusBack = () => primaryRef.current ?? editorRef.current?.view.dom ?? null;
  const focusText = () => editorRef.current?.view.dom ?? null;
  const busyIn = (intent) => writing && activeIntent === intent;

  const metaTitle = isNew
    ? t("studio.editor.metaTitleNew")
    : t("studio.editor.metaTitle", { title: server.title.trim() || t("studio.editor.untitled") });
  const comments = chapterComments(server.paragraphs);

  return (
    <div data-chapter-editor="">
      <PageMeta title={metaTitle} robots="noindex" />
      <div className={cx(COLUMN, "flex flex-col gap-4 pb-6")}>
        <EditorHeader
          workTitle={workTitle}
          workHref={workHref}
          chapterLabel={isNew ? t("studio.editor.headingNew") : server.title.trim() || t("studio.editor.untitled")}
          isNew={isNew}
          kind={kind}
          publishAt={server.publishAt}
          saveState={saveState}
          busy={writing ? activeIntent : null}
          canRevert={!isNew && dirty}
          moreRef={moreRef}
          primaryRef={primaryRef}
          on={{
            save: () => send("save"),
            publish: () => openDialog({ type: "publish" }),
            unpublish: () => openDialog({ type: "unpublish" }),
            schedule: () => {
              setScheduleKey((key) => key + 1);
              openDialog({ type: "schedule" });
            },
            unschedule: () => send("unschedule"),
            revert: () => loadSaved(),
            copy: () => copyText(title, blocksOf(editorRef.current?.state.doc)),
            remove: () => openDialog({ type: "delete" }),
          }}
        />
        <AsideBanner
          count={asides.length}
          onRestore={restoreAside}
          onCopy={() => copyText(asides[0].title, asides[0].blocks)}
          onDiscard={() => openDialog({ type: "discardAside" })}
        />
      </div>

      <div className="sticky top-0 z-30">
        <EditorToolbar
          // Its state is read from the editor from the start (useEditorState doesn't pick up an editor that comes later).
          key={editor ? "ready" : "waiting"}
          editor={editor}
          uploading={uploading}
          onPicture={addPictures}
          saveState={<SaveState state={saveState} compact />}
          onSave={() => send("save")}
          focusRef={toolbarFocus}
        />
        {problem && (
          <div className="bg-surface">
            <div className={cx(COLUMN, "py-1")}>
              <ProblemBanner
                problem={problem}
                onRetry={() => send(problem.intent, { publishAt: problem.publishAt })}
                onDismiss={() => setProblem(null)}
              />
            </div>
          </div>
        )}
      </div>

      <div className={cx(COLUMN, "pt-8 pb-16")}>
        <label htmlFor="chapter-title" className="sr-only">
          {t("studio.editor.titleLabel")}
        </label>
        <textarea
          ref={titleRef}
          id="chapter-title"
          rows={1}
          value={title}
          placeholder={t("studio.editor.titleLabel")}
          aria-invalid={titleTooLong || undefined}
          aria-describedby="chapter-title-message"
          onChange={(event) => setTitle(event.target.value.replace(/[\r\n]+/g, " "))}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              // The title is one line: Enter goes on to the text.
              event.preventDefault();
              editorRef.current?.commands.focus("start");
            }
          }}
          className={cx(
            "sard-editor-title block min-h-12 w-full border-b bg-transparent py-2 text-headline-sm text-on-surface outline-hidden placeholder:text-on-surface-variant",
            titleTooLong ? "border-error" : "border-outline-variant focus:border-outline-strong"
          )}
        />
        <FieldMessage
          id="chapter-title-message"
          error={titleTooLong ? t("studio.editor.titleTooLong") : null}
          count={`${formatNumber(titleLength)}/${TITLE_MAX}`}
        />
        <div id="chapter-text" className="mt-6">
          <ChapterTextEditor
            initialContent={initialHtml}
            placeholder={t("studio.editor.textPlaceholder")}
            label={t("studio.editor.textLabel")}
            describedBy="chapter-counts"
            onReady={onReady}
            onDocChange={setDoc}
            onFiles={addPictures}
            onPicturesDropped={() => toast.info(t("studio.editor.picturesDropped"))}
            onToolbar={() => toolbarFocus.current?.()}
          />
        </div>
        <EditorCounts id="chapter-counts" counts={counts} />
      </div>

      <ConfirmDialog
        open={dialog?.type === "publish"}
        onClose={closeDialog}
        onConfirm={() => send("publish")}
        loading={busyIn("publish")}
        returnFocusTo={focusBack}
        title={t("studio.editor.publishTitle")}
        message={[
          work.isDraft === true ? t("studio.editor.publishMessageHidden") : t("studio.editor.publishMessage"),
          dirty ? t("studio.editor.publishWithChanges") : null,
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel={t("studio.editor.publish")}
      />
      <ConfirmDialog
        open={dialog?.type === "unpublish"}
        onClose={closeDialog}
        onConfirm={() => send("unpublish")}
        loading={busyIn("unpublish")}
        returnFocusTo={focusBack}
        title={t("studio.editor.unpublishTitle")}
        message={[t("studio.editor.unpublishMessage"), dirty ? t("studio.editor.unpublishKeepsChanges") : null]
          .filter(Boolean)
          .join(" ")}
        confirmLabel={t("studio.editor.unpublish")}
      />
      <ConfirmDialog
        open={dialog?.type === "delete"}
        onClose={closeDialog}
        onConfirm={confirmDelete}
        destructive
        loading={busyIn("delete")}
        returnFocusTo={() => moreRef.current}
        title={t("studio.chapters.deleteTitle", { title: server.title.trim() || t("studio.chapters.untitled") })}
        message={t("studio.chapters.deleteMessage", { count: comments, formatted: formatNumber(comments) })}
        confirmLabel={t("studio.chapters.deleteConfirm")}
      />
      <ConfirmDialog
        open={dialog?.type === "discardAside"}
        onClose={closeDialog}
        onConfirm={() => {
          setAsides((list) => list.slice(1));
          setDialog(null);
        }}
        destructive
        returnFocusTo={focusText}
        title={t("studio.editor.asideDiscardTitle")}
        message={t("studio.editor.asideDiscardMessage")}
        confirmLabel={t("studio.editor.asideDiscardConfirm")}
      />
      <CommentLossDialog
        risk={dialog?.type === "comments" ? dialog.risk : null}
        busy={writing && Boolean(activeIntent)}
        onClose={closeDialog}
        onConfirm={() => send(dialog.intent, { publishAt: dialog.publishAt, confirmed: true })}
        returnFocusTo={focusText}
      />
      <ConflictDialog
        open={dialog?.type === "conflict"}
        loading={reloading}
        onClose={closeDialog}
        onLoad={() => loadSaved({ fromConflict: true })}
        onCopy={() => copyText(title, blocksOf(editorRef.current?.state.doc))}
        returnFocusTo={focusText}
      />
      <ScheduleSheet
        open={dialog?.type === "schedule"}
        openKey={scheduleKey}
        current={kind === "scheduled" ? server.publishAt : null}
        hiddenNovel={work.isDraft === true}
        withChanges={dirty}
        busy={busyIn("schedule")}
        onClose={closeDialog}
        onSubmit={(publishAt) => send("schedule", { publishAt })}
        returnFocusTo={() => moreRef.current}
      />
      {leave.dialog}
    </div>
  );
};

export default ChapterEditor;
