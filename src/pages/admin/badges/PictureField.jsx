import { useId, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUploadBadgePicture } from "../../../hooks/badges/useAdminBadges";
import BadgePicture from "../../../ui/BadgePicture";
import Button from "../../../ui/Button";
import FieldMessage from "../../../ui/FieldMessage";
import { PICTURE_ACCEPT, isSignedOut, pictureProblem } from "./badge-rules";

/** The size of a picked picture, or {} for a file the browser can't read (the server then says why). */
const sizeOf = async (file) => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight };
  } catch {
    return {};
  } finally {
    URL.revokeObjectURL(url);
  }
};

/**
 * One picture of a level: what it is for, how it looks, and the button that picks a file and sends it at once. The server
 * stores it and answers its address (`onChange`), which is only used once the badge is saved.
 */
const PictureField = ({ label, helper, level, url, error, disabled, onChange, onBusy }) => {
  const { t } = useTranslation();
  const id = useId();
  const input = useRef(null);
  const upload = useUploadBadgePicture();
  const [problem, setProblem] = useState(null);

  const pick = async (file) => {
    if (!file) return;
    setProblem(null);
    const wrong = pictureProblem(file) ?? pictureProblem(file, await sizeOf(file));
    if (wrong) {
      const { name, ...values } = wrong;
      setProblem(t(`admin.badges.problems.${name}`, values));
      return;
    }
    onBusy(1);
    try {
      const stored = await upload.mutateAsync(file);
      onChange(stored.url);
    } catch (failure) {
      setProblem(isSignedOut(failure) ? t("admin.badges.signedOut.action") : failure.message);
    } finally {
      onBusy(-1);
    }
  };

  const action = t(url ? "admin.badges.picture.change" : "admin.badges.picture.upload");
  const message = problem ?? error;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-3">
        <BadgePicture src={url || null} className="w-16" />
        <div className="flex min-w-0 flex-1 basis-36 flex-col items-start gap-1.5">
          <p className="text-title-sm text-on-surface">{label}</p>
          <input
            ref={input}
            type="file"
            accept={PICTURE_ACCEPT}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const [file] = event.target.files;
              event.target.value = "";
              pick(file);
            }}
          />
          <Button
            variant="outlined"
            size="compact"
            icon={ImagePlus}
            loading={upload.isPending}
            keepFocus
            disabled={disabled}
            aria-label={t("admin.badges.picture.uploadNamed", { what: label, action, level })}
            aria-invalid={message ? "true" : undefined}
            aria-describedby={id}
            onClick={() => input.current?.click()}
          >
            {action}
          </Button>
        </div>
      </div>
      <FieldMessage id={id} error={message} helper={helper} />
    </div>
  );
};

export default PictureField;
