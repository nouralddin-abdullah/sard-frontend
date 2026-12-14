import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import ChoiceChips from "../../ui/ChoiceChips";
import IconButton from "../../ui/IconButton";
import TextField from "../../ui/TextField";

/**
 * The studio's filters (docs/design/page-inventory.md Phase 5A): the title search, the status as chips («الكل»,
 * «مستمرة», «مكتملة», and «متوقفة» or «مخفية» when a novel is one; works-filter.js) and «تحديث» to read her novels
 * again. Chips scroll sideways on phones and wrap from lg.
 */
const WorkFilters = ({ options, filter, onFilterChange, search, onSearchChange, onRefresh, refreshing = false }) => {
  const { t } = useTranslation();
  const label = (value) => {
    if (value === "all") return t("studio.dashboard.all");
    if (value === "hidden") return t("studio.work.hidden");
    return t(`ui.novel.status.${value}`);
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <ChoiceChips
        label={t("studio.dashboard.filters")}
        layout="scroll"
        value={filter}
        onChange={onFilterChange}
        options={options.map((value) => ({ value, label: label(value) }))}
        className="lg:order-last"
      />
      <div className="flex items-start gap-2 lg:w-96">
        <TextField
          type="search"
          label={t("studio.dashboard.search")}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          enterKeyHint="search"
          autoComplete="off"
          className="min-w-0 flex-1"
        />
        <span className="flex h-14 items-center">
          <IconButton
            icon={RotateCw}
            label={t("studio.dashboard.refresh")}
            onClick={onRefresh}
            disabled={refreshing}
            className={refreshing ? "[&_svg]:animate-spin" : undefined}
          />
        </span>
      </div>
    </div>
  );
};

export default WorkFilters;
