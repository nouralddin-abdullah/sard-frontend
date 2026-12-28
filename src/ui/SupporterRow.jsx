import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import Avatar from "./Avatar";
import { formatNumber } from "./format";
import MemberName from "./MemberName";
import Pill from "./Pill";

/**
 * A ranked member (the site-wide leaderboard, a novel's supporters; the app's SupporterTile): the rank by weight in a
 * 32-wide column (1–3 title-lg 800 on-surface, then title-md 700 on-surface-variant: never medals or colours), a 40
 * avatar in their `frame`, the name with its `badge` and @handle, and at the end the points given and the number of gifts. One <a href>
 * to the profile (plain when there is no user name). `isMe` puts her own row on a surface-container band with «أنت». It
 * is an <li> (put the rows in an <ol>): from the second row on it draws the hairline above itself, inset to the text
 * column (§11.7).
 */
const SupporterRow = ({ rank, userName, displayName, photo, badge, frame, points, gifts, isMe = false, className }) => {
  const { t } = useTranslation();
  const name = displayName?.trim() || userName || "";
  const top = rank <= 3;
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cx(
          "w-8 shrink-0 text-center tabular-nums",
          top ? "text-title-lg font-extrabold text-on-surface" : "text-title-md font-bold text-on-surface-variant"
        )}
      >
        {formatNumber(rank)}
      </span>
      <span className="sr-only">{t("ui.novel.rank", { rank: formatNumber(rank) })}</span>
      <Avatar src={photo} name={name} size={40} decorative frame={frame} />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="flex min-w-0 max-w-full items-center gap-2">
          <MemberName name={name} badge={badge} className="text-title-sm text-on-surface" />
          {isMe && <Pill>{t("ui.supporter.you")}</Pill>}
        </span>
        {userName && (
          <bdi dir="ltr" className="max-w-full truncate text-body-sm text-on-surface-variant">
            @{userName}
          </bdi>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end text-end">
        <span className="text-label-lg text-on-surface tabular-nums">
          {t("ui.supporter.points", { count: Number(points) || 0, formatted: formatNumber(points || 0) })}
        </span>
        {gifts !== undefined && gifts !== null && (
          <span className="text-label-md text-on-surface-variant tabular-nums">
            {t("ui.supporter.gifts", { count: Number(gifts) || 0, formatted: formatNumber(gifts) })}
          </span>
        )}
      </span>
    </>
  );
  const row = "relative flex min-h-16 items-center gap-3 rounded-input py-3 pe-2";
  return (
    <li
      className={cx(
        "relative",
        // The hairline between rows, inset past the rank and the avatar (32 + 12 + 40 + 12 = 96).
        "not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:ms-24 not-first:before:h-px not-first:before:bg-outline-variant",
        isMe && "rounded-input bg-surface-container",
        className
      )}
    >
      {userName ? (
        <Anchor href={`/profile/${encodeURIComponent(userName)}`} className={cx(row, "state-layer")}>
          {content}
        </Anchor>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
};

export default SupporterRow;
