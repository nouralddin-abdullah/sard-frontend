import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUpdateReadingList } from "../../hooks/reading-list/useUpdateReadingList";
import { arabicMessage } from "../../utils/api-error";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import SegmentedControl from "../../ui/SegmentedControl";
import Sheet from "../../ui/Sheet";
import TextArea from "../../ui/TextArea";
import TextField from "../../ui/TextField";

const NAME_MAX = 100;
const DESCRIPTION_MAX = 1000;
const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Edits a reading list (docs/design/page-inventory.md Phase 3A: the old modal as a Sheet, same props, plus `coverUrl`,
 * the picture as the page shows it): the cover (change it, or remove it), the name, the description and public or
 * private, filled in with the list as it is. «حفظ التغييرات» is enabled once something changed and sends only what
 * changed (PATCH /api/readinglist/{id}); a refusal is said in the sheet (role="alert") and the form keeps what she
 * typed. A backdrop click doesn't close it once something changed.
 */
const UpdateReadingListModal = ({ isOpen, onClose, readingList, coverUrl }) => {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [privacy, setPrivacy] = useState("public");
  const [cover, setCover] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [preview, setPreview] = useState(null);
  const [nameError, setNameError] = useState(null);
  const [coverError, setCoverError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  // A stored cover that can't load shows the empty cover's icon, as the list page does (ListCover); it is still the
  // list's cover, so «تغيير الصورة» and «إزالة الصورة» stay.
  const [brokenCover, setBrokenCover] = useState(null);
  const fileInput = useRef(null);
  const nameInput = useRef(null);
  const coverLabelId = useId();
  const updateList = useUpdateReadingList();
  // Rendered from its first opening on (closed until then), so it can close with its animation and return focus.
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);

  // Filled in with the list as it is, every time it opens.
  useEffect(() => {
    if (!isOpen || !readingList) return;
    setName(readingList.name ?? "");
    setDescription(readingList.description ?? "");
    setPrivacy(readingList.isPublic ? "public" : "private");
    setCover(null);
    setRemoveCover(false);
    setNameError(null);
    setCoverError(null);
    setSubmitError(null);
    // Only on opening: a refetch while it is open must not wipe what she typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // The chosen file's preview lives as long as the file.
  useEffect(() => {
    if (!cover) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(cover);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [cover]);

  if (!opened || !readingList) return null;

  const original = {
    name: readingList.name ?? "",
    description: readingList.description ?? "",
    isPublic: Boolean(readingList.isPublic),
    hasCover: Boolean(readingList.coverImageUrl),
  };
  const changes = {
    name: name.trim() !== original.name ? name.trim() : undefined,
    description: description.trim() !== original.description.trim() ? description.trim() : undefined,
    isPublic: (privacy === "public") !== original.isPublic ? privacy === "public" : undefined,
    coverImage: cover ?? undefined,
    removeCover: !cover && removeCover && original.hasCover ? true : undefined,
  };
  const changed = Object.values(changes).some((value) => value !== undefined);
  const chosenCover = preview ?? (removeCover ? null : coverUrl ?? readingList.coverImageUrl ?? null);
  const shownCover = chosenCover && chosenCover !== brokenCover ? chosenCover : null;

  const pickCover = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) return setCoverError(t("readingLists.coverType"));
    if (file.size > COVER_MAX_BYTES) return setCoverError(t("readingLists.coverTooLarge"));
    setCoverError(null);
    setCover(file);
    setRemoveCover(false);
  };

  const submit = (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError(t("readingLists.nameRequired"));
      nameInput.current?.focus();
      return;
    }
    if (!changed) return;
    setSubmitError(null);
    updateList.mutate(
      { readingListId: readingList.id, ...changes, name: changes.name?.slice(0, NAME_MAX) },
      {
        onSuccess: () => onClose(),
        onError: (error) => {
          const body = error?.response?.data;
          // 400 DuplicateListName when she already has a list with this name; the API's other messages are mostly
          // English, so only an Arabic one is shown.
          setSubmitError(
            body?.code === "DuplicateListName"
              ? t("readingLists.duplicate")
              : arabicMessage(body?.message) || t("readingLists.updateFailed")
          );
        },
      }
    );
  };

  const formId = `${coverLabelId}-form`;

  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={t("readingLists.editTitle")}
      closeOnBackdrop={!changed}
      initialFocus='input:not([type="file"])'
      footer={
        <Button type="submit" form={formId} loading={updateList.isPending} disabled={!changed}>
          {t("readingLists.save")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4 pt-1">
        <div className="flex items-center gap-4">
          <span className="relative isolate flex aspect-square w-16 shrink-0 items-center justify-center overflow-hidden rounded-input bg-surface-container-highest image-frame">
            {shownCover ? (
              <img
                src={shownCover}
                alt={t("readingLists.coverPreview")}
                onError={() => setBrokenCover(shownCover)}
                className="absolute inset-0 size-full object-cover"
              />
            ) : (
              <Icon icon={ImagePlus} size={24} className="text-on-surface-variant" />
            )}
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span id={coverLabelId} className="text-title-sm text-on-surface">
              {t("readingLists.cover")}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="tonal"
                size="compact"
                aria-describedby={coverLabelId}
                onClick={() => fileInput.current?.click()}
              >
                {chosenCover ? t("readingLists.changeCover") : t("readingLists.chooseCover")}
              </Button>
              {chosenCover && (
                <Button
                  variant="text"
                  size="compact"
                  onClick={() => {
                    setCover(null);
                    setRemoveCover(true);
                  }}
                >
                  {t("readingLists.removeCover")}
                </Button>
              )}
            </div>
            {coverError && (
              <span role="alert" className="flex items-start gap-1 text-body-sm text-error">
                <Icon icon={CircleAlert} size={16} className="mt-0.5" />
                {coverError}
              </span>
            )}
          </div>
          <input
            ref={fileInput}
            type="file"
            accept={COVER_TYPES.join(",")}
            onChange={pickCover}
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
          />
        </div>

        <TextField
          ref={nameInput}
          label={t("readingLists.name")}
          value={name}
          maxLength={NAME_MAX}
          showCount
          required
          error={nameError}
          onChange={(event) => {
            setName(event.target.value);
            if (nameError && event.target.value.trim()) setNameError(null);
          }}
        />
        <TextArea
          label={t("readingLists.description")}
          value={description}
          maxLength={DESCRIPTION_MAX}
          showCount
          rows={3}
          onChange={(event) => setDescription(event.target.value)}
        />
        <div className="flex flex-col items-start gap-2">
          <span className="text-title-sm text-on-surface">{t("readingLists.privacy")}</span>
          <SegmentedControl
            label={t("readingLists.privacy")}
            value={privacy}
            onChange={setPrivacy}
            options={[
              { value: "public", label: t("readingLists.public") },
              { value: "private", label: t("readingLists.private") },
            ]}
          />
          {privacy === "private" && <p className="text-body-sm text-on-surface-variant">{t("readingLists.privateNote")}</p>}
        </div>
        {!changed && <p className="text-body-sm text-on-surface-variant">{t("readingLists.noChanges")}</p>}
        {submitError && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {submitError}
          </p>
        )}
      </form>
    </Sheet>
  );
};

export default UpdateReadingListModal;
