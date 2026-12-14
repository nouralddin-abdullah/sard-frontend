import { useId } from "react";
import { Award, CalendarDays, Check, ChevronRight, Info, ListChecks, Scale, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Card from "../../../ui/Card";
import { formatDate, formatNumber } from "../../../ui/format";
import Icon from "../../../ui/Icon";
import { cx } from "../../../utils/cx";
import { entryRules, formatPrize, prizePlaces, scheduleRows } from "./competition-state";

/** A detail card: its h2 (title-md, with a 20 icon) and the content under it. */
const Panel = ({ icon, title, children, className }) => {
  const id = useId();
  return (
    <Card as="section" aria-labelledby={id} className={cx("flex flex-col gap-3", className)}>
      <h2 id={id} className="flex items-center gap-2 text-title-md text-on-surface">
        <Icon icon={icon} size={20} className="text-on-surface-variant" />
        {title}
      </h2>
      {children}
    </Card>
  );
};

/**
 * «المواعيد»: participation, judging and the results, each with its dates, the one happening now marked as the site
 * marks a current row (one tone up, the accent bar at the inline start, «الآن» in accent text, aria-current="step"):
 * participation while open, judging while judged, the results once it ended, none before it opens.
 */
const Schedule = ({ competition }) => {
  const { t } = useTranslation();
  const rows = scheduleRows(competition);
  if (!rows.length) return null;
  const when = (row) => {
    const start = formatDate(row.start);
    const end = formatDate(row.end);
    if (start && end) return t("contest.schedule.range", { start, end });
    return start || end;
  };
  return (
    <Panel icon={CalendarDays} title={t("contest.schedule.title")}>
      <ol className="flex flex-col gap-1">
        {rows.map((row) => (
          <li
            key={row.key}
            aria-current={row.current ? "step" : undefined}
            className={cx("relative flex flex-col rounded-input px-3 py-2", row.current && "bg-surface-container-high")}
          >
            {row.current && (
              <span aria-hidden="true" className="absolute inset-y-2 start-0 w-0.75 rounded-full bg-accent" />
            )}
            <span className="flex items-center gap-2 text-body-md text-on-surface-variant">
              {t(`contest.schedule.${row.key}`)}
              {row.current && <span className="text-label-md text-accent-text">{t("contest.schedule.now")}</span>}
            </span>
            <span className="text-title-sm text-on-surface">{when(row)}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
};

/** «الجوائز»: the three places by weight (first place larger), never gold, silver or bronze; the total under them. */
const Prizes = ({ competition }) => {
  const { t } = useTranslation();
  const places = prizePlaces(competition);
  const total = Number(competition.totalPrize) || 0;
  if (!places.length && !total) return null;
  return (
    <Panel icon={Award} title={t("contest.prizes.title")}>
      {places.length > 0 && (
        <ol className="grid grid-cols-3 gap-2">
          {places.map((prize) => (
            <li key={prize.place} className="flex flex-col items-center gap-0.5 rounded-input bg-surface-container-high px-2 py-3 text-center">
              <span className={cx("text-on-surface tabular-nums", prize.place === 1 ? "text-title-lg font-extrabold" : "text-title-md font-bold")}>
                {formatPrize(prize.amount)}
              </span>
              <span className="text-label-md text-on-surface-variant">{t(`contest.prizes.place${prize.place}`)}</span>
            </li>
          ))}
        </ol>
      )}
      {total > 0 && <p className="text-body-md text-on-surface-variant">{t("contest.prizes.total", { amount: formatPrize(total) })}</p>}
    </Panel>
  );
};

/** «شروط المشاركة»: the published chapters a novel needs and its greatest age, as the API sets them. */
const EntryRules = ({ competition }) => {
  const { t } = useTranslation();
  const { minChapters, maxNovelAgeDays } = entryRules(competition);
  const items = [
    minChapters && t("contest.rules.minChapters", { count: minChapters, formatted: formatNumber(minChapters) }),
    maxNovelAgeDays && t("contest.rules.maxAge", { count: maxNovelAgeDays, formatted: formatNumber(maxNovelAgeDays) }),
  ].filter(Boolean);
  if (!items.length) return null;
  return (
    <Panel icon={ListChecks} title={t("contest.rules.title")}>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-body-lg text-on-surface">
            <Icon icon={Check} size={20} className="mt-0.5 text-on-surface-variant" />
            {item}
          </li>
        ))}
      </ul>
    </Panel>
  );
};

const RULE_PAGES = [
  { key: "judgingCriteria", href: "/contests/judging-criteria", icon: Scale },
  { key: "winningRules", href: "/contests/winning-rules", icon: Trophy },
  { key: "importantNotes", href: "/contests/important-notes", icon: Info },
];

/**
 * «قواعد المسابقات»: the three rules pages every competition shares, as whole-card links (`current`, a path, marks the
 * page she is on as a current row is marked: one tone up, the accent bar at the inline start, no chevron). Three across from md, or one under another with `columns={1}` (the rules pages' reading column).
 */
export const RulePageLinks = ({ current, columns = 3, className }) => {
  const { t } = useTranslation();
  const id = useId();
  return (
    <nav aria-labelledby={id} className={className}>
      <h2 id={id} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
        {t("contest.pages.title")}
      </h2>
      <ul className={cx("grid gap-3", columns === 3 && "md:grid-cols-3 lg:gap-4")}>
        {RULE_PAGES.map((page) => {
          const here = current === page.href;
          return (
            <li key={page.key} className="min-w-0">
              <Anchor
                href={page.href}
                aria-current={here ? "page" : undefined}
                className={cx(
                  "relative flex h-full items-center gap-3 overflow-hidden rounded-card p-4 state-layer lg:p-5",
                  here ? "bg-surface-container-high" : "bg-surface-container"
                )}
              >
                {here && <span aria-hidden="true" className="absolute inset-y-0 start-0 w-0.75 bg-accent" />}
                <span
                  className={cx(
                    "flex size-12 shrink-0 items-center justify-center rounded-full",
                    here ? "bg-surface-container-highest" : "bg-surface-container-high"
                  )}
                >
                  <Icon icon={page.icon} size={24} className="text-on-surface" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-title-sm text-on-surface">{t(`contest.pages.${page.key}`)}</span>
                  <span className="text-body-sm text-on-surface-variant">{t(`contest.pages.${page.key}Text`)}</span>
                </span>
                {!here && <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />}
              </Anchor>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

/** The details under the hero (the target of «المزيد من التفاصيل»): the schedule, the prizes, the rules and their pages. */
const CompetitionDetails = ({ competition }) => (
  <div id="details" className="flex scroll-mt-20 flex-col gap-7 lg:scroll-mt-24 lg:gap-10">
    <div className="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-4">
      <Schedule competition={competition} />
      <Prizes competition={competition} />
      <EntryRules competition={competition} />
    </div>
    <RulePageLinks />
  </div>
);

export default CompetitionDetails;
