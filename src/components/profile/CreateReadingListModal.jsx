import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useCreateReadingList } from "../../hooks/reading-list/useCreateReadingList";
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
 * Creates a reading list (docs/design/page-inventory.md §2: a Sheet with the old props, plus `onCreated(list)`): an
 * optional cover, the name, an optional description, public or private (with what private means). Problems are said
 * under the field or in an error banner above the button (role="alert"), never only in a toast; the form keeps what
 * she typed. A backdrop click doesn't close it once something is written.
 */
const CreateReadingListModal = ({ isOpen, onClose, onCreated }) => {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [privacy, setPrivacy] = useState("public");
  const [cover, setCover] = useState(null);
  const [preview, setPreview] = useState(null);
  const [nameError, setNameError] = useState(null);
  const [coverError, setCoverError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const fileInput = useRef(null);
  const nameInput = useRef(null);
  const coverLabelId = useId();
  const createList = useCreateReadingList();
  // Rendered from its first opening on (closed until then), so it can close with its animation and return focus.
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);

  // A clean form every time it opens.
  useEffect(() => {
    if (!isOpen) return;
    setName("");
    setDescription("");
    setPrivacy("public");
    setCover(null);
    setNameError(null);
    setCoverError(null);
    setSubmitError(null);
  }, [isOpen]);

  // The preview's object URL lives as long as the chosen file.
  useEffect(() => {
    if (!cover) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(cover);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [cover]);

  const pickCover = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) return setCoverError(t("readingLists.coverType"));
    if (file.size > COVER_MAX_BYTES) return setCoverError(t("readingLists.coverTooLarge"));
    setCoverError(null);
    setCover(file);
  };

  const submit = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(t("readingLists.nameRequired"));
      // The field says what's missing under it; focus goes there, so a screen reader hears it and she can type at once.
      nameInput.current?.focus();
      return;
    }
    setSubmitError(null);
    createList.mutate(
      {
        name: trimmed.slice(0, NAME_MAX),
        description: description.trim() || undefined,
        isPublic: privacy === "public",
        coverImage: cover,
      },
      {
        onSuccess: (data) => {
          toast.success(t("readingLists.created"));
          // POST /api/readinglist answers { success, message, readingList: {...} }.
          onCreated?.(data?.readingList ?? data);
          onClose();
        },
        onError: (error) => {
          // The API answers 400 with code DuplicateListName when she already has a list with this name.
          setSubmitError(
            error.response?.data?.code === "DuplicateListName" ? t("readingLists.duplicate") : t("readingLists.createFailed")
          );
        },
      }
    );
  };

  if (!opened) return null;

  const formId = `${coverLabelId}-form`;
  const dirty = Boolean(name || description || cover);

  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={t("readingLists.createTitle")}
      closeOnBackdrop={!dirty}
      initialFocus='input:not([type="file"])'
      footer={
        <Button type="submit" form={formId} loading={createList.isPending}>
          {t("readingLists.create")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4 pt-1">
        <div className="flex items-center gap-4">
          <span className="relative isolate flex aspect-[2/3] w-16 shrink-0 items-center justify-center overflow-hidden rounded-cover bg-surface-container-highest image-frame">
            {preview ? (
              <img src={preview} alt={t("readingLists.coverPreview")} className="absolute inset-0 size-full object-cover" />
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
                {cover ? t("readingLists.changeCover") : t("readingLists.chooseCover")}
              </Button>
              {cover && (
                <Button variant="text" size="compact" onClick={() => setCover(null)}>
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
        {submitError && (
          <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
            {submitError}
          </p>
        )}
      </form>
    </Sheet>
  );
};

export default CreateReadingListModal;
