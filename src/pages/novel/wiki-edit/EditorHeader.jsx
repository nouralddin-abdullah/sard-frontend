import { Eye, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ICON_COMPONENTS } from "../../../constants/category-icons";
import Breadcrumbs from "../../../ui/Breadcrumbs";
import Button from "../../../ui/Button";
import Pill from "../../../ui/Pill";
import { formatDate } from "../../../ui/format";
import { novelPath } from "../details/novel-page.js";
import { entryPath, sameSectionName, sectionIconId, sectionName, wikiPath } from "../wiki/wiki";

/**
 * The top of the entry editor: the trail سرد › {novel} › موسوعة الرواية › {entry} › تعديل المدخل (the novel's item
 * only when it is known: useWikiNovel never asks GET /api/novel/by-id), the section (with the icon the wiki shows for
 * it: the section's own from `sections`, never the entry's), the h1 (the entry's saved name, as
 * the page's h1 was), when it was last changed, «عرض المدخل» (the page as readers see it) and «حذف المدخل» (confirmed by
 * the page). Leaving with unsaved changes asks first (the page's leave guard).
 */
const EditorHeader = ({ novelId, entityId, novel, entity, sections, name, onDelete, deleting = false, blocked = false }) => {
  const { t } = useTranslation();
  const section = String(entity.section ?? "").trim();
  const listed = (Array.isArray(sections) ? sections : []).find((item) => sameSectionName(sectionName(item), section));
  const sectionIcon = ICON_COMPONENTS[sectionIconId(listed ?? { name: section })];
  const novelTitle = String(novel?.title ?? "").trim();
  const crumbs = [
    { label: t("wiki.home"), href: "/" },
    ...(novel?.slug && novelTitle ? [{ label: novelTitle, href: novelPath(novel.slug) }] : []),
    { label: t("wiki.breadcrumb"), href: wikiPath(novelId) },
    { label: name, href: entryPath(novelId, entityId) },
    { label: t("wikiEditor.crumb") },
  ];
  const updated = entity.updatedAt ? formatDate(entity.updatedAt) : null;

  return (
    <header className="flex flex-col gap-4">
      <Breadcrumbs items={crumbs} />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <div className="flex min-w-0 flex-col items-start gap-2">
          {section && (
            <Pill icon={sectionIcon} className="max-w-full">
              <span className="min-w-0 truncate">{section}</span>
            </Pill>
          )}
          <h1 className="max-w-full break-words text-headline-sm text-on-surface lg:text-headline-md">{name}</h1>
          {updated && (
            <p className="text-body-sm text-on-surface-variant">
              {t("wikiEditor.updated", { date: updated })}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="tonal" size="compact" icon={Eye} href={entryPath(novelId, entityId)}>
            {t("wikiEditor.view")}
          </Button>
          <Button variant="destructive" size="compact" icon={Trash2} loading={deleting} disabled={blocked && !deleting} onClick={onDelete}>
            {t("wikiEditor.delete")}
          </Button>
        </div>
      </div>
    </header>
  );
};

export default EditorHeader;
