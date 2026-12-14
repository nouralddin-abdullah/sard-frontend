import { useId } from "react";
import { BookOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Button from "../../../ui/Button";
import Card from "../../../ui/Card";
import ProgressBar from "../../../ui/ProgressBar";
import { formatNumber } from "../../../ui/format";
import NovelCover from "../../../ui/novel/NovelCover";
import { continueHref, novelHref, percentOf } from "./library-items";
import LibraryActions from "./LibraryActions";

/**
 * «أكمل القراءة», first in the library (docs/design/page-inventory.md Phase 3A): the novel she read last, on a card: its
 * cover, the title (a link to the novel), the author, the chapter she is on, her progress («الفصل 3 من 12» beside the
 * bar), and the page's one primary button, «أكمل القراءة», to the chapter she stopped at. The same «⋮» as her library
 * rows, at the card's top end.
 */
const ContinueCard = ({ item, onAddToList, onToggleNotifications, onRemove }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const percent = percentOf(item);
  const number = Number(item.lastReadChapterNumber) || 0;
  const total = Number(item.totalChapters) || 0;
  const chapterOf = number && total ? t("library.chapterOf", { number: formatNumber(number), total: formatNumber(total) }) : null;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-3 text-title-md text-on-surface lg:text-title-lg">
        {t("library.continueTitle")}
      </h2>
      <Card className="relative flex items-start gap-4 lg:gap-5">
        <Anchor href={continueHref(item)} tabIndex={-1} aria-hidden="true" className="w-24 shrink-0 lg:w-28">
          <NovelCover
            src={item.coverImageUrl}
            title={item.title}
            alt=""
            loading="eager"
            sizes="(min-width:1024px) 112px, 96px"
            className="w-full"
          />
        </Anchor>
        <div className="flex min-w-0 flex-1 flex-col gap-1 pe-8">
          {/* The clamp is on the inner span: on the link it would clip the link's 48 touch target (hit-target). */}
          <Anchor href={novelHref(item)} className="relative block text-title-md text-on-surface hit-target hover:underline lg:text-title-lg">
            <span className="line-clamp-2">{item.title}</span>
          </Anchor>
          {item.author?.displayName && (
            <p className="truncate text-body-sm text-on-surface-variant">
              <bdi>{item.author.displayName}</bdi>
            </p>
          )}
          {item.lastReadChapterTitle && (
            <p className="mt-1 line-clamp-2 text-body-md text-on-surface">{item.lastReadChapterTitle}</p>
          )}
          <div className="mt-1 flex items-center gap-3 md:max-w-sm">
            <ProgressBar
              value={percent}
              label={t("library.progressLabel", { title: item.title })}
              valueText={chapterOf ?? t("library.percent", { percent })}
              className="min-w-0 flex-1"
            />
            <span aria-hidden="true" className="shrink-0 text-label-md text-on-surface-variant tabular-nums">
              {chapterOf ?? t("library.percent", { percent })}
            </span>
          </div>
          <div className="mt-3">
            <Button href={continueHref(item)} icon={BookOpen} className="w-full sm:w-auto">
              {t("library.continue")}
            </Button>
          </div>
        </div>
        <div className="absolute end-1 top-1 lg:end-2 lg:top-2">
          <LibraryActions item={item} onAddToList={onAddToList} onToggleNotifications={onToggleNotifications} onRemove={onRemove} />
        </div>
      </Card>
    </section>
  );
};

export default ContinueCard;
