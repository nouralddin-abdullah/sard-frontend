import { useEffect, useId, useMemo, useRef, useState } from "react";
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
import { focusAfterDelete, neighboursOf } from "./read-entry";
import useReorderList from "./useReorderList";
import useSheetDraft from "./useSheetDraft";

const webAddress = (value) => (/^https?:\/\/\S+$/i.test(String(value ?? "").trim()) ? String(value).trim() : null);

/** What the caption sheet and the delete question show of a picture: { id, src, caption, index (its number) }. */
const pictureOf = (image, index) => ({
  id: image.id,
  src: webAddress(image.imageUrl),
  caption: String(image.caption ?? "").trim(),
  index: formatNumber(index + 1),
});

/**
 * «معرض الصور» of the entry editor (docs/design/page-inventory.md Phase 5C): the pictures in her order, each with its
 * caption; choosing one edits its caption (CaptionSheet), «⋮» edits it or deletes the picture (confirmed, by its number
 * and caption). «إضافة صورة» uploads one with a caption (GalleryImageSheet). The order changes as the articles' do
 * (the API reorders the gallery too) and waits in its own save bar. Writes go through the page's lock. The sheets keep
 * what she typed until it is saved or she chooses to leave it; after a delete the focus goes to the next picture.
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

  // The upload and the caption keep what she typed until it is saved or she chooses to leave it (useSheetDraft).
  const uploadDraft = useSheetDraft("galleryAdd", onDirty);
  const captionDraft = useSheetDraft("caption", onDirty);
  const [pendingMove, setPendingMove] = useState(null); // the picture «السابقة» / «التالية» would open
  const [pendingDelete, setPendingDelete] = useState(null); // { id, caption, index }
  const addButton = useRef(null);
  const deleteTarget = useRef(null);

  useEffect(() => onDirty("galleryOrder", orderDirty), [onDirty, orderDirty]);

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

  const openCaption = (details) => captionDraft.openFor(details);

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
        const message = failureText(t, error, t("wikiEditor.gallery.sheet.failed"));
        // Closed meanwhile (it can't be while the save runs, but a sheet's state outlives it): say so; the picture stays.
        if (!uploadDraft.isOpen()) toast.error(message);
        throw withMessage(error, message);
      }
      toast.success(t("wikiEditor.gallery.sheet.uploaded"));
      return true;
    });

  const saveCaption = (caption) =>
    run("caption", async () => {
      const image = captionDraft.item;
      try {
        await updateImage.mutateAsync({ novelId, entityId, imageId: image.id, caption });
      } catch (error) {
        const message = failureText(t, error, t("wikiEditor.gallery.captionSheet.failed"));
        if (!captionDraft.isOpen()) toast.error(message);
        throw withMessage(error, message);
      }
      toast.success(t("wikiEditor.gallery.captionSheet.saved"));
      return true;
    });

  /** The picture `step` away from the one whose caption is open (wrapping round, as the old viewer did). */
  const neighbour = (step) => {
    const ids = order.filter((id) => byId.has(id));
    const at = ids.indexOf(captionDraft.item?.id);
    if (at < 0 || ids.length < 2) return null;
    const index = (at + step + ids.length) % ids.length;
    return pictureOf(byId.get(ids[index]), index);
  };
  const move = (step) => {
    const next = neighbour(step);
    if (!next) return;
    if (captionDraft.isDirty()) setPendingMove(next);
    else captionDraft.replace(next);
  };

  const confirmDelete = () =>
    run("gallery-delete", async () => {
      const image = pendingDelete;
      if (!image) return;
      try {
        await deleteImage.mutateAsync({ novelId, entityId, imageId: image.id });
      } catch (error) {
        if (error?.code === "GalleryImageNotFound") {
          await refetch();
          if (deleteTarget.current) deleteTarget.current.gone = true;
          setPendingDelete(null);
          toast.info(t("wikiEditor.gallery.alreadyDeleted"));
          return;
        }
        toast.error(failureText(t, error, t("wikiEditor.gallery.deleteFailed")));
        return;
      }
      setLocalOrder((current) => (current ? current.filter((id) => id !== image.id) : current));
      if (deleteTarget.current) deleteTarget.current.gone = true;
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
  const askDelete = (picture) => {
    deleteTarget.current = neighboursOf(
      ordered.map((image) => image.id),
      picture.id
    );
    setPendingDelete(picture);
  };

  return (
    <EditorSection
      id="gallery"
      title={t("wikiEditor.gallery.title")}
      description={t("wikiEditor.gallery.description")}
      unsaved={orderDirty}
      action={
        <Button ref={addButton} variant="tonal" size="compact" icon={ImagePlus} onClick={() => uploadDraft.openFor(null)} className="w-full sm:w-auto">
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
              const details = pictureOf(image, index);
              const { src, caption, index: number } = details;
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
                      <MenuItem icon={Trash2} destructive onSelect={() => askDelete(details)}>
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
                        data-row-focus={image.id}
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
        open={uploadDraft.open}
        session={uploadDraft.session}
        onClose={() => uploadDraft.onClose()}
        onDone={uploadDraft.done}
        onUpload={upload}
        saving={busy === "gallery-add"}
        blocked={Boolean(busy)}
        onDirtyChange={uploadDraft.setDirty}
      />
      {uploadDraft.dialog}
      <CaptionSheet
        open={captionDraft.open}
        session={captionDraft.session}
        onClose={() => captionDraft.onClose()}
        onDone={captionDraft.done}
        image={captionDraft.item}
        onSave={saveCaption}
        onMove={move}
        count={ordered.length}
        saving={busy === "caption"}
        blocked={Boolean(busy)}
        onDirtyChange={captionDraft.setDirty}
      />
      {captionDraft.dialog}
      <ConfirmDialog
        open={Boolean(pendingMove)}
        onClose={() => setPendingMove(null)}
        onConfirm={() => {
          captionDraft.replace(pendingMove);
          setPendingMove(null);
        }}
        destructive
        title={t("wikiEditor.discard.title")}
        message={t("wikiEditor.gallery.captionSheet.moveMessage", { index: pendingMove?.index ?? "" })}
        confirmLabel={t("wikiEditor.discard.confirm")}
        cancelLabel={t("wikiEditor.discard.keep")}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        destructive
        loading={busy === "gallery-delete"}
        returnFocusTo={focusAfterDelete(deleteTarget, () => addButton.current)}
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
