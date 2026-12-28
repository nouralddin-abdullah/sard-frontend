import { useId, useState } from "react";
import { Award, CircleCheck, Pencil, Plus, Power, PowerOff, RotateCw, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import BadgePicture from "../../../ui/BadgePicture";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import EmptyState from "../../../ui/EmptyState";
import Pill from "../../../ui/Pill";
import Notice from "./Notice";
import SwitchDialog from "./SwitchDialog";
import { viewHref } from "./badge-rules";
import { counterName, levelAsks, membersWords, momentWords } from "./words";

/** One badge: what it is, whether it is on, each of its levels with how many have it, and what can be done with it. */
const BadgeCard = ({ badge, pathname, onSwitch }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const hasEnded = Boolean(badge.endsAt) && Date.parse(badge.endsAt) <= Date.now();
  const facts = [
    badge.startsAt && Date.parse(badge.startsAt) > Date.now() && t("admin.badges.state.starts", { date: momentWords(t, badge.startsAt, false) }),
    badge.endsAt && t(hasEnded ? "admin.badges.state.ended" : "admin.badges.state.ends", { date: momentWords(t, badge.endsAt, true) }),
  ].filter(Boolean);

  return (
    <Card as="article" aria-labelledby={headingId} className="flex h-full flex-col gap-4">
      <header className="flex flex-wrap items-start gap-3">
        <BadgePicture src={badge.levels.at(-1)?.imageUrl} earned={badge.isOn} className="w-16" />
        <div className="flex min-w-0 flex-1 basis-32 flex-col gap-0.5">
          <h2 id={headingId} className="text-title-md break-words text-on-surface">
            {badge.name}
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            {t(`admin.badges.groups.${badge.group}`)}
            {" · "}
            {counterName(t, badge.counter)}
          </p>
          <p className="text-body-sm text-on-surface-variant">{membersWords(t, badge.members)}</p>
          {facts.map((fact) => (
            <p key={fact} className="text-body-sm text-on-surface-variant">
              {fact}
            </p>
          ))}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Pill icon={badge.isOn ? CircleCheck : PowerOff}>
            {t(badge.isOn ? "admin.badges.state.on" : "admin.badges.state.off")}
          </Pill>
          {badge.hidden && <Pill>{t("admin.badges.state.hidden")}</Pill>}
        </div>
      </header>

      <ol className="flex flex-col gap-1 rounded-input bg-surface-container-high px-3 py-2">
        {badge.levels.map((level) => (
          <li key={level.level} className="flex min-h-10 items-center gap-3">
            <BadgePicture src={level.imageUrl} className="w-9" />
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 text-body-md text-on-surface">
              {badge.levels.length > 1 && t("admin.badges.level", { level: level.level })}
              <span className="text-on-surface-variant">{levelAsks(t, badge, level) ?? level.did}</span>
            </span>
            <span className="shrink-0 text-body-sm text-on-surface-variant">{membersWords(t, level.members)}</span>
          </li>
        ))}
      </ol>

      <div className="mt-auto flex flex-wrap items-center gap-x-1 gap-y-2">
        <Button href={viewHref(pathname, { name: "edit", key: badge.key })} variant="outlined" size="compact" icon={Pencil} aria-label={t("admin.badges.actions.editNamed", { name: badge.name })}>
          {t("admin.badges.actions.edit")}
        </Button>
        <Button href={viewHref(pathname, { name: "members", key: badge.key })} variant="text" size="compact" icon={Users} aria-label={t("admin.badges.actions.membersNamed", { name: badge.name })}>
          {t("admin.badges.actions.members")}
        </Button>
        <Button
          variant="text"
          size="compact"
          icon={badge.isOn ? PowerOff : Power}
          onClick={() => onSwitch(badge)}
          aria-label={t(badge.isOn ? "admin.badges.actions.turnOffNamed" : "admin.badges.actions.turnOnNamed", { name: badge.name })}
          className="ms-auto"
        >
          {t(badge.isOn ? "admin.badges.actions.turnOff" : "admin.badges.actions.turnOn")}
        </Button>
      </div>
    </Card>
  );
};

/** Every badge as it is stored, in the order of the members' page. */
const BadgeList = ({ rules, pathname, onRefresh, isRefreshing }) => {
  const { t } = useTranslation();
  // The badge asked about keeps its words while the question closes; each opening starts afresh.
  const [asking, setAsking] = useState({ badge: null, open: false, opening: 0 });
  const isReadingOff = (badge) => !rules.readingIsKept && rules.counters.some((counter) => counter.key === badge.counter && counter.fromReading);

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{t("admin.badges.title")}</h1>
          <div className="flex flex-wrap items-center gap-1">
            <Button variant="text" size="compact" icon={RotateCw} loading={isRefreshing} onClick={onRefresh}>
              {t("admin.badges.refresh")}
            </Button>
            <Button href={viewHref(pathname, { name: "new" })} size="compact" icon={Plus}>
              {t("admin.badges.new")}
            </Button>
          </div>
        </div>
        <p className="max-w-text text-body-md text-on-surface-variant">{t("admin.badges.about")}</p>
      </header>
      {!rules.enabled && <Notice title={t("admin.badges.allOff.title")}>{t("admin.badges.allOff.text")}</Notice>}
      {!rules.readingIsKept && <Notice title={t("admin.badges.readingOff.title")}>{t("admin.badges.readingOff.text")}</Notice>}
      {rules.badges.length === 0 ? (
        <EmptyState icon={Award} title={t("admin.badges.empty")} />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rules.badges.map((badge) => (
            <li key={badge.key} className="min-w-0">
              <BadgeCard badge={badge} pathname={pathname} onSwitch={(chosen) => setAsking((last) => ({ badge: chosen, open: true, opening: last.opening + 1 }))} />
            </li>
          ))}
        </ul>
      )}
      {asking.badge && (
        <SwitchDialog
          key={asking.opening}
          badge={asking.badge}
          pathname={pathname}
          allOff={!rules.enabled}
          readingOff={isReadingOff(asking.badge)}
          open={asking.open}
          onClose={() => setAsking((last) => ({ ...last, open: false }))}
        />
      )}
    </>
  );
};

export default BadgeList;
