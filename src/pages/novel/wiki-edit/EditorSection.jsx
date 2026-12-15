import { useId } from "react";
import { useTranslation } from "react-i18next";
import Pill from "../../../ui/Pill";
import { cx } from "../../../utils/cx";

/**
 * One part of the entry editor: its h2 (the section header's type), «لم يُحفظ» beside it while it has unsaved changes
 * (a quiet pill: a fact, not the accent), a line about what it is, and its action at the end (under it on a phone).
 * `id` is the anchor the page's header links to.
 */
const EditorSection = ({ id, title, description, action, unsaved = false, children, className }) => {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <section id={id} aria-labelledby={headingId} className={cx("flex scroll-mt-6 flex-col gap-4", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={headingId} className="text-title-md text-on-surface lg:text-title-lg">
              {title}
            </h2>
            {unsaved && <Pill>{t("wikiEditor.unsavedTag")}</Pill>}
          </div>
          {description && <p className="max-w-text text-body-sm text-on-surface-variant">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
};

export default EditorSection;
