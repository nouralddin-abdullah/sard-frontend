import { useState } from "react";
import { Award, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";
import { useBadgeHolders } from "../../../hooks/badges/useAdminBadges";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import BadgePicture from "../../../ui/BadgePicture";
import Button from "../../../ui/Button";
import Chip from "../../../ui/Chip";
import ChipRow from "../../../ui/ChipRow";
import EmptyState from "../../../ui/EmptyState";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import ErrorState from "../../../ui/ErrorState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { formatDate } from "../../../ui/format";
import { cx } from "../../../utils/cx";
import AdminPager from "../AdminPager";
import GiveSheet from "./GiveSheet";
import TakeDialog from "./TakeDialog";
import { viewHref } from "./badge-rules";
import { membersWords } from "./words";

const LIST_ID = "badge-members";

const MembersSkeleton = () => (
  <SkeletonRegion className="flex flex-col gap-4">
    {Array.from({ length: 6 }, (_, index) => (
      <span key={index} className="flex items-center gap-3">
        <Skeleton variant="avatar" className="size-12 shrink-0" />
        <Skeleton variant="text" lines={2} className="flex-1 text-body-md" />
        <Skeleton className="h-10 w-20 rounded-full" />
      </span>
    ))}
  </SkeletonRegion>
);

/** A member who has it, or had it: who, how far, since when, by whose hand, and the way to take it or give it back. */
const HolderRow = ({ holder, leveled, onTake, onGiveBack }) => {
  const { t } = useTranslation();
  const name = holder.displayName || holder.userName;
  const facts = [
    leveled && t("admin.badges.level", { level: holder.level }),
    holder.takenAt ? t("admin.badges.holders.takenAt", { date: formatDate(holder.takenAt) }) : formatDate(holder.earnedAt),
    holder.given && !holder.takenAt && t("admin.badges.holders.given"),
  ].filter(Boolean);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      <Anchor
        href={`/profile/${encodeURIComponent(holder.userName)}`}
        className="relative flex min-w-0 flex-1 basis-52 items-center gap-3 rounded-input py-1 state-layer"
      >
        <Avatar src={holder.profilePhoto} name={name} size={48} decorative />
        <span className="flex min-w-0 flex-1 flex-col items-start">
          <bdi className="max-w-full truncate text-title-sm text-on-surface">{name}</bdi>
          <bdi dir="ltr" className="max-w-full truncate text-body-sm text-on-surface-variant">
            @{holder.userName}
          </bdi>
          <span className="text-body-sm text-on-surface-variant">{facts.join(" · ")}</span>
        </span>
      </Anchor>
      {holder.takenAt ? (
        <Button variant="tonal" size="compact" onClick={() => onGiveBack(holder)} aria-label={t("admin.badges.holders.giveBackNamed", { name })}>
          {t("admin.badges.holders.giveBack")}
        </Button>
      ) : (
        <Button variant="destructive" size="compact" onClick={() => onTake(holder)} aria-label={t("admin.badges.holders.takeNamed", { name })}>
          {t("admin.badges.holders.take")}
        </Button>
      )}
      {holder.note && (
        <p dir="auto" className="w-full ps-15 text-body-sm break-words text-on-surface-variant">
          {t("admin.badges.holders.note", { note: holder.note })}
        </p>
      )}
    </li>
  );
};

/**
 * Who has a badge (`view`: all of them, who reached a level, or whom it was taken back from), the latest first, by pages;
 * giving it to members by name, and taking it back from one, each after a question.
 */
const BadgeMembers = ({ rules, badge, view, pathname }) => {
  const { t } = useTranslation();
  const query = useBadgeHolders({ key: badge.key, level: view.level, taken: view.taken, page: view.page });
  // The question on screen keeps its member while it closes; each opening starts afresh.
  const [giving, setGiving] = useState({ to: "", open: false, opening: 0 });
  const [taking, setTaking] = useState({ holder: null, open: false, opening: 0 });
  const isLeveled = badge.levels.length > 1;
  const href = (other) => viewHref(pathname, { name: "members", key: badge.key, ...other });
  const give = (to = "") => setGiving((last) => ({ to, open: true, opening: last.opening + 1 }));

  const { data } = query;
  const items = data?.items ?? [];
  if (data && !query.isPlaceholderData && items.length === 0 && data.totalPages > 0 && view.page > data.totalPages) {
    return <Navigate to={href({ ...view, page: data.totalPages })} replace />;
  }

  let body;
  if (query.isPending) body = <MembersSkeleton />;
  else if (!data) body = <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />;
  else if (items.length === 0) {
    const none = view.taken ? "admin.badges.holders.noneTaken" : view.level ? "admin.badges.holders.noneLevel" : "admin.badges.holders.none";
    body = <EmptyState icon={Award} title={t(none)} />;
  } else {
    body = (
      <div aria-busy={query.isPlaceholderData || undefined} className={cx("flex flex-col gap-4", query.isPlaceholderData && "opacity-60")}>
        <p className="text-body-md text-on-surface-variant">{membersWords(t, data.totalItemsCount)}</p>
        <ul className="flex flex-col divide-y divide-outline-variant">
          {items.map((holder) => (
            <HolderRow
              key={holder.userId}
              holder={holder}
              leveled={isLeveled}
              onTake={(chosen) => setTaking((last) => ({ holder: chosen, open: true, opening: last.opening + 1 }))}
              onGiveBack={(chosen) => give(chosen.userName)}
            />
          ))}
        </ul>
        <AdminPager page={view.page} total={data.totalPages} hrefOf={(page) => href({ ...view, page })} />
      </div>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-center gap-4">
        <BadgePicture src={badge.levels.at(-1)?.imageUrl} earned={badge.isOn} loading="eager" className="w-16" />
        <h1 className="min-w-0 flex-1 basis-40 text-headline-sm break-words text-on-surface lg:text-headline-md">
          {t("admin.badges.holders.title", { name: badge.name })}
        </h1>
        <Button size="compact" icon={Plus} onClick={() => give()}>
          {t("admin.badges.holders.give")}
        </Button>
      </header>
      <ChipRow label={t("admin.badges.holders.filter.label")}>
        <Chip href={href()} selected={!view.level && !view.taken}>
          {t("admin.badges.holders.filter.all")}
        </Chip>
        {isLeveled &&
          badge.levels.map(({ level }) => (
            <Chip key={level} href={href({ level })} selected={view.level === level}>
              {t("admin.badges.holders.filter.level", { level })}
            </Chip>
          ))}
        <Chip href={href({ taken: true })} selected={view.taken}>
          {t("admin.badges.holders.filter.taken")}
        </Chip>
      </ChipRow>
      {data && query.isError && <ErrorRetryPanel error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />}
      <section id={LIST_ID} tabIndex={-1} aria-label={t("admin.badges.holders.title", { name: badge.name })} className="outline-hidden">
        {body}
      </section>
      {giving.opening > 0 && (
        <GiveSheet
          key={`give-${giving.opening}`}
          badge={badge}
          isShown={rules.enabled && badge.isOn}
          to={giving.to}
          open={giving.open}
          onClose={() => setGiving((last) => ({ ...last, open: false }))}
        />
      )}
      {taking.holder && (
        <TakeDialog
          key={`take-${taking.opening}`}
          badge={badge}
          holder={taking.holder}
          open={taking.open}
          onClose={() => setTaking((last) => ({ ...last, open: false }))}
          // The row went with the badge: focus stays on the list.
          returnFocusTo={() => document.getElementById(LIST_ID)}
        />
      )}
    </>
  );
};

export default BadgeMembers;
