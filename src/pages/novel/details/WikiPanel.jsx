import { useState } from "react";
import { BookMarked, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../../ui/Anchor";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";

/** An entry's picture (3:4, the 6% frame), or the wiki icon on a quiet tone without one or when it fails to load. */
const EntryPicture = ({ src }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-input bg-surface-container-highest image-frame">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          width={150}
          height={200}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <Icon icon={BookMarked} size={28} className="text-outline" />
      )}
    </span>
  );
};

/**
 * «الموسوعة» (shown when the novel's wiki has entries): its first entries as cards, each a link to the entry (picture,
 * name, section), then «عرض الموسوعة كاملة», a link to /novel/{id}/wikipedia.
 */
const WikiPanel = ({ novel, entries, total }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4 pt-4">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 2xl:grid-cols-4">
        {entries.map((entry) => (
          <li key={entry.id}>
            <Anchor
              href={`/novel/${novel.id}/wikipedia/${entry.id}`}
              className="group relative flex flex-col gap-2 rounded-input"
            >
              <EntryPicture src={entry.imageUrl} />
              <span className="flex flex-col">
                <span className="line-clamp-2 text-title-sm text-on-surface group-hover:underline">
                  <bdi>{entry.name.trim()}</bdi>
                </span>
                {entry.section && <span className="truncate text-body-sm text-on-surface-variant">{entry.section}</span>}
              </span>
            </Anchor>
          </li>
        ))}
      </ul>
      <Button
        href={`/novel/${novel.id}/wikipedia`}
        variant="tonal"
        trailingIcon={ChevronRight}
        mirror
        className="self-start"
      >
        {t("novel.wiki.all", { count: total })}
      </Button>
    </div>
  );
};

export default WikiPanel;
