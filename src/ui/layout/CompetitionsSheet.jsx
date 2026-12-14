import { useTranslation } from "react-i18next";
import Anchor from "../Anchor";
import Pill from "../Pill";
import Sheet from "../Sheet";
import { useCompetitionLinks } from "./useCompetitionLinks";

const ROW = "relative flex min-h-12 items-center gap-2 px-4 text-label-lg text-on-surface state-layer";

/**
 * المسابقات below 1024, where the header has no menu for it (docs/design/web-design-system.md §11.3): a second sheet from
 * the account menu with the same links as the desktop menu. A list of links, so Tab moves through it; the sheet keeps
 * focus inside and gives it back on close.
 */
const CompetitionsSheet = ({ open, onClose }) => {
  const { t } = useTranslation();
  const { competitions, rules, isLoading, isError } = useCompetitionLinks();

  let status = null;
  if (isLoading) status = t("ui.shell.contests.loading");
  else if (isError) status = t("ui.shell.contests.error");
  else if (competitions.length === 0) status = t("ui.shell.contests.none");

  const link = (item) => (
    <li key={item.key}>
      <Anchor href={item.href} onClick={onClose} className={ROW}>
        <span dir="auto" className="min-w-0 truncate">
          {item.name}
        </span>
        {item.status && <Pill>{item.status}</Pill>}
      </Anchor>
    </li>
  );

  return (
    <Sheet open={open} onClose={onClose} title={t("ui.shell.contests.menu")}>
      <ul className="-mx-4 md:-mx-6">
        {competitions.map(link)}
        {status && (
          <li
            role={isError ? "alert" : undefined}
            className="flex min-h-12 items-center px-4 text-label-lg text-on-surface-variant"
          >
            {status}
          </li>
        )}
      </ul>
      <div role="separator" className="-mx-4 my-2 h-px bg-outline-variant md:-mx-6" />
      <ul className="-mx-4 md:-mx-6">{rules.map(link)}</ul>
    </Sheet>
  );
};

export default CompetitionsSheet;
