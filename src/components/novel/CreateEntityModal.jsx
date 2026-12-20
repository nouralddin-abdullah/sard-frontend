import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useCreateEntity } from "../../hooks/entity/useCreateEntity";
import { arabicMessage } from "../../utils/api-error";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import Sheet from "../../ui/Sheet";
import TextArea from "../../ui/TextArea";
import TextField from "../../ui/TextField";

// The API's limits (CreateEntityCommandValidator): name 200, role 100, short description 500; a JPEG, PNG or WebP picture
// of 5 MB or less.
const NAME_MAX = 200;
const ROLE_MAX = 100;
const SHORT_MAX = 500;
const PICTURE_MAX_BYTES = 5 * 1024 * 1024;
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * A new entry in a wiki section (docs/design/page-inventory.md Phase 2B: the old modal as a Sheet, same props): its name,
 * role and short description, and a picture with a preview. POST /api/novels/{novelId}/entities (multipart: Name,
 * Section, Role, ShortDescription, ImageFile; useCreateEntity, which refreshes the wiki). The novel's author only, as
 * the API allows. A refusal is said in the sheet (role="alert", the API's own Arabic message) and the form keeps what
 * she typed; a backdrop click doesn't close it once something was filled in.
 */
// (The page also passes `categoryIcon`, the section's; an entry is sent without one, as before.)
const CreateEntityModal = ({ isOpen, onClose, categoryName = "شخصية", novelId }) => {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [picture, setPicture] = useState(null);
  const [preview, setPreview] = useState(null);
  const [nameError, setNameError] = useState(null);
  const [pictureError, setPictureError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const fileInput = useRef(null);
  const nameInput = useRef(null);
  const formId = useId();
  const pictureLabelId = useId();
  const createEntity = useCreateEntity();
  // Rendered from its first opening on (closed until then), so it can close with its animation and return focus.
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);

  // Empty every time it opens.
  useEffect(() => {
    if (!isOpen) return;
    setName("");
    setRole("");
    setShortDescription("");
    setPicture(null);
    setNameError(null);
    setPictureError(null);
    setSubmitError(null);
  }, [isOpen]);

  // The chosen file's preview lives as long as the file.
  useEffect(() => {
    if (!picture) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(picture);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [picture]);

  if (!opened) return null;

  const filled = Boolean(name.trim() || role.trim() || shortDescription.trim() || picture);
  const saving = createEntity.isPending;

  const pickPicture = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!PICTURE_TYPES.includes(file.type)) return setPictureError(t("wiki.entrySheet.pictureType"));
    if (file.size > PICTURE_MAX_BYTES) return setPictureError(t("wiki.entrySheet.pictureTooLarge"));
    setPictureError(null);
    setPicture(file);
  };

  const submit = (event) => {
    event.preventDefault();
    if (saving || !novelId) return;
    if (!name.trim()) {
      setNameError(t("wiki.entrySheet.nameRequired"));
      nameInput.current?.focus();
      return;
    }
    setSubmitError(null);
    // FormData carries the picture (the backend stores it on Cloudflare R2).
    const formData = new FormData();
    formData.append("Name", name.trim());
    formData.append("Section", categoryName); // Section replaces CategoryName and EntityType
    if (role.trim()) formData.append("Role", role.trim());
    if (shortDescription.trim()) formData.append("ShortDescription", shortDescription.trim());
    if (picture) formData.append("ImageFile", picture);
    createEntity.mutate(
      { novelId, data: formData },
      {
        onSuccess: () => {
          toast.success(t("wiki.entrySheet.created"));
          onClose();
        },
        // The API's Arabic message; a lost connection ("Failed to fetch") gets ours.
        onError: (error) => setSubmitError(arabicMessage(error?.message) || t("wiki.entrySheet.failed")),
      }
    );
  };

  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={t("wiki.entrySheet.title", { section: categoryName })}
      closeOnBackdrop={!filled && !saving}
      dismissible={!saving}
      initialFocus='input:not([type="file"])'
      footer={
        <Button type="submit" form={formId} loading={saving}>
          {t("wiki.entrySheet.create")}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4 pt-1">
        <TextField
          ref={nameInput}
          label={t("wiki.entrySheet.name")}
          value={name}
          maxLength={NAME_MAX}
          required
          error={nameError}
          onChange={(event) => {
            setName(event.target.value);
            if (nameError && event.target.value.trim()) setNameError(null);
          }}
        />
        <TextField
          label={t("wiki.entrySheet.role")}
          value={role}
          maxLength={ROLE_MAX}
          helper={t("wiki.entrySheet.roleHelper")}
          onChange={(event) => setRole(event.target.value)}
        />
        <TextArea
          label={t("wiki.entrySheet.shortDescription")}
          value={shortDescription}
          maxLength={SHORT_MAX}
          showCount
          rows={3}
          onChange={(event) => setShortDescription(event.target.value)}
        />
        <div className="flex items-center gap-4">
          <span className="relative isolate flex aspect-[3/4] w-16 shrink-0 items-center justify-center overflow-hidden rounded-input bg-surface-container-highest image-frame">
            {preview ? (
              <img src={preview} alt={t("wiki.entrySheet.picturePreview")} className="absolute inset-0 size-full object-cover" />
            ) : (
              <Icon icon={ImagePlus} size={24} className="text-on-surface-variant" />
            )}
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span id={pictureLabelId} className="text-title-sm text-on-surface">
              {t("wiki.entrySheet.picture")}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="tonal"
                size="compact"
                aria-describedby={pictureLabelId}
                onClick={() => fileInput.current?.click()}
              >
                {picture ? t("wiki.entrySheet.changePicture") : t("wiki.entrySheet.choosePicture")}
              </Button>
              {picture && (
                <Button variant="text" size="compact" onClick={() => setPicture(null)}>
                  {t("wiki.entrySheet.removePicture")}
                </Button>
              )}
            </div>
            {pictureError && (
              <span role="alert" className="flex items-start gap-1 text-body-sm text-error">
                <Icon icon={CircleAlert} size={16} className="mt-0.5" />
                {pictureError}
              </span>
            )}
          </div>
          <input
            ref={fileInput}
            type="file"
            accept={PICTURE_TYPES.join(",")}
            onChange={pickPicture}
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
          />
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

export default CreateEntityModal;
