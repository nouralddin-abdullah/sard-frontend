import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import FormAlert from "../../components/auth/FormAlert";
import { missingPoints } from "../../components/frames/frame-model";
import { useBuyFrame, useWearFrame } from "../../hooks/frames/useFrames";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import Sheet from "../../ui/Sheet";
import { formatNumber } from "../../ui/format";
import { MissingPoints } from "./FrameStage";

/** What a refusal of the purchase says: the server's words but for what it can't say itself. */
const failureWords = (t, error) => {
  if (error.code === "FramePriceChanged") return t("frames.buying.priceChanged");
  if (error.status === 401) return t("frames.buying.signedOut");
  if (error.code !== "Offline" && !(error.status < 500)) return t("frames.buying.unsure");
  return error.message;
};

/**
 * Buying a frame (docs/design/web-design-system.md §11.18): its price, what is left after it and what can't be undone; then
 * «صار لك», and putting it on now or later. Which of the two it shows is the shop's to say (`frame.owned`), so a purchase
 * whose answer was lost ends as any other. `isGone`: the frame isn't in the shop any more.
 */
const BuySheet = ({ frame, balance, me, isGone, open, onClose, onWorn }) => {
  const { t } = useTranslation();
  const buy = useBuyFrame();
  const wear = useWearFrame();
  const heading = useRef(null);
  // Set before the request is sent: a second press can come before the button shows that it is busy.
  const sending = useRef(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      buy.reset();
      wear.reset();
    }
  }

  const isDone = frame.owned;
  const missing = missingPoints(frame.price ?? 0, balance);
  const points = (count) => t("frames.points", { count, formatted: formatNumber(count) });

  // The button she pressed is gone with the question: focus goes to what came of it.
  useEffect(() => {
    if (open && isDone) heading.current?.focus();
  }, [open, isDone]);

  const pay = () => {
    if (sending.current) return;
    sending.current = true;
    buy.mutate(
      { key: frame.key, price: frame.price },
      {
        onSettled: () => {
          sending.current = false;
        },
      }
    );
  };
  const putOn = () =>
    wear.mutate(frame.key, {
      onSuccess: () => {
        onWorn(frame);
        onClose();
      },
    });

  const has = Math.floor(Number(balance) || 0);
  const rows = [
    [t("frames.buying.price"), points(frame.price ?? 0)],
    missing > 0 ? [t("frames.buying.now"), points(has)] : [t("frames.buying.after"), points(has - (frame.price ?? 0))],
  ];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="sm"
      dismissible={!buy.isPending && !wear.isPending}
      title={isDone ? <span className="sr-only">{frame.name}</span> : t("frames.buying.title", { name: frame.name })}
      // The picture of what came of it starts beside the ×.
      bodyClassName={isDone ? "-mt-8" : undefined}
      initialFocus="[data-buy]"
      footer={
        isDone ? (
          <>
            <Button key="later" variant="text" disabled={wear.isPending} onClick={onClose} className="order-last md:order-none">
              {t("frames.done.later")}
            </Button>
            <Button key="put-on" loading={wear.isPending} keepFocus onClick={putOn}>
              {t("frames.done.putOn")}
            </Button>
          </>
        ) : (
          <>
            <Button key="not-now" variant="text" disabled={buy.isPending} onClick={onClose} className="order-last md:order-none">
              {t("frames.buying.notNow")}
            </Button>
            <Button key="buy" data-buy="" loading={buy.isPending} keepFocus disabled={isGone || missing > 0} onClick={pay}>
              {t("frames.action.buy", { count: frame.price ?? 0, formatted: formatNumber(frame.price ?? 0) })}
            </Button>
          </>
        )
      }
    >
      {isDone ? (
        <div className="flex flex-col items-center pb-2 text-center">
          <span className="flex p-5">
            <Avatar src={me.photo} name={me.name} size={192} decorative frame={frame} moving={open} />
          </span>
          <p ref={heading} role="status" tabIndex={-1} className="mt-1 text-headline-sm text-on-surface outline-hidden">
            {t("frames.done.title")}
          </p>
          <p className="mt-1 text-body-md text-on-surface-variant">{t("frames.done.message")}</p>
          {wear.isError && <FormAlert className="mt-4 text-start">{wear.error.message}</FormAlert>}
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-2">
          <span className="flex justify-center p-3.5">
            <Avatar src={me.photo} name={me.name} size={132} decorative frame={frame} moving={open} />
          </span>
          <dl className="flex flex-col divide-y divide-outline-variant">
            {rows.map(([name, value]) => (
              <div key={name} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-body-md text-on-surface-variant">{name}</dt>
                <dd className="text-title-sm text-on-surface tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-body-sm text-on-surface-variant">{t("frames.buying.final")}</p>
          {missing > 0 && !buy.isPending && <MissingPoints missing={missing} me={me} />}
          {buy.isError && <FormAlert>{failureWords(t, buy.error)}</FormAlert>}
        </div>
      )}
    </Sheet>
  );
};

export default BuySheet;
