import { BookmarkCheck, BookmarkPlus, Globe, Lock, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import MemberName from "../../../ui/MemberName";
import Pill from "../../../ui/Pill";
import { formatNumber } from "../../../ui/format";
import { badgeLabel } from "../../../ui/name-badge";
import ListCover from "./ListCover";

/**
 * The top of a reading list (docs/design/page-inventory.md Phase 3A): its picture, the h1 (the list's name), public or
 * private, how many novels and followers, the description, the owner (avatar, name and @username, a link to the
 * profile), then the actions: for the owner «تعديل القائمة» and «حذف القائمة» (confirmed), for anyone else «متابعة
 * القائمة» or «إلغاء المتابعة».
 */
const ListHeader = ({ list, coverUrl, onEdit, onDelete, onFollow, following, followBusy }) => {
  const { t } = useTranslation();
  const ownerName = list.ownerDisplayName || list.ownerUserName;
  const novels = Number(list.novelsCount) || 0;
  const followers = Number(list.followersCount) || 0;

  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-start md:gap-8">
      <ListCover src={coverUrl} name={list.name} novels={list.novels} className="w-36 md:w-44 lg:w-52" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h1 className="text-headline-sm break-words text-on-surface lg:text-headline-md">
          <bdi>{list.name}</bdi>
        </h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-label-md text-on-surface-variant">
          <Pill icon={list.isPublic ? Globe : Lock}>{list.isPublic ? t("readingLists.public") : t("readingLists.private")}</Pill>
          <span>{t("readingLists.novels", { count: novels })}</span>
          <span>{t("readingLists.followers", { count: followers, formatted: formatNumber(followers) })}</span>
        </div>
        {list.description && (
          <p dir="auto" className="max-w-text text-body-lg break-words whitespace-pre-line text-on-surface-variant">
            {list.description}
          </p>
        )}
        {list.ownerUserName && (
          <Anchor
            href={`/profile/${encodeURIComponent(list.ownerUserName)}`}
            aria-label={[`${t("readingLists.owner")}: ${ownerName}`, badgeLabel(t, list.badge)].filter(Boolean).join("، ")}
            className="group relative -ms-1 flex w-fit max-w-full items-center gap-3 rounded-full py-1 ps-1 pe-3"
          >
            <Avatar src={list.ownerProfilePhoto} name={ownerName} size={40} decorative frame={list.frame} />
            <span className="flex min-w-0 flex-col items-start">
              <MemberName name={ownerName} badge={list.badge} className="max-w-full text-title-sm text-on-surface group-hover:underline" />
              <span className="max-w-full truncate text-body-sm text-on-surface-variant">
                <bdi>@{list.ownerUserName}</bdi>
              </span>
            </span>
          </Anchor>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {list.isOwner ? (
            <>
              <Button variant="tonal" icon={Pencil} onClick={onEdit}>
                {t("readingLists.edit")}
              </Button>
              <Button variant="destructive" icon={Trash2} onClick={onDelete}>
                {t("readingLists.delete")}
              </Button>
            </>
          ) : (
            <Button
              variant={following ? "tonal" : "primary"}
              icon={following ? BookmarkCheck : BookmarkPlus}
              loading={followBusy}
              onClick={onFollow}
            >
              {following ? t("readingLists.unfollow") : t("readingLists.follow")}
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};

export default ListHeader;
