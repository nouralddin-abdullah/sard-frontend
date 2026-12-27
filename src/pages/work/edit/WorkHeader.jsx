import { BookOpen, EllipsisVertical, Eye, EyeOff, Globe, ListOrdered, Star, Trash2, WholeWord } from "lucide-react";
import { useTranslation } from "react-i18next";
import Breadcrumbs from "../../../ui/Breadcrumbs";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import Pill from "../../../ui/Pill";
import { formatCompact, formatScore } from "../../../ui/format";
import { STUDIO_PATH } from "../../../ui/layout/nav";
import NovelCover from "../../../ui/novel/NovelCover";
import Stat from "../../../ui/novel/Stat";
import StatusPill from "../../../ui/novel/StatusPill";
import { isHidden, workStatus } from "../studio/works-filter.js";

/**
 * The top of the work page (the app's workspace header): «استوديو الكتابة › {title}», the cover, the h1 (the novel's
 * saved title, as before), «مخفية» for a novel hidden from readers (#76) and its status, her numbers (published
 * chapters, views, rating once rated, words once counted, #77), «صفحة الرواية» (as readers see it), and «⋮»: what she
 * does to the whole novel (useWorkActions: «نشر الرواية» or «إخفاء الرواية», then «حذف الرواية»; `actions.menuTrigger`
 * gets the «⋮»). A hidden novel says what that means, with «نشر الرواية» right there (under the words on a phone, in
 * line with them, past the icon).
 */
const WorkHeader = ({ work, title, actions }) => {
  const { t } = useTranslation();
  const hidden = isHidden(work);
  const chapters = Number(work.chapterCount ?? 0) || 0;
  const views = Number(work.totalViews ?? 0) || 0;
  const score = Number(work.totalAverageScore ?? 0) || 0;
  const words = Number.isFinite(work.wordsCount) ? work.wordsCount : null;

  return (
    <header className="flex flex-col gap-4">
      <Breadcrumbs items={[{ label: t("ui.shell.studio"), href: STUDIO_PATH }, { label: title }]} />
      <div className="flex items-start gap-4">
        <NovelCover
          src={work.coverImageUrl}
          title={title}
          alt=""
          sizes="(min-width:1024px) 96px, 72px"
          priority
          className="w-18 shrink-0 lg:w-24"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1 className="text-headline-sm break-words text-on-surface lg:text-headline-md">{title}</h1>
          {(hidden || workStatus(work)) && (
            <div className="flex flex-wrap gap-1">
              {hidden && (
                <Pill icon={EyeOff}>
                  <span aria-hidden="true">{t("studio.work.hidden")}</span>
                  <span className="sr-only">{t("studio.work.hiddenLabel")}</span>
                </Pill>
              )}
              <StatusPill status={workStatus(work)} />
            </div>
          )}
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <Stat
              icon={ListOrdered}
              value={formatCompact(chapters)}
              label={t("studio.work.chapters", { count: chapters, formatted: formatCompact(chapters) })}
            />
            <Stat icon={Eye} value={formatCompact(views)} label={t("ui.novel.views", { count: views, formatted: formatCompact(views) })} />
            {score > 0 && (
              <Stat icon={Star} value={formatScore(score)} label={t("studio.work.rating", { score: formatScore(score) })} />
            )}
            {words !== null && (
              <Stat icon={WholeWord} value={formatCompact(words)} label={t("studio.work.words", { count: words, formatted: formatCompact(words) })} />
            )}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-2">
          {work.slug && (
            <span className="hidden sm:block">
              <Button variant="tonal" size="compact" icon={BookOpen} href={`/novel/${work.slug}`}>
                {t("studio.edit.novelPage")}
              </Button>
            </span>
          )}
          <Menu
            label={t("studio.novelActions.menu", { title })}
            trigger={(props) => (
              <IconButton
                icon={EllipsisVertical}
                label={t("studio.novelActions.menu", { title })}
                data-testid="work-actions-trigger"
                {...props}
                ref={(element) => {
                  props.ref.current = element;
                  actions.menuTrigger.current = element;
                }}
              />
            )}
          >
            {hidden ? (
              <MenuItem icon={Globe} onSelect={actions.askPublish} disabled={actions.busy}>
                {t("studio.novelActions.publish")}
              </MenuItem>
            ) : (
              <MenuItem icon={EyeOff} onSelect={actions.askHide} disabled={actions.busy}>
                {t("studio.novelActions.hide")}
              </MenuItem>
            )}
            <MenuSeparator />
            <MenuItem icon={Trash2} destructive onSelect={actions.askDelete} disabled={actions.busy}>
              {t("studio.novelActions.delete")}
            </MenuItem>
          </Menu>
        </span>
      </div>
      {work.slug && (
        <span className="sm:hidden">
          <Button variant="tonal" size="compact" icon={BookOpen} href={`/novel/${work.slug}`}>
            {t("studio.edit.novelPage")}
          </Button>
        </span>
      )}
      {hidden && (
        <div className="flex flex-col items-start gap-3 rounded-input bg-surface-container p-3 sm:flex-row sm:items-center">
          <p className="flex flex-1 items-start gap-2 text-body-md text-on-surface">
            <Icon icon={EyeOff} size={20} className="mt-0.5 shrink-0 text-on-surface-variant" />
            <span>
              <span className="font-bold">{t("studio.edit.hiddenTitle")}</span> {t("studio.edit.hiddenMessage")}
            </span>
          </p>
          <Button
            variant="outlined"
            size="compact"
            icon={Globe}
            onClick={actions.askPublish}
            loading={actions.changing}
            disabled={actions.busy}
            className="ms-7 shrink-0 sm:ms-0"
          >
            {t("studio.novelActions.publish")}
          </Button>
        </div>
      )}
    </header>
  );
};

export default WorkHeader;
