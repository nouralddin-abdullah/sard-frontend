import { BookMarked, BookOpen, BookmarkPlus, EllipsisVertical, Flag, Gift, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import { cx } from "../../../utils/cx";
import { chapterPath } from "./novel-page";

/**
 * The novel's actions, as in the app (sard-app docs/design-system.md, buttons): the one primary «ابدأ القراءة», or
 * «أكمل القراءة» with the chapter she stopped at under it; then the app's 44 circle buttons: add to a reading list, a
 * gift for the author (not on her own novel), share, and «⋮» with the novel's wiki and the report (not for the author).
 * Rendered twice by the page (under the heading on phones, under the cover from lg), one of them hidden.
 */
const NovelActions = ({
  novel,
  target,
  chaptersLoading,
  isAuthor,
  onAddToList,
  onGift,
  onShare,
  onReport,
  className,
}) => {
  const { t } = useTranslation();
  const continuing = Boolean(target?.continuing);
  const chapterTitle = target?.chapter?.title?.trim() || t("novel.untitledChapter");

  let read;
  if (target) {
    read = (
      <div className="flex w-full flex-col items-center gap-1">
        <Button
          href={chapterPath(novel.slug, target.chapter.id)}
          icon={BookOpen}
          fullWidth
          aria-label={continuing ? t("novel.continue", { chapter: chapterTitle }) : undefined}
        >
          {continuing ? t("novel.continueShort") : t("novel.start")}
        </Button>
        {continuing && (
          <p aria-hidden="true" className="w-full truncate text-center text-body-sm text-on-surface-variant">
            {chapterTitle}
          </p>
        )}
      </div>
    );
  } else if (chaptersLoading) {
    read = (
      <Button icon={BookOpen} fullWidth loading>
        {t("novel.start")}
      </Button>
    );
  } else {
    read = (
      <Button icon={BookOpen} fullWidth disabled>
        {t("novel.noChapters")}
      </Button>
    );
  }

  return (
    <div className={cx("w-full flex-col gap-4", className)}>
      {read}
      <div role="group" aria-label={t("novel.actions.label")} className="flex items-center justify-center gap-4 lg:justify-between lg:gap-2">
        <IconButton icon={BookmarkPlus} variant="circle" label={t("novel.actions.addToList")} onClick={onAddToList} />
        {!isAuthor && <IconButton icon={Gift} variant="circle" label={t("novel.actions.gift")} onClick={onGift} />}
        <IconButton icon={Share2} variant="circle" label={t("novel.actions.share")} onClick={onShare} />
        <Menu
          label={t("novel.actions.menu")}
          trigger={(props) => <IconButton icon={EllipsisVertical} variant="circle" label={t("novel.actions.more")} {...props} />}
        >
          <MenuItem icon={BookMarked} href={`/novel/${novel.id}/wikipedia`}>
            {t("novel.actions.wiki")}
          </MenuItem>
          {!isAuthor && (
            <MenuItem icon={Flag} onSelect={onReport}>
              {t("novel.actions.report")}
            </MenuItem>
          )}
        </Menu>
      </div>
    </div>
  );
};

export default NovelActions;
