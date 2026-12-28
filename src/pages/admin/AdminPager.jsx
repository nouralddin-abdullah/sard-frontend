import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import { formatNumber } from "../../ui/format";

/**
 * Back and on through an admins' list; `hrefOf(page)` is a page's address. A list that is worked through in order needs
 * no numbers. (With them, the genre page's Pagination would leave its file for one of its own, a request more for its
 * readers.)
 */
const AdminPager = ({ page, total, hrefOf }) => {
  const { t } = useTranslation();
  if (total <= 1) return null;
  return (
    <nav aria-label={t("ui.pagination.label")} className="flex items-center justify-between gap-3">
      <Button href={hrefOf(page - 1)} disabled={page <= 1} variant="tonal" size="compact" icon={ChevronLeft} mirror>
        {t("ui.previous")}
      </Button>
      <p className="text-body-md text-on-surface-variant">{t("ui.pagination.pageOf", { page: formatNumber(page), total: formatNumber(total) })}</p>
      <Button href={hrefOf(page + 1)} disabled={page >= total} variant="tonal" size="compact" trailingIcon={ChevronRight} mirror>
        {t("ui.next")}
      </Button>
    </nav>
  );
};

export default AdminPager;
