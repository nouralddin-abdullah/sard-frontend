import { CloudAlert, CloudCheck, CloudUpload, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import Icon from "../../../ui/Icon";
import Spinner from "../../../ui/Spinner";
import { cx } from "../../../utils/cx";

/**
 * Where her words are (the app's editor bar: «محفوظ على سرد», «جارٍ الحفظ…»): `state` is "saving", "publishing",
 * "failed" (a write failed and the changes are still only here), "unsaved", "new" (a new chapter, nothing saved yet)
 * or "saved". The header's line is the one screen readers hear (role="status"); the toolbar's `compact` copy is for
 * the eye only, a word beside its icon from sm.
 */
const SaveState = ({ state, compact = false, className }) => {
  const { t } = useTranslation();
  const label = {
    saving: [t("studio.editor.state.saving"), t("studio.editor.state.savingShort")],
    publishing: [t("studio.editor.state.publishing"), t("studio.editor.state.savingShort")],
    failed: [t("studio.editor.state.unsaved"), t("studio.editor.state.unsavedShort")],
    unsaved: [t("studio.editor.state.unsaved"), t("studio.editor.state.unsavedShort")],
    new: [t("studio.editor.state.notSavedYet"), t("studio.editor.state.unsavedShort")],
    saved: [t("studio.editor.state.saved"), t("studio.editor.state.savedShort")],
  }[state];
  const busy = state === "saving" || state === "publishing";
  const icon = state === "failed" ? CloudAlert : state === "saved" ? CloudCheck : busy ? CloudUpload : PenLine;

  if (compact) {
    return (
      <span aria-hidden="true" className={cx("flex items-center gap-1 px-1 text-body-sm text-on-surface-variant", className)}>
        {busy ? <Spinner size={16} /> : <Icon icon={icon} size={16} className={state === "failed" ? "text-error" : undefined} />}
        <span className="hidden whitespace-nowrap sm:inline">{label[1]}</span>
      </span>
    );
  }

  return (
    <p
      role="status"
      data-testid="save-status"
      data-state={state}
      className={cx("flex items-center gap-1 text-body-sm text-on-surface-variant", className)}
    >
      <Icon icon={icon} size={16} className={state === "failed" ? "text-error" : undefined} />
      <span>{label[0]}</span>
    </p>
  );
};

export default SaveState;
