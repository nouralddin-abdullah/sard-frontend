import { useEffect, useId, useMemo, useState } from "react";
import { ImagePlus, Images, SquarePen, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAddGalleryImage } from "../../../hooks/entity/useAddGalleryImage";
import { useDeleteGalleryImage } from "../../../hooks/entity/useDeleteGalleryImage";
import { useReorderGalleryImages } from "../../../hooks/entity/useReorderGalleryImages";
import { useUpdateGalleryImage } from "../../../hooks/entity/useUpdateGalleryImage";
import Button from "../../../ui/Button";
import ConfirmDialog from "../../../ui/ConfirmDialog";
import Icon from "../../../ui/Icon";
import MenuItem from "../../../ui/MenuItem";
import MenuSeparator from "../../../ui/MenuSeparator";
import { formatNumber } from "../../../ui/format";
import SaveBar from "../../work/studio/SaveBar";
import { mergeOrder, sameOrder } from "../../work/studio/chapter-list.js";
import CaptionSheet from "./CaptionSheet";
import EditorSection from "./EditorSection";
import GalleryImageSheet from "./GalleryImageSheet";
import ReorderRow from "./ReorderRow";
import { nextOrderIndex } from "./entry-edit.js";
import { failureText, withMessage } from "./failure";
import useReorderList from "./useReorderList";

const webAddress = (value) => (/^https?:\/\/\S+$/i.test(String(value ?? "").trim()) ? String(value).trim() : null);

/**
 * «معرض الصور» of the entry editor (docs/design/page-inventory.md Phase 5C): the pictures in her order, each with its
 * caption; choosing one edits its caption (CaptionSheet), «⋮» edits it or deletes the picture (confirmed, by its number
 * and caption). «إضافة صورة» uploads one with a caption (GalleryImageSheet). The order changes as the articles' do
 * (the API reorders the gallery too) and waits in its own save bar. Writes go through the page's lock.
 */
