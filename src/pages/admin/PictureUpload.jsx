import { useId, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import FieldMessage from "../../ui/FieldMessage";
import { isSignedOut } from "./badges/badge-rules";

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
 * A picture of an admins' form: how it looks (`picture`), what it is for, and the button that picks a file and sends it at
 * once with `upload` (a mutation that resolves to { url, … }). The server's address of it (`onChange`) is only used once the
 * form is saved. `problemOf(file, size)` says in words why a file can't be sent, first without its size; `refuse(stored)`,
 * why what the server has stored isn't one for this place.
 */
const PictureUpload = ({ label, actionLabel, helper, picture, hasPicture, accept, upload, problemOf, refuse, error, disabled, onChange, onBusy }) => {
  const { t } = useTranslation();
  const id = useId();
  const input = useRef(null);
  const [problem, setProblem] = useState(null);

  const pick = async (file) => {
    if (!file) return;
    setProblem(null);
    const wrong = problemOf(file) ?? problemOf(file, await sizeOf(file));
    if (wrong) {
      setProblem(wrong);
      return;
    }
    onBusy(1);
    try {
      const stored = await upload.mutateAsync(file);
      const refused = refuse?.(stored) ?? null;
      if (refused) setProblem(refused);
      else onChange(stored.url);
    } catch (failure) {
      setProblem(isSignedOut(failure) ? t("admin.badges.signedOut.action") : failure.message);
    } finally {
      onBusy(-1);
    }
  };

  const action = t(hasPicture ? "admin.badges.picture.change" : "admin.badges.picture.upload");
  const message = problem ?? error;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-3">
        {picture}
        <div className="flex min-w-0 flex-1 basis-36 flex-col items-start gap-1.5">
          <p className="text-title-sm text-on-surface">{label}</p>
          <input
            ref={input}
            type="file"
            accept={accept}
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
            aria-label={actionLabel(action)}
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

export default PictureUpload;
