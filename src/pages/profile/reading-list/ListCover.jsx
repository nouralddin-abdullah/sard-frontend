import { useState } from "react";
import { BookMarked } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../../../utils/cx";
import Icon from "../../../ui/Icon";
import NovelCover from "../../../ui/novel/NovelCover";

/**
 * A reading list's picture: a square with radius 16 and the image frame. Its own cover when it has one; otherwise its
 * first novels' covers side by side (as the app shows a list without a picture), or the list icon when it is empty.
 * A cover that can't load is treated as none. The old page showed a stock photo from an outside site instead.
 */
const ListCover = ({ src, name, novels = [], className }) => {
  const { t } = useTranslation();
  const covers = novels.slice(0, 3);
  const [broken, setBroken] = useState(null);
  const picture = src && src !== broken ? src : null;
  return (
    <div
      className={cx(
        "relative isolate aspect-square shrink-0 overflow-hidden rounded-card bg-surface-container-highest image-frame",
        className
      )}
    >
      {picture ? (
        <img
          src={picture}
          onError={() => setBroken(picture)}
          alt={t("readingLists.coverAlt", { name })}
          width={320}
          height={320}
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      ) : covers.length > 0 ? (
        <div aria-hidden="true" className="absolute inset-0 flex">
          {covers.map((novel) => (
            <NovelCover
              key={novel.novelId}
              src={novel.coverImageUrl}
              title={novel.title}
              alt=""
              fill
              rounded="rounded-none"
              loading="eager"
              sizes="96px"
              className="min-w-0 flex-1"
            />
          ))}
        </div>
      ) : (
        <span className="absolute inset-0 flex items-center justify-center">
          <Icon icon={BookMarked} size={40} className="text-on-surface-variant" />
        </span>
      )}
    </div>
  );
};

export default ListCover;
