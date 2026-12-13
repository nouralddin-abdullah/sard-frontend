import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import Icon from "./Icon";

/**
 * The trail above a page's h1 (docs/design/web-design-system.md §11.13): links in body-sm on-surface-variant, mirrored
 * chevrons between them, the last item plain on-surface text with aria-current="page". One line that scrolls sideways
 * on mobile. Trails mirror the SEO worker's BreadcrumbList; the SPA adds no JSON-LD.
 *
 *   <Breadcrumbs items={[{ label: "سرد", href: "/" }, { label: "روايات فانتازيا", href: "/genre/fantasy" }, { label: title }]} />
 */
const Breadcrumbs = ({ items, className }) => {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("ui.breadcrumbs")} className={cx("-my-3 overflow-x-auto py-3 scrollbar-none", className)}>
      <ol className="flex items-center gap-1 whitespace-nowrap text-body-sm">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${index}-${item.label}`} className="flex shrink-0 items-center gap-1">
              {last || !item.href ? (
                <span
                  aria-current={last ? "page" : undefined}
                  className={last ? "text-on-surface" : "text-on-surface-variant"}
                >
                  {item.label}
                </span>
              ) : (
                <Anchor href={item.href} className="relative text-on-surface-variant hit-target hover:text-on-surface">
                  {item.label}
                </Anchor>
              )}
              {!last && <Icon icon={ChevronRight} size={14} mirror className="text-on-surface-variant" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;
