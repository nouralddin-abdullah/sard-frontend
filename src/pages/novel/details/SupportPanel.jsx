import { Flag, Gift } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetRecentGifts } from "../../../hooks/novel/useGetRecentGifts";
import { useGetTopSupporters } from "../../../hooks/novel/useGetTopSupporters";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import ErrorRetryPanel from "../../../ui/ErrorRetryPanel";
import MemberName from "../../../ui/MemberName";
import SectionHeader from "../../../ui/SectionHeader";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { formatCompact, formatNumber } from "../../../ui/format";
import { cx } from "../../../utils/cx";
import { getTimeAgo } from "../../../utils/date";
import { novelPath } from "./novel-page";

const SUPPORTERS = 5;
const GIFTS = 3;

const PANEL = "rounded-card bg-surface-container p-4 lg:p-5";

const RowsSkeleton = ({ rows }) => (
  <SkeletonRegion className="flex flex-col gap-3">
    {Array.from({ length: rows }, (_, row) => (
      <span key={row} className="flex items-center gap-3">
        <Skeleton variant="avatar" className="size-8 shrink-0" />
        <Skeleton variant="text" className="w-1/2 text-body-md" />
      </span>
    ))}
  </SkeletonRegion>
);

/** A member's name and badge as a link to the profile (or plain text without a user name). */
const MemberLink = ({ userName, name, badge, className }) =>
  userName ? (
    <Anchor
      href={`/profile/${encodeURIComponent(userName)}`}
      className={cx("relative min-w-0 truncate text-title-sm text-on-surface hit-target hover:underline", className)}
    >
      <MemberName name={name} badge={badge} />
    </Anchor>
  ) : (
    <span className={cx("min-w-0 truncate text-title-sm text-on-surface", className)}>
      <MemberName name={name} badge={badge} />
    </span>
  );

/**
 * «داعمو الكاتب»: the five who gave the most (rank by weight, no medal colours), «عرض الكل» to /supporters once there is
 * one, and «أهدِ الكاتب» (not on her own novel).
 */
