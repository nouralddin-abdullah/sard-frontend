import { useId } from "react";
import {
  BookOpen,
  CircleAlert,
  CircleCheck,
  ExternalLink,
  FileText,
  Flag,
  Gift,
  List,
  MessageSquareText,
  Sparkles,
  Star,
  UserRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import Icon from "../../../ui/Icon";
import Pill from "../../../ui/Pill";
import { formatDateTimeInline, formatDayTime } from "../../../ui/format";
import { getTimeAgo, toUtcIso } from "../../../utils/date";
import {
  actionsFor,
  footerId,
  isDeletedUser,
  isOpen,
  isSaid,
  kindKey,
  placeKey,
  placeOf,
  reasonKey,
  saidParts,
  wordsOf,
} from "./report-model";

const ICONS = {
  Comment: MessageSquareText,
  Review: Star,
  Post: FileText,
  User: UserRound,
  Novel: BookOpen,
  ReadingList: List,
  GiftMessage: Gift,
  SardawiAnswer: Sparkles,
  SardawiFind: Sparkles,
  other: Flag,
};

const Label = ({ children }) => <p className="text-label-md text-on-surface-variant">{children}</p>;

/** Words somebody wrote: whole, their line breaks kept, in their own direction. */
const Words = ({ children, className = "text-body-md" }) => (
  <p dir="auto" className={`${className} break-words whitespace-pre-line text-on-surface`}>
    {children}
  </p>
);

/** What Sardawi was asked and what he said to it: an answer, or the novels he suggested with a reason under each. */
const Said = ({ type, text }) => {
  const { t } = useTranslation();
  const { asked, told, novels } = saidParts(type, text);
  const isFind = type === "SardawiFind";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Label>{t(isFind ? "reports.said.wish" : "reports.said.question")}</Label>
        <Words>{asked || t("reports.noText")}</Words>
      </div>
      <div className="flex flex-col gap-1">
        <Label>{t(isFind ? "reports.said.novels" : "reports.said.answer")}</Label>
        {!isFind && <Words className="text-body-lg">{told || t("reports.noText")}</Words>}
        {isFind && novels.length === 0 && <Words>{t("reports.said.noNovels")}</Words>}
        {isFind && novels.length > 0 && (
          <ol className="mt-1 flex flex-col gap-3">
            {novels.map((novel, index) => (
              <li key={index}>
                {novel.title !== null && (
                  <h3 dir="auto" className="text-title-sm break-words text-on-surface">
                    {novel.title || t("reports.said.deletedNovel")}
                  </h3>
                )}
                {novel.why && <Words>{novel.why}</Words>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};

const Text = ({ type, text }) => {
  const { t } = useTranslation();
  // The API doesn't say that a post has a picture or a novel: one without words has nothing else.
  if (!text) return <p className="text-body-md text-on-surface-variant">{t(type === "Post" ? "reports.noTextPost" : "reports.noText")}</p>;
  return isSaid(type) ? <Said type={type} text={text} /> : <Words className="text-body-lg">{text}</Words>;
};

/** Whose it is: their picture and name, a link to their profile unless the account is deleted, and whether they are suspended. */
const Owner = ({ owner }) => {
  const { t } = useTranslation();
  if (!owner || isDeletedUser(owner)) {
    return <p className="text-body-md text-on-surface-variant">{t("reports.deletedUser")}</p>;
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Anchor
        href={`/profile/${encodeURIComponent(owner.userName)}`}
        target="_blank"
        rel="noopener"
        className="relative -m-1 flex min-h-12 min-w-0 items-center gap-3 rounded-input p-1 state-layer"
      >
        <Avatar src={owner.profilePhoto} name={owner.displayName} size={32} decorative />
        <span className="flex min-w-0 flex-col">
          <bdi className="text-title-sm break-words text-on-surface">{owner.displayName || owner.userName}</bdi>
          <bdi dir="ltr" className="text-body-sm break-all text-on-surface-variant">
            @{owner.userName}
          </bdi>
        </span>
        <span className="sr-only">{t("reports.newTab")}</span>
      </Anchor>
      {owner.isSuspended && (
        <span className="text-label-md text-on-surface-variant">
          {owner.suspendedPermanently || !owner.suspendedUntil
            ? t("reports.suspendedForGood")
            : t("reports.suspendedUntil", { date: formatDayTime(owner.suspendedUntil) })}
        </span>
      )}
    </div>
  );
};

/** What was reported: whose it is, what it said then, what it says now when that is something else, and where it is. */
const Reported = ({ report }) => {
  const { t } = useTranslation();
  const { target } = report;
  const kind = kindKey(target.type);
  const isUser = target.type === "User";
  const { text, now, isGone, isCut } = wordsOf(target);
  const place = placeOf(target.link);
  // A member who changed nothing is all in the line with their name.
  const showText = !isUser || now !== null || isGone;
  return (
    <div className="flex flex-col items-start gap-3 rounded-input bg-surface-container-high p-3 lg:p-4 [&>*]:max-w-full">
      {!isSaid(target.type) && !(isUser && isGone) && <Owner owner={target.owner} />}
      {showText && (
        <div className="flex flex-col gap-1">
          {(now !== null || isGone) && <Label>{t("reports.then")}</Label>}
          <Text type={target.type} text={text} />
        </div>
      )}
      {isCut && (
        <p className="text-body-sm text-on-surface-variant">{t(isGone || !place ? "reports.cutGone" : "reports.cutOpen")}</p>
      )}
      {now !== null && (
        <div className="flex flex-col gap-1">
          <Label>{t("reports.now")}</Label>
          <Text type={target.type} text={now} />
        </div>
      )}
      {isGone && report.action !== "RemoveContent" && (
        <p className="flex items-start gap-2 text-body-md text-on-surface">
          <Icon icon={CircleAlert} size={16} className="mt-1 text-on-surface-variant" />
          {t(`reports.kinds.${kind}.gone`)}
        </p>
      )}
      {place && !isUser && (
        <Button href={place} target="_blank" rel="noopener" variant="link" size="compact" trailingIcon={ExternalLink}>
          {t(`reports.places.${placeKey(place)}`)}
          <span className="sr-only"> {t("reports.newTab")}</span>
        </Button>
      )}
    </div>
  );
};

/**
 * One report: what kind of thing and why, the reporter's words and when, and how many open reports the thing has; what was reported
 * (Reported); then what can be done, or how it was closed. `onAct(report, action)` asks before anything is done. The
 * last part keeps its place and can take focus (`footerId`), so that focus stays on the card when its buttons go.
 */
const ReportCard = ({ report, myId, onAct }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const kind = kindKey(report.target.type);
  const open = isOpen(report);
  const actions = actionsFor(report, myId);
  const reporter = report.reporter;
  const closedAs = ["Dismiss", "SuspendUser", "AccountDeleted"].includes(report.action) ? report.action : "other";

  return (
    <Card as="article" aria-labelledby={headingId} className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <h2 id={headingId} className="flex min-w-0 items-start gap-2 text-title-md text-on-surface">
            <Icon icon={ICONS[kind]} size={20} className="mt-0.5" />
            <span>
              {t(`reports.kinds.${kind}.name`)}
              <span className="font-normal text-on-surface-variant">{` · ${t(`reports.reasons.${reasonKey(report.reason)}`)}`}</span>
            </span>
          </h2>
          {report.openReportsOnTarget > (open ? 1 : 0) && (
            <Pill>{t("reports.openOnIt", { count: report.openReportsOnTarget })}</Pill>
          )}
        </div>
        {report.details && <Words className="text-body-lg">{`«${report.details}»`}</Words>}
        <div className="flex flex-wrap gap-x-4 text-body-sm text-on-surface-variant">
          <p>
            {reporter && !isDeletedUser(reporter)
              ? t("reports.reportedBy", { name: `\u2068${reporter.displayName || reporter.userName}\u2069` })
              : t("reports.reporterGone")}
            {" · "}
            <time dateTime={toUtcIso(report.createdAt) ?? undefined} title={formatDateTimeInline(report.createdAt)}>
              {getTimeAgo(report.createdAt)} ({formatDayTime(report.createdAt)})
            </time>
          </p>
          {open && report.openReportsOnTarget <= 1 && <p>{t("reports.onlyOne")}</p>}
        </div>
      </header>

      <Reported report={report} />

      <div id={footerId(report)} tabIndex={-1} className="flex flex-wrap items-center gap-x-2 gap-y-3 outline-hidden">
        {!open && (
          <p className="me-auto flex items-start gap-2 text-body-md text-on-surface">
            <Icon icon={CircleCheck} size={20} className="text-on-surface-variant" />
            <span>
              {report.action === "RemoveContent" && kind !== "User"
                ? t(`reports.kinds.${kind}.removed`)
                : t(`reports.closedAs.${closedAs}`)}
              {report.resolvedAt && (
                <span className="text-on-surface-variant">
                  {" · "}
                  <time dateTime={toUtcIso(report.resolvedAt) ?? undefined}>{formatDayTime(report.resolvedAt)}</time>
                </span>
              )}
            </span>
          </p>
        )}
        {actions.map((action) => (
          <Button
            key={action}
            size="compact"
            variant={action === "Dismiss" ? "tonal" : "destructive"}
            onClick={() => onAct(report, action)}
          >
            {action === "Dismiss" && t("reports.actions.dismiss")}
            {action === "RemoveContent" && t(`reports.kinds.${kind}.remove`)}
            {action === "SuspendUser" && t("reports.actions.suspend")}
          </Button>
        ))}
      </div>
    </Card>
  );
};

export default ReportCard;
