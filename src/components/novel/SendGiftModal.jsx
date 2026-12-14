import { useEffect, useRef, useState } from "react";
import { CircleAlert, Minus, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useSendGift } from "../../hooks/novel/useSendGift";
import { useGetWalletBalance } from "../../hooks/wallet/useGetWalletBalance";
import { useGiftMessageMaxLength } from "../../hooks/app/useAppConfig";
import { countCharacters } from "../../utils/text-length";
import { cx } from "../../utils/cx";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import IconButton from "../../ui/IconButton";
import Sheet from "../../ui/Sheet";
import { fieldBox } from "../../ui/field-styles";
import { formatNumber } from "../../ui/format";
import { rovingIndex } from "../../ui/keys";
import flowerGift from "../../assets/gifts/flower-100.png";
import pizzaGift from "../../assets/gifts/pizza-300.png";
import bookGift from "../../assets/gifts/book-500.png";
import crownGift from "../../assets/gifts/Crown-1000.png";
import scepterGift from "../../assets/gifts/Scepter-1500.png";
import castleGift from "../../assets/gifts/Castle-2000.png";
import dragonGift from "../../assets/gifts/Dragon-5000.png";
import universeGift from "../../assets/gifts/Universe-10000.png";

// The API accepts 1 to 100 of a gift per send.
const MIN_QUANTITY = 1;
const MAX_QUANTITY = 100;

// Refusals of the message that are shown under its box as well (#31).
const MESSAGE_REFUSALS = ["GiftMessageTooLong", "Blocked"];

// The gifts the API knows, with their pictures (ids as the API's).
const GIFTS = [
  { id: "ec16dfde-71b8-4e23-8ff5-d1846cdf2036", image: flowerGift, name: "وردة", cost: 100 },
  { id: "88103b01-2e5b-4d06-9ff3-2724f4afba52", image: pizzaGift, name: "بيتزا", cost: 300 },
  { id: "9e17512a-269a-43e8-a571-1a1dc541cb5a", image: bookGift, name: "كتاب", cost: 500 },
  { id: "48bdfb35-9f2c-4198-80c1-58f28eb648ef", image: crownGift, name: "تاج", cost: 1000 },
  { id: "e6bfb3e7-6273-4e6b-a577-6afa71055bce", image: scepterGift, name: "صولجان", cost: 1500 },
  { id: "a4005ee7-f2a5-488a-8757-574030513cd4", image: castleGift, name: "قلعة", cost: 2000 },
  { id: "955f63a6-5f4e-4b10-8743-8ea11f544bae", image: dragonGift, name: "تنين", cost: 5000 },
  { id: "50ca3576-e6ee-4708-8d7d-4e9ce82cf722", image: universeGift, name: "مجرة", cost: 10000 },
];

/** Points, written as the site writes numbers («1,500 نقطة»). */
const points = (value) => `${formatNumber(value)} نقطة`;

/**
 * Send the author a gift (docs/design/page-inventory.md Phase 1B: the old dialog on a Sheet, like the app's gift sheet):
 * her balance, the eight gifts as a radio grid (four across), the quantity (1 to 100), the optional public message (only
 * while GET /api/app/config announces gifts.messageMaxLength, counted as the API counts it), the total and «إرسال
 * الهدية». Same props and the same request (useSendGift); every opening starts without a message.
 */
