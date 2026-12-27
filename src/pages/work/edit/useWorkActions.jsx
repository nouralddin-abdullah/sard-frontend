import { useEffect, useRef, useState } from "react";
import { EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useDeleteWork } from "../../../hooks/work/useDeleteWork";
import { useWorkVisibility } from "../../../hooks/work/useWorkVisibility";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import TextField from "../../../ui/TextField";
import { errorMessage } from "../../../ui/error-message";
import { deletedAlready, titleTyped } from "../studio/work-actions.js";
import { isHidden } from "../studio/works-filter.js";
import useSingleFlight from "../studio/useSingleFlight";

const TYPED_ID = "delete-work-title";
// The line that asks for the title, and the title, which the field points at (aria-describedby).
const PROMPT_ID = "delete-work-prompt";
const NAME_ID = "delete-work-name";

/** The failure's words: the API's own, unless it only says the operation failed (its words say «مسودة», not hiding). */
const failure = (error, fallback) => (error?.code === "OperationFailed" ? null : errorMessage(error)) ?? fallback;

/**
 * What she does to the whole novel from its work page (the app's «⋮» on its workspace, and its dialogs, word for word):
 *
 * - «نشر الرواية» (a hidden novel): asks first, saying readers will find it and whether it has a chapter to read yet.
 * - «إخفاء الرواية» (a public one): asks first, saying what readers lose and that everything stays for when it comes back.
 * - «حذف الرواية»: asks, says it can't be undone and what goes with it, offers to hide it instead (while it is public:
 *   hiding keeps everything), and holds «حذف الرواية نهائيًا» until she has typed the title (titleTyped; Enter in the
 *   field confirms then). Done, or gone already (the API's 404, deletedAlready: deleted in the app or another window),
 *   `onDeleted` takes her away, unless she has left the page meanwhile: then the toast says so wherever she is.
 *
 * Each is one request per press (useSingleFlight); a failure says so in a toast and the dialog stays to try again.
 * Returns the askers for the header (`askPublish`, `askHide`, `askDelete`), `busy` while one runs, `menuTrigger` (a
 * ref for the header's «⋮»: focus goes there once publishing has taken away the hidden notice whose button asked), and
 * the `dialogs` to render.
 */
const useWorkActions = ({ work, title, publishedCount, onDeleted }) => {
  const { t } = useTranslation();
  const visibility = useWorkVisibility();
  const remove = useDeleteWork();
  const [changeVisibility, changing] = useSingleFlight();
  const [runDelete, deleting] = useSingleFlight();
  const [asking, setAsking] = useState(null);
  const [typed, setTyped] = useState("");
  const hidden = isHidden(work);
  const typedRight = titleTyped(typed, work.title);
  const menuTrigger = useRef(null);
  // Published: the notice and its «نشر الرواية» are gone, so the dialog gives focus to the «⋮» rather than to <body>.
  const published = useRef(false);
  // A delete answers after she has left the page (Back, a link): the page is gone, so it takes her nowhere.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const ask = (what) => {
    setTyped("");
    published.current = false;
    setAsking(what);
  };
  const close = () => setAsking(null);

  const setHidden = (next) =>
    changeVisibility(async () => {
      try {
        await visibility.mutateAsync({ workId: work.id, hidden: next });
        if (!next) published.current = true;
        setAsking(null);
        toast.success(next ? t("studio.novelActions.hidden") : t("studio.novelActions.published"));
      } catch (error) {
        toast.error(failure(error, next ? t("studio.novelActions.hideFailed") : t("studio.novelActions.publishFailed")));
      }
    });

  // She chose to hide it rather than delete it: that is her answer, so it is done without asking again (the app's way).
  const hideInstead = () => {
    setAsking(null);
    setHidden(true);
  };

  const confirmDelete = () =>
    runDelete(async () => {
      if (!titleTyped(typed, work.title)) return;
      const gone = () => {
        if (!mounted.current) return;
        setAsking(null);
        onDeleted();
      };
      try {
        await remove.mutateAsync({ workId: work.id });
        toast.success(t("studio.novelActions.deleted"));
        gone();
      } catch (error) {
        if (deletedAlready(error)) {
          toast.info(t("studio.novelActions.alreadyDeleted"));
          gone();
          return;
        }
        toast.error(failure(error, t("studio.novelActions.deleteFailed")));
      }
    });

  const dialogs = (
    <>
      <ConfirmDialog
        open={asking === "publish"}
        onClose={close}
        onConfirm={() => setHidden(false)}
        loading={changing}
        returnFocusTo={() => (published.current ? menuTrigger.current : null)}
        title={t("studio.novelActions.publishTitle")}
        message={[
          t("studio.novelActions.publishShows"),
          publishedCount > 0 ? t("studio.novelActions.publishChapters") : t("studio.novelActions.publishNoChapters"),
        ].join(" ")}
        confirmLabel={t("studio.novelActions.publish")}
      />
      <ConfirmDialog
        open={asking === "hide"}
        onClose={close}
        onConfirm={() => setHidden(true)}
        loading={changing}
        title={t("studio.novelActions.hideTitle")}
        message={[
          t("studio.novelActions.hideNoOpen"),
          t("studio.novelActions.hideLeaves"),
          t("studio.novelActions.hideKeeps"),
        ].join(" ")}
        confirmLabel={t("studio.novelActions.hide")}
      />
      <ConfirmDialog
        open={asking === "delete"}
        onClose={close}
        onConfirm={confirmDelete}
        destructive
        loading={deleting}
        confirmDisabled={!typedRight}
        initialFocus={`#${TYPED_ID}`}
        title={t("studio.novelActions.deleteTitle")}
        message={[t("studio.novelActions.deleteGone"), t("studio.novelActions.deleteWith")].join(" ")}
        confirmLabel={t("studio.novelActions.deleteConfirm")}
      >
        {!hidden && (
          <div className="mt-4 flex flex-col items-start gap-1">
            <p className="text-body-md text-on-surface-variant">{t("studio.novelActions.deleteHideInstead")}</p>
            <Button variant="text" size="compact" icon={EyeOff} onClick={hideInstead} disabled={deleting} className="-ms-3">
              {t("studio.novelActions.deleteHideAction")}
            </Button>
          </div>
        )}
        {/* Not a <form>: the Sheet keeps this dialog in the page while it is closed, and the page has one form (its
            details). Enter in the field confirms once the title is typed. */}
        <div className="mt-4 flex flex-col gap-3">
          <div className="text-body-md text-on-surface">
            <p id={PROMPT_ID}>{t("studio.novelActions.deleteTypePrompt")}</p>
            {/* Its own line: a title mixing Arabic and English keeps its own order. */}
            <p id={NAME_ID} dir="auto" className="font-bold break-words">
              {title}
            </p>
          </div>
          <TextField
            id={TYPED_ID}
            label={t("studio.novelActions.deleteTypeLabel")}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (typedRight) confirmDelete();
            }}
            aria-describedby={`${PROMPT_ID} ${NAME_ID}`}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            dir="auto"
            disabled={deleting}
          />
        </div>
      </ConfirmDialog>
    </>
  );

  return {
    hidden,
    busy: changing || deleting,
    changing,
    askPublish: () => ask("publish"),
    askHide: () => ask("hide"),
    askDelete: () => ask("delete"),
    menuTrigger,
    dialogs,
  };
};

export default useWorkActions;