const GallerySection = ({ novelId, entityId, images, run, busy, onDirty, refetch }) => {
  const { t } = useTranslation();
  const hintId = useId();
  const addImage = useAddGalleryImage();
  const updateImage = useUpdateGalleryImage();
  const deleteImage = useDeleteGalleryImage();
  const reorderImages = useReorderGalleryImages();

  const byId = useMemo(() => new Map(images.map((image) => [image.id, image])), [images]);
  const serverOrder = useMemo(() => images.map((image) => image.id), [images]);
  const [localOrder, setLocalOrder] = useState(null);
  const order = mergeOrder(localOrder, serverOrder);
  const orderDirty = localOrder !== null && !sameOrder(order, serverOrder);
  const savingOrder = busy === "gallery-order";

  const [adding, setAdding] = useState(false);
  // The picture whose caption is open (kept while the sheet closes, so it closes with its animation).
  const [captionOf, setCaptionOf] = useState(null); // { id, src, caption, index }
  const [captionOpen, setCaptionOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null); // { id, caption, index }
  const [addDirty, setAddDirty] = useState(false);
  const [captionDirty, setCaptionDirty] = useState(false);

  useEffect(() => onDirty("galleryOrder", orderDirty), [onDirty, orderDirty]);
  useEffect(() => onDirty("galleryAdd", addDirty), [onDirty, addDirty]);
  useEffect(() => onDirty("caption", captionDirty), [onDirty, captionDirty]);

  const reorder = useReorderList({
    order,
    onOrderChange: setLocalOrder,
    moved: (id, position, total) =>
      t("wikiEditor.gallery.moved", {
        index: formatNumber(order.indexOf(id) + 1),
        position: formatNumber(position),
        total: formatNumber(total),
      }),
  });

  const openCaption = (details) => {
    setCaptionOf(details);
    setCaptionOpen(true);
  };

  const upload = ({ file, caption }) =>
    run("gallery-add", async () => {
      const formData = new FormData();
      formData.append("EntityId", entityId);
      formData.append("ImageFile", file);
      if (caption) formData.append("Caption", caption);
      formData.append("OrderIndex", String(nextOrderIndex(images)));
      try {
        await addImage.mutateAsync({ novelId, entityId, formData });
      } catch (error) {
        throw withMessage(error, failureText(t, error, t("wikiEditor.gallery.sheet.failed")));
      }
      setAddDirty(false);
      setAdding(false);
      toast.success(t("wikiEditor.gallery.sheet.uploaded"));
      return true;
    });

  const saveCaption = (caption) =>
    run("caption", async () => {
      const image = captionOf;
      try {
        await updateImage.mutateAsync({ novelId, entityId, imageId: image.id, caption });
      } catch (error) {
        throw withMessage(error, failureText(t, error, t("wikiEditor.gallery.captionSheet.failed")));
      }
      setCaptionDirty(false);
      setCaptionOpen(false);
      toast.success(t("wikiEditor.gallery.captionSheet.saved"));
      return true;
    });

  const confirmDelete = () =>
    run("gallery-delete", async () => {
      const image = pendingDelete;
      if (!image) return;
      try {
        await deleteImage.mutateAsync({ novelId, entityId, imageId: image.id });
      } catch (error) {
        if (error?.code === "GalleryImageNotFound") {
          await refetch();
          setPendingDelete(null);
          toast.info(t("wikiEditor.gallery.alreadyDeleted"));
          return;
        }
        toast.error(failureText(t, error, t("wikiEditor.gallery.deleteFailed")));
        return;
      }
      setLocalOrder((current) => (current ? current.filter((id) => id !== image.id) : current));
      setPendingDelete(null);
      toast.success(t("wikiEditor.gallery.deleted"));
    });

  const saveOrder = () =>
    run("gallery-order", async () => {
      const sent = order;
      try {
        await reorderImages.mutateAsync({ novelId, entityId, orderedImageIds: sent });
      } catch (error) {
        if (error?.code === "OperationFailed") {
          await refetch();
          toast.info(t("wikiEditor.gallery.orderStale"));
          return;
        }
        toast.error(failureText(t, error, t("wikiEditor.gallery.orderFailed")));
        return;
      }
      setLocalOrder(null);
      toast.success(t("wikiEditor.gallery.orderSaved"));
    });

  const ordered = order.map((id) => byId.get(id)).filter(Boolean);

  return (
    <EditorSection
      id="gallery"
      title={t("wikiEditor.gallery.title")}
      description={t("wikiEditor.gallery.description")}
      unsaved={orderDirty}
      action={
        <Button variant="tonal" size="compact" icon={ImagePlus} onClick={() => setAdding(true)} className="w-full sm:w-auto">
          {t("wikiEditor.gallery.add")}
        </Button>
      }
    >
      {ordered.length === 0 ? (
        <p className="flex items-center gap-3 rounded-card bg-surface-container p-4 text-body-md text-on-surface-variant lg:p-5">
          <Icon icon={Images} size={20} />
          {t("wikiEditor.gallery.empty")}
        </p>
      ) : (
        <>
          {ordered.length > 1 && (
            <p id={hintId} className="text-body-sm text-on-surface-variant">
              {t("wikiEditor.gallery.reorderHint")}
            </p>
          )}
          <ol
            ref={reorder.listRef}
            aria-label={t("wikiEditor.gallery.list")}
            className="flex flex-col divide-y divide-outline-variant rounded-card bg-surface-container"
          >
            {ordered.map((image, index) => {
              const number = formatNumber(index + 1);
              const caption = String(image.caption ?? "").trim();
              const src = webAddress(image.imageUrl);
              const details = { id: image.id, src, caption, index: number };
              return (
                <ReorderRow
                  key={image.id}
                  id={image.id}
                  index={index}
                  count={ordered.length}
                  reorder={reorder}
                  hintId={hintId}
                  disabled={savingOrder}
                  dragging={reorder.drag.dragging === index}
                  style={reorder.drag.styleOf(index)}
                  names={{
                    handle: t("wikiEditor.gallery.handle", { index: number }),
                    up: t("wikiEditor.gallery.upLabel", { index: number }),
                    down: t("wikiEditor.gallery.downLabel", { index: number }),
                    actions: t("wikiEditor.gallery.actions", { index: number }),
                  }}
                  menu={
                    <>
                      <MenuItem icon={SquarePen} onSelect={() => openCaption(details)}>
                        {t("wikiEditor.gallery.editCaption")}
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem icon={Trash2} destructive onSelect={() => setPendingDelete(details)}>
                        {t("wikiEditor.gallery.delete")}
                      </MenuItem>
                    </>
                  }
                >
                  <div className="flex items-start gap-3">
                    <span className="relative isolate flex aspect-[4/3] w-24 shrink-0 items-center justify-center overflow-hidden rounded-input bg-surface-container-highest image-frame">
                      {src ? (
                        <img src={src} alt="" width={96} height={72} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
                      ) : (
                        <Icon icon={Images} size={20} className="text-outline" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => openCaption(details)}
                        aria-label={t("wikiEditor.gallery.open", { index: number })}
                        className="text-start text-title-sm text-on-surface before:absolute before:inset-0"
                      >
                        {t("wikiEditor.gallery.image", { index: number })}
                      </button>
                      <span className="line-clamp-2 break-words text-body-sm text-on-surface-variant" dir="auto">
                        {caption || t("wikiEditor.gallery.noCaption")}
                      </span>
                    </span>
                  </div>
                </ReorderRow>
              );
            })}
          </ol>
          {orderDirty && (
            <SaveBar note={t("wikiEditor.gallery.orderChanged")}>
              <Button loading={savingOrder} disabled={Boolean(busy) && !savingOrder} onClick={saveOrder} className="w-full sm:w-auto">
                {t("wikiEditor.gallery.saveOrder")}
              </Button>
              <Button variant="text" icon={Undo2} mirror onClick={() => setLocalOrder(null)} disabled={savingOrder} className="w-full sm:w-auto">
                {t("wikiEditor.undo")}
              </Button>
            </SaveBar>
          )}
        </>
      )}
      <p aria-live="polite" className="sr-only">
        {reorder.announcement}
      </p>

      <GalleryImageSheet
        open={adding}
        onClose={() => {
          setAdding(false);
          setAddDirty(false);
        }}
        onUpload={upload}
        saving={busy === "gallery-add"}
        blocked={Boolean(busy)}
        onDirtyChange={setAddDirty}
      />
      <CaptionSheet
        open={captionOpen}
        onClose={() => {
          setCaptionOpen(false);
          setCaptionDirty(false);
        }}
        image={captionOf}
        onSave={saveCaption}
        saving={busy === "caption"}
        blocked={Boolean(busy)}
        onDirtyChange={setCaptionDirty}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        destructive
        loading={busy === "gallery-delete"}
        title={t("wikiEditor.gallery.deleteTitle", { index: pendingDelete?.index ?? "" })}
        message={
          pendingDelete?.caption
            ? t("wikiEditor.gallery.deleteMessageCaption", { caption: pendingDelete.caption })
            : t("wikiEditor.gallery.deleteMessage")
        }
        confirmLabel={t("wikiEditor.gallery.deleteConfirm")}
      />
    </EditorSection>
  );
};

export default GallerySection;
