import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import Button from "../../ui/Button";
import Sheet from "../../ui/Sheet";
import TextArea from "../../ui/TextArea";

// The networks' own marks (Lucide has none for WhatsApp, and its X is the old bird): 20px, in the text colour.
const MARKS = {
  whatsapp:
    "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z",
  x: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  facebook:
    "M12 2C6.477 2 2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12c0-5.523-4.477-10-10-10Z",
};

const Mark = ({ name }) => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="size-5 shrink-0 fill-current">
    <path d={MARKS[name]} />
  </svg>
);

const openShare = (url, features) => window.open(url, "_blank", features ? `noopener,${features}` : "noopener");

/**
 * Share a novel or a post (docs/design/page-inventory.md §2, Phase 1B: the old modal on a Sheet; the novel page tries the
 * system's share sheet first and opens this where there is none). A preview (cover, title, the start of the text, the
 * site), the link with «نسخ الرابط», an optional message and WhatsApp, X and Facebook (each opens the network's own
 * share page in a new tab). Same props as before.
 */
const ShareModal = ({ isOpen, onClose, title, description, imageUrl, shareUrl, itemType = "novel" }) => {
  const [customMessage, setCustomMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState(Boolean(isOpen));
  // A preview picture that can't load is left out (the title and text still say what is shared).
  const [brokenImage, setBrokenImage] = useState(null);
  if (isOpen && !opened) setOpened(true);
  if (!opened) return null;

  const text = customMessage.trim() || `${title} - ${description ?? ""}`.trim();
  const host = (() => {
    try {
      return new URL(shareUrl).hostname;
    } catch {
      return "";
    }
  })();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("تم نسخ الرابط بنجاح");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("فشل نسخ الرابط");
    }
  };

  const shareOn = {
    whatsapp: () => openShare(`https://wa.me/?text=${encodeURIComponent(`${text}\n${shareUrl}`)}`),
    x: () =>
      openShare(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`,
        "width=600,height=400"
      ),
    facebook: () => {
      // Facebook can't read a local address: copy it instead.
      if (/localhost|127\.0\.0\.1/.test(shareUrl)) {
        copyLink();
        toast.info("لا يمكن مشاركة روابط localhost على Facebook. تم نسخ الرابط!");
        return;
      }
      openShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, "width=600,height=600");
    },
  };

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={onClose}
      title={itemType === "novel" ? "مشاركة الرواية" : itemType === "chapter" ? "مشاركة الفصل" : "مشاركة المنشور"}
      closeOnBackdrop={!customMessage.trim()}
      initialFocus="[data-share-copy]"
    >
      <div className="flex flex-col gap-5 pb-2">
        <div className="flex gap-3 rounded-card bg-surface-container p-3">
          {imageUrl && imageUrl !== brokenImage && (
            <span className="relative w-16 shrink-0 overflow-hidden rounded-cover bg-surface-container-highest image-frame">
              <img
                src={imageUrl}
                alt=""
                width={64}
                height={96}
                onError={() => setBrokenImage(imageUrl)}
                className="aspect-[2/3] w-full object-cover"
              />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="line-clamp-2 text-title-sm text-on-surface">{title}</span>
            {description && (
              <span dir="auto" className="line-clamp-2 text-body-sm text-on-surface-variant">
                {description}
              </span>
            )}
            {host && (
              <bdi dir="ltr" className="mt-auto text-body-sm text-on-surface-variant">
                {host}
              </bdi>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-input bg-field p-1 ps-4">
          <input
            readOnly
            dir="ltr"
            aria-label="رابط المشاركة"
            value={shareUrl}
            onFocus={(event) => event.target.select()}
            className="min-w-0 flex-1 bg-transparent text-body-md text-on-surface-variant outline-hidden"
          />
          <Button size="compact" icon={copied ? Check : Copy} onClick={copyLink} data-share-copy="">
            {copied ? "تم النسخ" : "نسخ الرابط"}
          </Button>
        </div>

        <TextArea
          label="أضف رسالة (اختياري)"
          value={customMessage}
          onChange={(event) => setCustomMessage(event.target.value)}
          rows={2}
          dir="auto"
        />

        <div>
          <p className="mb-2 text-title-sm text-on-surface">مشاركة عبر</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="tonal" size="compact" onClick={shareOn.whatsapp}>
              <span className="flex items-center gap-2">
                <Mark name="whatsapp" />
                واتساب
              </span>
            </Button>
            <Button variant="tonal" size="compact" onClick={shareOn.x}>
              <span className="flex items-center gap-2">
                <Mark name="x" />
                إكس
              </span>
            </Button>
            <Button variant="tonal" size="compact" onClick={shareOn.facebook}>
              <span className="flex items-center gap-2">
                <Mark name="facebook" />
                فيسبوك
              </span>
            </Button>
          </div>
          <p className="mt-2 text-body-sm text-on-surface-variant">سيتم عرض الصورة والوصف تلقائياً عند المشاركة</p>
        </div>
      </div>
    </Sheet>
  );
};

export default ShareModal;