const SendGiftModal = ({ isOpen, onClose, novelTitle, novelId, preselectedGiftId = null }) => {
  const [selectedGift, setSelectedGift] = useState(preselectedGiftId);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(null);
  const [failure, setFailure] = useState(null);
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  const tiles = useRef([]);

  const { mutate: sendGift, isPending: isSending } = useSendGift();
  const { data: walletData, isPending: balanceLoading } = useGetWalletBalance(Boolean(isOpen));
  // The optional message to the author (#31) only when the API says it accepts one: null from an older API.
  const messageMaxLength = useGiftMessageMaxLength(Boolean(isOpen));

  useEffect(() => {
    if (preselectedGiftId) setSelectedGift(preselectedGiftId);
  }, [preselectedGiftId]);

  if (!opened) return null;

  // Counted as the API counts it: trimmed, in user-perceived characters (an emoji is one).
  const trimmedMessage = messageMaxLength ? message.trim() : "";
  const messageLength = countCharacters(trimmedMessage);
  const messageTooLong = !!messageMaxLength && messageLength > messageMaxLength;
  const userCoins = walletData?.currentBalance || 0;
  const gift = GIFTS.find((item) => item.id === selectedGift) ?? null;
  const totalCost = gift ? gift.cost * quantity : 0;
  const tooExpensive = Boolean(gift) && !balanceLoading && totalCost > userCoins;

  const handleClose = () => {
    setMessage("");
    setMessageError(null);
    setFailure(null);
    onClose();
  };

  const handleSendGift = () => {
    if (!gift || !novelId || messageTooLong) return;
    setFailure(null);
    sendGift(
      { giftId: gift.id, novelId, count: quantity, message: trimmedMessage || undefined },
      {
        onSuccess: () => {
          toast.success(`تم إرسال ${quantity}x ${gift.name} إلى ${novelTitle} بنجاح!`);
          handleClose();
          setQuantity(1);
        },
        onError: (error) => {
          toast.error(error.message || "فشل إرسال الهدية");
          if (MESSAGE_REFUSALS.includes(error.code)) setMessageError(error.message);
          else setFailure(error.message || "فشل إرسال الهدية");
        },
      }
    );
  };

  const setCount = (value) => setQuantity(Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, value)));

  // The grid is one radio group: arrows move the choice, Tab leaves it.
  const chosenIndex = GIFTS.findIndex((item) => item.id === selectedGift);
  const onTileKey = (event, index) => {
    const next = rovingIndex(event, index, GIFTS.length);
    if (next === null) return;
    event.preventDefault();
    setSelectedGift(GIFTS[next].id);
    tiles.current[next]?.focus();
  };

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={handleClose}
      title={`إرسال هدية إلى ${novelTitle}`}
      closeOnBackdrop={!message.trim() && !isSending}
      dismissible={!isSending}
      initialFocus='[role="radio"][tabindex="0"]'
      footer={
        <>
          <Button variant="text" onClick={handleClose} disabled={isSending}>
            إلغاء
          </Button>
          <Button onClick={handleSendGift} disabled={!gift || tooExpensive || messageTooLong} loading={isSending}>
            إرسال الهدية
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <p className="flex items-center gap-2 rounded-input bg-surface-container px-4 py-3 text-body-md text-on-surface">
          <Icon icon={Wallet} size={20} className="text-on-surface-variant" />
          <span className="flex-1">رصيدك الحالي</span>
          <span className="text-title-sm tabular-nums">{balanceLoading ? "…" : points(userCoins)}</span>
        </p>

        <div role="radiogroup" aria-label="اختر هدية" className="grid grid-cols-4 gap-2">
          {GIFTS.map((item, index) => {
            const chosen = item.id === selectedGift;
            return (
              <button
                key={item.id}
                ref={(element) => {
                  tiles.current[index] = element;
                }}
                type="button"
                role="radio"
                aria-checked={chosen}
                tabIndex={chosen || (chosenIndex === -1 && index === 0) ? 0 : -1}
                onClick={() => setSelectedGift(item.id)}
                onKeyDown={(event) => onTileKey(event, index)}
                className={cx(
                  "relative flex min-w-0 flex-col items-center gap-0.5 rounded-input border-2 px-1 py-2 text-center state-layer",
                  chosen ? "border-on-surface bg-surface-container-high" : "border-transparent bg-surface-container"
                )}
              >
                <img src={item.image} alt="" width={40} height={40} className="size-10 object-contain" />
                <span className="text-title-sm text-on-surface">{item.name}</span>
                <span className="text-label-md text-on-surface-variant tabular-nums">{points(item.cost)}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="quantity" className="text-title-sm text-on-surface">
            الكمية
          </label>
          <div className="flex items-center gap-1">
            <IconButton
              icon={Minus}
              variant="tonal"
              size="compact"
              label="إنقاص العدد"
              disabled={quantity <= MIN_QUANTITY}
              onClick={() => setCount(quantity - 1)}
            />
            <input
              id="quantity"
              type="number"
              inputMode="numeric"
              min={MIN_QUANTITY}
              max={MAX_QUANTITY}
              value={quantity}
              onChange={(event) => {
                const value = parseInt(event.target.value, 10);
                if (!Number.isNaN(value)) setCount(value);
              }}
              className="h-10 w-16 rounded-input bg-surface-container-high text-center text-title-sm text-on-surface tabular-nums"
            />
            <IconButton
              icon={Plus}
              variant="tonal"
              size="compact"
              label="زيادة العدد"
              disabled={quantity >= MAX_QUANTITY}
              onClick={() => setCount(quantity + 1)}
            />
          </div>
        </div>

        {messageMaxLength && (
          <div>
            <label htmlFor="gift-message" className="mb-1 block text-title-sm text-on-surface">
              رسالة إلى الكاتب <span className="text-body-sm text-on-surface-variant">(اختيارية)</span>
            </label>
            <div className={fieldBox({ error: messageTooLong || Boolean(messageError) })}>
              <textarea
                id="gift-message"
                dir="auto"
                rows={3}
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setMessageError(null);
                }}
                placeholder="اكتب كلمة قصيرة للكاتب"
                aria-invalid={messageTooLong || Boolean(messageError)}
                aria-describedby="gift-message-note gift-message-count"
                className="block w-full resize-none bg-transparent px-4 py-3 text-body-lg text-on-surface outline-hidden placeholder:text-on-surface-variant"
              />
            </div>
            <div className="mt-1 flex items-start justify-between gap-3 px-4 text-body-sm">
              <p id="gift-message-note" className="text-on-surface-variant">
                تظهر رسالتك للجميع تحت هدايا الرواية.
              </p>
              <span
                id="gift-message-count"
                dir="ltr"
                aria-label={`${messageLength} من ${messageMaxLength} حرف`}
                className={cx("shrink-0 tabular-nums", messageTooLong ? "text-error" : "text-on-surface-variant")}
              >
                {messageLength}/{messageMaxLength}
              </span>
            </div>
            {(messageTooLong || messageError) && (
              <p role="alert" className="mt-1 flex items-start gap-1 px-4 text-body-sm text-error">
                <Icon icon={CircleAlert} size={16} className="mt-0.5" />
                {messageTooLong ? `الرسالة أطول من ${messageMaxLength} حرف، اختصرها لتتمكن من الإرسال.` : messageError}
              </p>
            )}
          </div>
        )}

        <p className="flex items-center justify-between gap-3 rounded-input bg-surface-container px-4 py-3 text-body-md text-on-surface">
          <span>التكلفة الإجمالية</span>
          <span className="text-title-sm tabular-nums">{points(totalCost)}</span>
        </p>

        {tooExpensive && (
          <p className="flex items-center gap-2 rounded-input bg-error-container px-4 py-3 text-body-md text-on-error-container">
            <Icon icon={CircleAlert} size={20} />
            رصيدك غير كافٍ لإرسال هذه الهدية
          </p>
        )}
        {failure && (
          <p role="status" className="rounded-input bg-error-container px-4 py-3 text-body-md text-on-error-container">
            {failure}
          </p>
        )}
      </div>
    </Sheet>
  );
};

export default SendGiftModal;
