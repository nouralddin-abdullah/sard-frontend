import { useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { ArrowUp, ImagePlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Icon from "../Icon";
import IconButton from "../IconButton";
import { formatNumber } from "../format";
import { cx } from "../../utils/cx";

/** The longest comment the API takes (as the old panel checked). */
const MAX_LENGTH = 2000;
// The count shows once the words come near the limit.
const COUNT_FROM = 1800;

/**
 * The comment box pinned at the bottom of a comments sheet (the app's composer), for the reader's comments and a
 * profile post's: whom a reply answers (with a way to stop replying), a picture's 64 thumbnail with «×», the picture
 * button, the words (growing with them up to a few lines) and «إرسال» (ArrowUp, §9), off until there is something to
 * send. Enter is a new line; the button sends.
 * `onSend({ content, image })` resolves true once posted (the box empties) or false (it keeps her words). `ref.focus()`
 * puts the cursor in the words.
 */
const CommentComposer = ({ ref, replyTo, onCancelReply, sending, onSend }) => {
  const { t } = useTranslation();
  const hintId = useId();
  const field = useRef(null);
  const fileInput = useRef(null);
  const [text, setText] = useState("");
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);

  useImperativeHandle(ref, () => ({ focus: () => field.current?.focus() }), []);

  // The thumbnail's object URL is let go when the picture changes or the box goes.
  useEffect(() => {
    if (!image) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const tooLong = text.length > MAX_LENGTH;
  const canSend = (text.trim() !== "" || Boolean(image)) && !tooLong && !sending;

  const submit = async (event) => {
    event.preventDefault();
    if (!canSend) return;
    const posted = await onSend({ content: text, image });
    if (posted) {
      setText("");
      setImage(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  return (
    <form onSubmit={submit} className="flex w-full! flex-col gap-2" aria-label={t("comments.composer")}>
      {replyTo && (
        <div className="flex items-center gap-2 rounded-input bg-surface-container-high ps-3 text-body-sm text-on-surface-variant">
          <span className="min-w-0 flex-1 truncate">
            {t("comments.replyingTo")} <bdi className="text-on-surface">{replyTo.name}</bdi>
          </span>
          <IconButton icon={X} size="sm" label={t("comments.cancelReply")} onClick={onCancelReply} />
        </div>
      )}
      {preview && (
        <span className="relative size-16 overflow-hidden rounded-input image-frame">
          <img src={preview} alt={t("comments.imageAttached")} className="size-full object-cover" />
          <span className="absolute end-0 top-0">
            <IconButton
              icon={X}
              size="sm"
              variant="tonal"
              label={t("comments.imageRemove")}
              onClick={() => {
                setImage(null);
                if (fileInput.current) fileInput.current.value = "";
              }}
            />
          </span>
        </span>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file && file.type.startsWith("image/")) setImage(file);
          }}
        />
        <IconButton icon={ImagePlus} label={image ? t("comments.imageChange") : t("comments.imageAdd")} onClick={() => fileInput.current?.click()} />
        <textarea
          ref={field}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={1}
          dir="auto"
          placeholder={t("comments.placeholder")}
          aria-label={t("comments.placeholder")}
          aria-describedby={text.length >= COUNT_FROM ? hintId : undefined}
          aria-invalid={tooLong || undefined}
          className={cx(
            "field-sizing-content max-h-40 min-h-12 min-w-0 flex-1 resize-none rounded-input bg-surface-container-high px-4 py-3 text-body-md text-on-surface outline-hidden placeholder:text-on-surface-variant focus-visible:inset-ring focus-visible:inset-ring-outline-strong",
            tooLong && "inset-ring inset-ring-error"
          )}
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label={t("comments.send")}
          aria-busy={sending || undefined}
          className={cx(
            "relative inline-flex size-12 shrink-0 items-center justify-center rounded-full state-layer lg:size-10",
            canSend ? "bg-primary text-on-primary" : "bg-on-surface/12 text-on-surface/38"
          )}
        >
          <Icon icon={ArrowUp} size={20} />
        </button>
      </div>
      {text.length >= COUNT_FROM && (
        <p id={hintId} className={cx("text-end text-body-sm", tooLong ? "text-error" : "text-on-surface-variant")}>
          <bdi>
            {formatNumber(text.length)}/{formatNumber(MAX_LENGTH)}
          </bdi>
        </p>
      )}
    </form>
  );
};

export default CommentComposer;
