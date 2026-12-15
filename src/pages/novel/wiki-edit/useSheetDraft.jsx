import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../ui/ConfirmDialog";

/**
 * A sheet whose typed text is hers until she saves it or chooses to throw it away (the article sheet's way, for the
 * small sheets: a caption, a picture, an attribute, a relationship). The sheet empties or fills itself when a new
 * `session` starts, never on a mere reopening, so:
 *
 * - closing it with ×, Escape or the backdrop while it holds unsaved text closes it and asks «تجاهل ما كتبته؟»:
 *   «متابعة الكتابة» opens it again as she left it, «تجاهل» starts a new session (the sheet clears itself);
 * - opening it again while it holds unsaved text brings that text back first (whatever row she opened it from);
 * - a write that fails after the sheet closed (it can't close while its save runs: the × and Escape are off then)
 *   keeps the text for the next opening.
 *
 * `part` names it for the page's leave guard (`onDirty(part, dirty)`). Returns { open, isOpen() (now, for after an
 * await), session, item, dirty, isDirty() (now, before a re-render), setDirty (the sheet's onDirtyChange), openFor(item), replace(item) (from scratch, once
 * she chose to leave her text), onClose(texts) (the sheet's; `texts` { title, message, confirmLabel, cancelLabel }
 * replace the question, for a state that needs other words: a relationship stored backwards), done() (after a save),
 * dialog }.
 */
const useSheetDraft = (part, onDirty) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const [item, setItem] = useState(null);
  const [dirty, setDirtyState] = useState(false);
  const [question, setQuestion] = useState(null);
  const openRef = useRef(open);
  openRef.current = open;
  // What the sheet last said, at once: a close that comes before the page has re-rendered (Escape right after typing)
  // still knows the sheet holds unsaved text.
  const dirtyRef = useRef(false);
  const setDirty = useCallback((value) => {
    dirtyRef.current = Boolean(value);
    setDirtyState(Boolean(value));
  }, []);

  useEffect(() => onDirty(part, dirty), [onDirty, part, dirty]);

  const openFor = (next) => {
    if (!dirtyRef.current) {
      setItem(next);
      setSession((current) => current + 1);
    }
    setOpen(true);
  };

  /** The sheet closed itself (×, Escape, backdrop): unsaved text asks first. `texts` overrides the question. */
  const onClose = (texts) => {
    setOpen(false);
    if (dirtyRef.current || texts) {
      setQuestion(
        texts ?? {
          title: t("wikiEditor.discard.title"),
          message: t("wikiEditor.discard.message"),
          confirmLabel: t("wikiEditor.discard.confirm"),
          cancelLabel: t("wikiEditor.discard.keep"),
        }
      );
    }
  };

  const done = () => setOpen(false);

  /** Opens it on `next` from scratch, whatever it held (once she chose to leave her text). */
  const replace = (next) => {
    setItem(next);
    setSession((current) => current + 1);
    setDirty(false);
    setOpen(true);
  };

  const keep = () => {
    setQuestion(null);
    setOpen(true);
  };

  const discard = () => {
    setQuestion(null);
    setSession((current) => current + 1);
    setDirty(false);
  };

  const dialog = (
    <ConfirmDialog
      open={Boolean(question)}
      onClose={keep}
      onConfirm={discard}
      destructive
      title={question?.title ?? ""}
      message={question?.message}
      confirmLabel={question?.confirmLabel ?? ""}
      cancelLabel={question?.cancelLabel}
    />
  );

  return {
    open,
    isOpen: () => openRef.current,
    session,
    item,
    dirty,
    isDirty: () => dirtyRef.current,
    setDirty,
    openFor,
    replace,
    onClose,
    done,
    dialog,
  };
};

export default useSheetDraft;
