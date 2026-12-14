import { ALargeSmall, ArrowLeft, BookOpen, EllipsisVertical, House, LibraryBig, List, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import { cx } from "../../../utils/cx";
import { novelHref } from "./reader";

/**
 * The reader's top bar (docs/design/web-design-system.md §12 «Reader»): 56 tall on the page colour; back to the novel,
 * the novel's title over the chapter's, the chapter list, the reading settings and «المزيد» (the novel's page, share
 * the chapter, «مكتبتي» for a member, the home). It sticks under the site banner, then at the top of the screen once the banner has scrolled
 * away (the slot, `div.sticky.top-0`, never moves; the bar slides out of it, clipped, when it hides: the text under it
 * never moves). On desktop its row is the content width (960).
 */
const ReaderTopBar = ({ novel, chapter, member = false, visible, barRef, listOpen, settingsOpen, settingsButtonRef, onOpenList, onOpenSettings, onShare }) => {
  const { t } = useTranslation();
  const novelTitle = novel.title?.trim() || "";
  const chapterTitle = chapter.title?.trim() || t("novel.untitledChapter");
  return (
    <div className="pointer-events-none sticky top-0 z-30 h-14 overflow-hidden">
      <div
        ref={barRef}
        data-visible={visible ? "" : undefined}
        className={cx(
          "pointer-events-auto bg-surface transition-transform duration-250 ease-out-cubic",
          !visible && "-translate-y-full"
        )}
      >
        <div className="mx-auto flex h-14 w-full max-w-content items-center gap-1 px-1 md:px-4">
          <IconButton icon={ArrowLeft} mirror href={novelHref(novel.slug)} label={t("reader.backToNovel")} />
          <div className="flex min-w-0 flex-1 flex-col px-1">
            <span className="truncate text-title-sm text-on-surface" title={novelTitle}>
              {novelTitle}
            </span>
            <span className="truncate text-body-sm text-on-surface-variant" title={chapterTitle}>
              {chapterTitle}
            </span>
          </div>
          <IconButton
            icon={List}
            label={t("reader.chapterList")}
            aria-haspopup="dialog"
            aria-expanded={listOpen}
            onClick={onOpenList}
          />
          <IconButton
            ref={settingsButtonRef}
            icon={ALargeSmall}
            label={t("reader.settings.title")}
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            onClick={onOpenSettings}
          />
          <Menu label={t("reader.more")} trigger={(props) => <IconButton icon={EllipsisVertical} label={t("reader.more")} {...props} />}>
            <MenuItem icon={BookOpen} href={novelHref(novel.slug)}>
              {t("reader.novelPage")}
            </MenuItem>
            <MenuItem icon={Share2} onSelect={onShare}>
              {t("reader.shareChapter")}
            </MenuItem>
            {member && (
              <MenuItem icon={LibraryBig} href="/library">
                {t("reader.myLibrary")}
              </MenuItem>
            )}
            <MenuItem icon={House} href="/">
              {t("reader.home")}
            </MenuItem>
          </Menu>
        </div>
      </div>
    </div>
  );
};

export default ReaderTopBar;
