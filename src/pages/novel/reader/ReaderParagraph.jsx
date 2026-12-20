import { memo, useMemo, useState } from "react";
import { ImageOff, MessageSquare, MessageSquarePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import Icon from "../../../ui/Icon";
import { formatNumber } from "../../../ui/format";
import { hideBrokenImages } from "../../../ui/hide-broken-images";
import { cx } from "../../../utils/cx";
import { paragraphKind, safeImageSrc } from "../../../utils/chapter-paragraphs";
import { safeInlineHtml, safeParagraphHtml } from "../../../utils/safe-html";

/**
 * A paragraph's comment marker (docs/design/web-design-system.md §11.15; the app's reader): with comments, a pill (a
 * bubble and the count on surface-container-high) at the end of the paragraph's last line, one letter tall in the line
 * box (its negative margins keep it from ever changing the line spacing) with a 48 touch area; it takes the next line,
 * at the end edge, when the last one is full. Not text: a selection runs past it. It opens the comments sheet for the
 * paragraph.
 */
const CountMarker = ({ count, onClick }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("reader.paragraphComments", { count, formatted: formatNumber(count) })}
      className="sard-marker relative -my-2 ms-2 inline-flex h-6 items-center gap-1 rounded-full bg-surface-container-high px-2 align-middle font-sans text-label-md text-on-surface-variant select-none state-layer hit-target"
    >
      <Icon icon={MessageSquare} size={14} />
      <span aria-hidden="true" className="tabular-nums">
        {formatNumber(count)}
      </span>
    </button>
  );
};

/**
 * A paragraph without comments: the same marker with a plus, out of the text's flow at the paragraph's end corner. It
 * shows on hover (pointer devices), on keyboard focus, and on the paragraph she tapped while the bars are up (touch),
 * so commenting on any paragraph stays one tap away without dotting the page with markers. Hidden, it takes no taps:
 * its 48 touch area lies over the blank end of the last line, where a tap shows or hides the bars (Tab still reaches
 * it, and shows it). Hover only counts where the pointer hovers (Tailwind's hover variants are in @media (hover)).
 */
const AddMarker = ({ active, onClick }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("reader.commentOnParagraph")}
      className={cx(
        "sard-marker absolute end-0 -bottom-3 z-10 inline-flex h-6 items-center rounded-full bg-surface-container-high px-2 font-sans text-on-surface-variant select-none state-layer hit-target",
        "transition-opacity duration-150 ease-out-cubic",
        // One or the other, never both: with both, the stylesheet's order decides (and puts "none" last).
        active
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
      )}
    >
      <Icon icon={MessageSquarePlus} size={14} />
    </button>
  );
};

/** A picture paragraph: as wide as the text at most, rounded, framed, lazy, with its caption as plain text. */
const Picture = ({ src, caption, marker }) => {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  return (
    <figure data-paragraph-kind="image" className="m-0 flex flex-col items-center gap-2">
      {failed ? (
        <span className="flex w-full flex-col items-center gap-2 rounded-card bg-surface-container px-4 py-8 font-sans text-body-sm text-on-surface-variant">
          <Icon icon={ImageOff} size={28} />
          {t("reader.imageFailed")}
        </span>
      ) : (
        <span className="relative inline-block max-w-full overflow-hidden rounded-cover image-frame">
          <img
            src={src}
            alt={caption || t("reader.imageAlt")}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="block h-auto max-h-[80dvh] max-w-full"
          />
        </span>
      )}
      {(caption || marker) && (
        <figcaption className="w-full text-center font-sans text-body-sm text-on-surface-variant">
          {caption}
          {marker}
        </figcaption>
      )}
    </figure>
  );
};

/**
 * One block of the chapter (chapter format v1, docs/design/web-design-system.md §6): text, center, quote, break or
 * image; a kind this site doesn't know yet reads as text. Bold and italic are the author's (the inline HTML is cleaned
 * first: safe-html.js). The wrapper carries the paragraph's id (the ?p= links scroll to it) and the comment marker.
 */
const ReaderParagraph = memo(({ paragraph, active, open, onComment }) => {
  const kind = paragraphKind(paragraph);
  const count = Number(paragraph.commentsCount) || 0;
  // Text paragraphs stored before format v1 may still hold a picture among their words: the older cleaning keeps it,
  // and hides it if its address is dead (hideBrokenImages).
  const html = useMemo(() => {
    if (kind === "center" || kind === "quote") return safeInlineHtml(paragraph.content);
    if (kind === "text") return safeParagraphHtml(paragraph.content);
    return "";
  }, [kind, paragraph.content]);

  if (kind === "break") {
    return (
      <div
        role="separator"
        aria-label="فاصل بين مشهدين"
        data-paragraph-kind="break"
        data-kind="break"
        className="sard-block text-center text-on-surface-variant select-none"
      >
        <span aria-hidden="true">· · ·</span>
      </div>
    );
  }

  const src = kind === "image" ? safeImageSrc(paragraph.content) : null;
  if (kind === "image" && !src) return null;

  const comment = () => onComment(paragraph);
  const marker = count > 0 ? <CountMarker count={count} onClick={comment} /> : null;
  const text = <span ref={hideBrokenImages} dangerouslySetInnerHTML={{ __html: html }} />;

  let body;
  if (kind === "image") {
    body = <Picture src={src} caption={paragraph.caption?.trim() || ""} marker={marker} />;
  } else if (kind === "quote") {
    body = (
      <blockquote data-paragraph-kind="quote" className="m-0 border-s-3 border-outline ps-4">
        <p className="m-0 whitespace-pre-line">
          {text}
          {marker}
        </p>
      </blockquote>
    );
  } else {
    body = (
      <p data-paragraph-kind={kind} className={cx("m-0 whitespace-pre-line", kind === "center" ? "text-center" : "text-start")}>
        {text}
        {marker}
      </p>
    );
  }

  return (
    <div
      data-paragraph-id={paragraph.id}
      data-kind={kind}
      className={cx(
        "sard-block group relative -mx-2 rounded-input px-2 transition-colors duration-150 ease-out-cubic",
        open && "bg-surface-container"
      )}
    >
      {body}
      {count === 0 && <AddMarker active={active} onClick={comment} />}
    </div>
  );
});

ReaderParagraph.displayName = "ReaderParagraph";

export default ReaderParagraph;
