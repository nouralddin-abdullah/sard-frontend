import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import { formatNumber } from "./format";
import Icon from "./Icon";

const STEP = "relative inline-flex h-10 items-center gap-1 rounded-full px-3 text-label-lg state-layer hit-target";
const NUMBER =
  "relative inline-flex size-10 items-center justify-center rounded-full text-label-lg tabular-nums state-layer hit-target";

/** The pages to show: the first, the last, the current one and its neighbours, with null where a gap («…») goes. */
const pageList = (page, total) => {
  const wanted = new Set([1, total, page - 1, page, page + 1].filter((n) => n >= 1 && n <= total));
  const sorted = [...wanted].sort((a, b) => a - b);
  const list = [];
  sorted.forEach((n, index) => {
    if (index > 0) {
      const gap = n - sorted[index - 1];
      // A single hidden page is shown rather than «…».
      if (gap === 2) list.push(n - 1);
      else if (gap > 2) list.push(null);
    }
    list.push(n);
  });
  return list;
};

/**
 * Page links for a list paged by URL (docs/design/web-design-system.md §11.13): «السابق», the numbers, «التالي», all
 * real <a href> built from the current URL with only `page` changed (every other param stays; page 1 drops `page`).
 * Desktop shows the first, the last and the current page ±1 with «…» between; mobile shows «صفحة 3 من 12» instead.
 * The page's canonical and robots logic stays where it is.
 */
const Pagination = ({ page, totalPages, param = "page", className }) => {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  if (!Number.isFinite(totalPages) || totalPages <= 1) return null;
  // A bad ?page (letters, empty) counts as page 1, never as NaN in the links.
  const requested = Math.trunc(Number(page));
  const current = Number.isFinite(requested) ? Math.min(Math.max(1, requested), totalPages) : 1;

  const hrefFor = (n) => {
    const params = new URLSearchParams(search);
    if (n <= 1) params.delete(param);
    else params.set(param, String(n));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const step = (n, label, icon, iconFirst) => {
    const content = iconFirst ? (
      <>
        <Icon icon={icon} size={20} mirror />
        {label}
      </>
    ) : (
      <>
        {label}
        <Icon icon={icon} size={20} mirror />
      </>
    );
    if (n < 1 || n > totalPages) {
      return (
        <span aria-disabled="true" className={cx(STEP, "text-on-surface/38")}>
          {content}
        </span>
      );
    }
    return (
      <Anchor href={hrefFor(n)} rel={n < current ? "prev" : "next"} className={cx(STEP, "text-on-surface")}>
        {content}
      </Anchor>
    );
  };

  return (
    <nav
      aria-label={t("ui.pagination.label")}
      className={cx("flex items-center justify-between gap-2 md:justify-center", className)}
    >
      {step(current - 1, t("ui.previous"), ChevronLeft, true)}
      <ol className="hidden items-center gap-2 md:flex">
        {pageList(current, totalPages).map((n, index) =>
          n === null ? (
            <li
              key={`gap-${index}`}
              aria-hidden="true"
              className="inline-flex size-10 items-center justify-center text-label-lg text-on-surface-variant"
            >
              …
            </li>
          ) : (
            <li key={n}>
              <Anchor
                href={hrefFor(n)}
                aria-current={n === current ? "page" : undefined}
                aria-label={t("ui.pagination.page", { page: formatNumber(n) })}
                className={cx(NUMBER, n === current ? "bg-primary text-on-primary" : "text-on-surface")}
              >
                {formatNumber(n)}
              </Anchor>
            </li>
          )
        )}
      </ol>
      <span className="text-body-md text-on-surface-variant md:hidden">
        {t("ui.pagination.pageOf", { page: formatNumber(current), total: formatNumber(totalPages) })}
      </span>
      {step(current + 1, t("ui.next"), ChevronRight, false)}
    </nav>
  );
};

export default Pagination;
