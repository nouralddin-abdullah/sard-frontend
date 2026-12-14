import { EllipsisVertical, ListPlus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import StarRating from "../../../ui/StarRating";
import { formatNumber } from "../../../ui/format";
import NovelRow from "../../../ui/novel/NovelRow";
import { translateGenre } from "../../../utils/translate-genre";

/**
 * A novel in a reading list (docs/design/web-design-system.md §11.8 NovelRow): one link to the novel with its cover,
 * title, author, synopsis (two lines) and facts (the score in stars with how many reviewed it, the genres), and a «⋮»
 * outside the link: «أضف إلى قائمة» for everyone (a guest is asked to sign in), and for the list's owner «إزالة من
 * القائمة», confirmed first.
 */
const ListNovelRow = ({ novel, isOwner, onAddToList, onRemove }) => {
  const { t } = useTranslation();
  const score = Number(novel.totalAverageScore) || 0;
  const reviews = Number(novel.reviewCount) || 0;
  const genres = (novel.genres ?? []).map((genre) => translateGenre(genre)).filter(Boolean);

  const stats = (
    <>
      {score > 0 && (
        <span className="inline-flex items-center gap-1">
          <StarRating value={score} size={14} />
          <span className="text-label-md text-on-surface-variant">
            ({t("readingLists.reviews", { count: reviews, formatted: formatNumber(reviews) })})
          </span>
        </span>
      )}
      {genres.length > 0 && <span className="text-label-md text-on-surface-variant">{genres.join(" · ")}</span>}
    </>
  );

  return (
    <NovelRow
      href={`/novel/${novel.slug}`}
      title={novel.title}
      coverUrl={novel.coverImageUrl}
      author={novel.author?.displayName}
      synopsis={novel.summary}
      stats={score > 0 || genres.length > 0 ? stats : null}
      actions={
        <Menu
          label={t("readingLists.novelActions", { title: novel.title })}
          trigger={(props) => (
            <IconButton icon={EllipsisVertical} label={t("readingLists.novelActions", { title: novel.title })} {...props} />
          )}
        >
          <MenuItem icon={ListPlus} onSelect={() => onAddToList(novel)}>
            {t("readingLists.addToList")}
          </MenuItem>
          {isOwner && (
            <>
              <MenuSeparator />
              <MenuItem icon={Trash2} destructive onSelect={() => onRemove(novel)}>
                {t("readingLists.removeNovel")}
              </MenuItem>
            </>
          )}
        </Menu>
      }
    />
  );
};

export default ListNovelRow;
