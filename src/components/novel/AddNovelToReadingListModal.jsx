import "../../locale/readingLists";
import { useEffect, useState } from "react";
import { ListPlus, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAddNovelToReadingList } from "../../hooks/reading-list/useAddNovelToReadingList";
import { useGetMyReadingLists } from "../../hooks/reading-list/useGetMyReadingLists";
import Button from "../../ui/Button";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import Icon from "../../ui/Icon";
import RadioGroup from "../../ui/RadioGroup";
import Sheet from "../../ui/Sheet";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import CreateReadingListModal from "../profile/CreateReadingListModal";

// Her lists in one page: the old modal showed the first six only and had no way to reach the rest.
const LISTS_PAGE_SIZE = 50;

/**
 * Adds a novel to one of the member's reading lists (docs/design/page-inventory.md §2: a Sheet with the old props). Her
 * lists as radio rows (name, public or private, how many novels), «قائمة جديدة» (the create sheet opens over this one
 * and the new list comes back chosen) and «إضافة». The add request says how it went with a toast
 * (useAddNovelToReadingList); the sheet closes once it worked.
 */
const AddNovelToReadingListModal = ({ isOpen, onClose, novelId, novelTitle }) => {
  const { t } = useTranslation();
  const [selectedListId, setSelectedListId] = useState(null);
  const [creating, setCreating] = useState(false);
  // Rendered from its first opening on (closed until then), so it can close with its animation and return focus.
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  const lists = useGetMyReadingLists(1, LISTS_PAGE_SIZE, { enabled: Boolean(isOpen) });
  const addNovel = useAddNovelToReadingList();

  // A fresh choice every time it opens.
  useEffect(() => {
    if (isOpen) setSelectedListId(null);
  }, [isOpen]);

  if (!opened) return null;

  const items = lists.data?.items ?? [];
  const add = () => {
    if (!selectedListId) return;
    addNovel.mutate({ readingListId: selectedListId, novelId }, { onSuccess: () => onClose() });
  };

  let body;
  if (lists.isLoading) {
    body = (
      <SkeletonRegion className="flex flex-col">
        {[0, 1, 2].map((row) => (
          <span key={row} className="flex min-h-12 items-center gap-3 py-2">
            <Skeleton variant="avatar" className="size-5" />
            <span className="flex flex-1 flex-col">
              <Skeleton variant="text" className="w-2/5 text-body-lg" />
              <Skeleton variant="text" className="w-1/4 text-body-sm" />
            </span>
          </span>
        ))}
      </SkeletonRegion>
    );
  } else if (lists.error) {
    body = <ErrorRetryPanel error={lists.error} onRetry={() => lists.refetch()} />;
  } else if (items.length === 0) {
    body = (
      <div className="flex flex-col items-center py-6 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
          <Icon icon={ListPlus} size={28} className="text-on-surface-variant" />
        </span>
        <p className="mt-4 text-title-sm text-on-surface">{t("readingLists.empty")}</p>
        <p className="mt-1 text-body-sm text-on-surface-variant">{t("readingLists.emptyHint")}</p>
      </div>
    );
  } else {
    body = (
      <>
        <RadioGroup
          legend={t("readingLists.yourLists")}
          value={selectedListId}
          onChange={setSelectedListId}
          options={items.map((list) => ({
            value: list.id,
            label: <bdi>{list.name}</bdi>,
            description: `${list.isPublic ? t("readingLists.public") : t("readingLists.private")} · ${t("readingLists.novels", { count: Number(list.novelsCount) || 0 })}`,
          }))}
        />
        {!selectedListId && <p className="mt-2 text-body-sm text-on-surface-variant">{t("readingLists.chooseHint")}</p>}
      </>
    );
  }

  return (
    <>
      <Sheet
        open={isOpen}
        onClose={onClose}
        title={t("readingLists.addTitle")}
        footer={
          <>
            <Button variant="tonal" icon={Plus} onClick={() => setCreating(true)}>
              {t("readingLists.new")}
            </Button>
            {items.length > 0 && (
              <Button onClick={add} disabled={!selectedListId} loading={addNovel.isPending}>
                {t("readingLists.add")}
              </Button>
            )}
          </>
        }
      >
        {novelTitle && (
          <p className="mb-2 text-body-md text-on-surface-variant">{t("readingLists.addTo", { title: novelTitle })}</p>
        )}
        {body}
      </Sheet>
      <CreateReadingListModal
        isOpen={creating}
        onClose={() => setCreating(false)}
        onCreated={(list) => list?.id && setSelectedListId(list.id)}
      />
    </>
  );
};

export default AddNovelToReadingListModal;