const Supporters = ({ novel, canGift, onGift }) => {
  const { t } = useTranslation();
  const query = useGetTopSupporters(novel.id, SUPPORTERS);
  const supporters = Array.isArray(query.data) ? query.data.slice(0, SUPPORTERS) : [];
  let body;
  if (query.isPending) body = <RowsSkeleton rows={3} />;
  else if (query.error) body = <ErrorRetryPanel error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} className="bg-surface-container-high" />;
  else if (supporters.length === 0) {
    body = <p className="text-body-md text-on-surface-variant">{canGift ? t("novel.support.noneYet") : t("novel.support.noneYetReadOnly")}</p>;
  } else {
    body = (
      <ol className="flex flex-col gap-3">
        {supporters.map((supporter, index) => {
          const rank = Number(supporter.rank) || index + 1;
          const points = Number(supporter.totalPointsGifted) || 0;
          return (
            <li key={supporter.userId ?? supporter.userName ?? index} className="flex items-center gap-3">
              <span
                className={cx(
                  "w-6 shrink-0 text-center tabular-nums",
                  rank <= 3 ? "text-title-md font-extrabold text-on-surface" : "text-title-sm text-on-surface-variant"
                )}
              >
                <span className="sr-only">{t("novel.support.rank", { rank })}</span>
                <span aria-hidden="true">{formatNumber(rank)}</span>
              </span>
              <Avatar src={supporter.profilePhoto} name={supporter.displayName} size={32} decorative frame={supporter.frame} />
              <MemberLink userName={supporter.userName} name={supporter.displayName} badge={supporter.badge} className="flex-1" />
              <span className="shrink-0 text-label-md text-on-surface-variant tabular-nums">
                {t("novel.support.points", { count: points, formatted: formatCompact(points) })}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }
  return (
    <section aria-labelledby="novel-supporters" className={PANEL}>
      <SectionHeader
        id="novel-supporters"
        title={t("novel.support.supporters")}
        href={supporters.length ? `${novelPath(novel.slug)}/supporters` : undefined}
      />
      {body}
      {canGift && (
        <Button variant="outlined" icon={Gift} fullWidth onClick={onGift} className="mt-4">
          {t("novel.support.giftAuthor")}
        </Button>
      )}
    </section>
  );
};

/**
 * «الهدايا الأخيرة»: the last three gifts, who gave what and when, each with its public message quoted (plain text,
 * dir="auto", three lines) and «إبلاغ» for anyone signed in but its sender (a gift message is reported by its gift's id).
 */
const RecentGifts = ({ novel, member, onReport }) => {
  const { t } = useTranslation();
  const query = useGetRecentGifts(novel.id, 4, 1, true);
  const gifts = query.data?.items?.slice(0, GIFTS) ?? [];
  // Gifts name their sender by user name (unique, whatever the letter case); signed-out readers aren't offered it.
  const canReport = (gift) =>
    Boolean(gift.message) &&
    Boolean(member?.userName) &&
    gift.senderUserName?.toLowerCase() !== member.userName.toLowerCase();

  let body;
  if (query.isPending) body = <RowsSkeleton rows={2} />;
  else if (query.error) body = <ErrorRetryPanel error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} className="bg-surface-container-high" />;
  else if (gifts.length === 0) body = <p className="text-body-md text-on-surface-variant">{t("novel.support.noGifts")}</p>;
  else {
    body = (
      <ul className="flex flex-col gap-4">
        {gifts.map((gift) => {
          const giftName = gift.gift?.nameAr || t("novel.support.aGift");
          const count = Number(gift.count) || 1;
          return (
            <li key={gift.id} className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Avatar src={gift.senderProfilePhoto} name={gift.senderDisplayName} size={32} decorative frame={gift.frame} />
                <span className="flex min-w-0 flex-1 flex-col items-start">
                  <MemberLink userName={gift.senderUserName} name={gift.senderDisplayName} badge={gift.badge} className="max-w-full" />
                  <span className="text-body-sm text-on-surface-variant">
                    {t("novel.support.gave", {
                      gift: count > 1 ? t("novel.support.giftTimes", { gift: giftName, count }) : giftName,
                    })}
                    {" · "}
                    {getTimeAgo(gift.createdAt)}
                  </span>
                </span>
              </div>
              {gift.message && (
                <div className="ms-11 flex flex-col items-start gap-1">
                  {/* The padding on a box around the cut text: on the text itself it would show the top of a fourth line. */}
                  <div className="max-w-full rounded-input bg-surface-container-high px-3 py-2">
                    <p
                      dir="auto"
                      title={gift.message}
                      className="line-clamp-3 text-body-md break-words whitespace-pre-line text-on-surface"
                    >
                      {gift.message}
                    </p>
                  </div>
                  {canReport(gift) && (
                    <Button
                      variant="text"
                      size="compact"
                      icon={Flag}
                      aria-label={t("novel.support.reportMessage", { name: gift.senderDisplayName })}
                      onClick={() => onReport({ type: "GiftMessage", id: gift.id })}
                      className="-ms-3 text-on-surface-variant"
                    >
                      {t("novel.support.report")}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <section aria-labelledby="novel-gifts" className={PANEL}>
      <SectionHeader id="novel-gifts" title={t("novel.support.gifts")} />
      {body}
    </section>
  );
};

/** The novel's support: its top supporters and its recent gifts (the sidebar from xl, under the tabs before). */
const SupportPanel = ({ novel, member, isAuthor, onGift, onReport, className }) => (
  <div className={cx("flex flex-col gap-4", className)}>
    <Supporters novel={novel} canGift={!isAuthor} onGift={onGift} />
    <RecentGifts novel={novel} member={member} onReport={onReport} />
  </div>
);

export default SupportPanel;
