import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import Button from "./Button";

/**
 * A section's header (docs/design/web-design-system.md §11.7): the h2 at the start (title-md, title-lg from lg), then
 * at the end «عرض الكل» as a compact text link with a mirrored chevron (only when `href` is a real page), then any
 * `actions` (a shelf's previous/next buttons on desktop). 12 above the content.
 */
const SectionHeader = ({ title, id, href, seeAllLabel, as = "h2", actions, className }) => {
  const { t } = useTranslation();
  const Heading = as;
  return (
    <div className={cx("mb-3 flex min-h-10 items-center gap-2", className)}>
      <Heading id={id} className="min-w-0 flex-1 text-title-md text-on-surface lg:text-title-lg">
        {title}
      </Heading>
      {href && (
        <Button
          href={href}
          variant="text"
          size="compact"
          trailingIcon={ChevronRight}
          mirror
          className="-me-3 hit-target"
        >
          {seeAllLabel ?? t("ui.seeAll")}
        </Button>
      )}
      {actions}
    </div>
  );
};

export default SectionHeader;
