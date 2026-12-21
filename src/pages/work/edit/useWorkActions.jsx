import { useState } from "react";
import { EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useDeleteWork } from "../../../hooks/work/useDeleteWork";
import { useWorkVisibility } from "../../../hooks/work/useWorkVisibility";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import TextField from "../../../ui/TextField";
import { errorMessage } from "../../../ui/error-message";
import { titleTyped } from "../studio/work-actions.js";
import { isHidden } from "../studio/works-filter.js";
import useSingleFlight from "../studio/useSingleFlight";

const TYPED_ID = "delete-work-title";

/** The failure's words: the API's own, unless it only says the operation failed (its words say «مسودة», not hiding). */
const failure = (error, fallback) => (error?.code === "OperationFailed" ? null : errorMessage(error)) ?? fallback;

/**
 * What she does to the whole novel from its work page (the app's «⋮» on its workspace, and its dialogs, word for word):
 *
 * - «نشر الرواية» (a hidden novel): asks first, saying readers will find it and whether it has a chapter to read yet.
 * - «إخفاء الرواية» (a public one): asks first, saying what readers lose and that everything stays for when it comes back.
 * - «حذف الرواية»: asks, says it can't be undone and what goes with it, offers to hide it instead (while it is public:
 *   hiding keeps everything), and holds «حذف الرواية نهائيًا» until she has typed the title (titleTyped). Done, or gone
 *   already (404: deleted in the app or another window), `onDeleted` takes her away.
 *
 * Each is one request per press (useSingleFlight); a failure says so in a toast and the dialog stays to try again.
 * Returns the askers for the header (`askPublish`, `askHide`, `askDelete`), `busy` while one runs, and the `dialogs`
 * to render.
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

  const ask = (what) => {
    setTyped("");
    setAsking(what);
  };
  const close = () => setAsking(null);

  const setHidden = (next) =>
    changeVisibility(async () => {
      try {
        await visibility.mutateAsync({ workId: work.id, hidden: next });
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
      try {
        await remove.mutateAsync({ workId: work.id });
        setAsking(null);
        toast.success(t("studio.novelActions.deleted"));
        onDeleted();
      } catch (error) {
        if (error?.status === 404) {
          setAsking(null);
          toast.info(t("studio.novelActions.alreadyDeleted"));
          onDeleted();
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
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (typedRight) confirmDelete();
          }}
        >
          <p className="text-body-md text-on-surface">
            {t("studio.novelActions.deleteTypePrompt")}{" "}
            <bdi dir="auto" className="font-bold">
              {title}
            </bdi>
          </p>
          <TextField
            id={TYPED_ID}
            label={t("studio.novelActions.deleteTypeLabel")}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            dir="auto"
            disabled={deleting}
          />
        </form>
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
    dialogs,
  };
};

export default useWorkActions;
