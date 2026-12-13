import { useTranslation } from "react-i18next";

/**
 * A region that is loading (docs/design/web-design-system.md §11.12): aria-busy, with «جارٍ التحميل…» for screen
 * readers, around Skeleton shapes. Show it for loads longer than about 300ms; keep the old content for shorter ones.
 */
const SkeletonRegion = ({ as = "div", label, className, children }) => {
  const { t } = useTranslation();
  const Element = as;
  return (
    <Element aria-busy="true" className={className}>
      <span className="sr-only">{label ?? t("ui.loading")}</span>
      {children}
    </Element>
  );
};

export default SkeletonRegion;
