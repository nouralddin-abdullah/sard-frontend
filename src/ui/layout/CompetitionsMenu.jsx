import { useTranslation } from "react-i18next";
import { ChevronDown } from "lucide-react";
import { cx } from "../../utils/cx";
import Icon from "../Icon";
import Menu from "../Menu";
import MenuItem from "../MenuItem";
import MenuSeparator from "../MenuSeparator";
import Pill from "../Pill";
import NavIndicator from "./NavIndicator";
import { useCompetitionLinks } from "./useCompetitionLinks";

/**
 * المسابقات in the desktop header (docs/design/web-design-system.md §11.1): a menu that opens on click, Enter or Space,
 * never on hover. The competitions with a neutral status pill, then the rules pages; every item is a link. While the
 * list loads, or if it failed, a disabled row says so (a failure is never shown as "no competitions"), and opening the
 * menu again retries.
 */
const CompetitionsMenu = ({ active, linkClassName }) => {
  const { t } = useTranslation();
  const { competitions, rules, isLoading, isError, refetch } = useCompetitionLinks();

  let status = null;
  if (isLoading) status = t("ui.shell.contests.loading");
  else if (isError) status = t("ui.shell.contests.error");
  else if (competitions.length === 0) status = t("ui.shell.contests.none");

  return (
    <Menu
      label={t("ui.shell.contests.menu")}
      placement="bottom-start"
      className="md:w-80"
      trigger={({ onClick, ...props }) => (
        <button
          type="button"
          {...props}
          onClick={(event) => {
            if (isError) refetch();
            onClick?.(event);
          }}
          className={cx(
            linkClassName,
            "gap-1",
            active ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface aria-expanded:text-on-surface"
          )}
        >
          {t("ui.shell.nav.contests")}
          <Icon icon={ChevronDown} size={16} />
          {active && <NavIndicator />}
        </button>
      )}
    >
      {competitions.map((competition) => (
        <MenuItem key={competition.key} href={competition.href}>
          <span className="flex min-w-0 items-center gap-2">
            <span dir="auto" className="min-w-0 truncate">
              {competition.name}
            </span>
            <Pill>{competition.status}</Pill>
          </span>
        </MenuItem>
      ))}
      {status && <MenuItem disabled>{status}</MenuItem>}
      <MenuSeparator />
      {rules.map((rule) => (
        <MenuItem key={rule.key} href={rule.href}>
          {rule.name}
        </MenuItem>
      ))}
    </Menu>
  );
};

export default CompetitionsMenu;
