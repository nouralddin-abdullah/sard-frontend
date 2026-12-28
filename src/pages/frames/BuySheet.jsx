import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import FormAlert from "../../components/auth/FormAlert";
import SignInAgainLink from "../../components/auth/SignInAgainLink";
import { framePath, missingPoints } from "../../components/frames/frame-model";
import { useBuyFrame, useWearFrame } from "../../hooks/frames/useFrames";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import Sheet from "../../ui/Sheet";
import { formatNumber } from "../../ui/format";
import useMediaQuery from "../../ui/useMediaQuery";
import { cx } from "../../utils/cx";
import { MissingPoints } from "./FrameStage";
import { failureWords, purchaseWords } from "./failure-words";

// Where the picture would push what she must read under the button: a small phone, or a page made twice as large.
const SHORT = "(max-height: 42rem)";

// A press this soon after the question opened was meant for what stood there before it.
const TOO_SOON_MS = 600;

/**
 * Buying a frame (docs/design/web-design-system.md §11.18): its price, what is left after it and what can't be undone; then
 * «صار لك», and putting it on now or later. Which of the two it shows is the shop's to say (`frame.owned`), so a purchase
 * whose answer was lost ends as any other. `isGone`: the frame isn't in the shop any more; `isMember` false: the session
 * ended while she was asked.
 *
 * Nothing is paid by a press that wasn't meant for it: focus starts on the question, not on the button, which takes no press
 * in its first moments, no second one of a double press, and none of a key held down. The sheet may close while the
 * purchase is on its way (Android's back gesture; a second Escape, which the browser lets through): it goes on, and what
 * came of it is said by a toast, or here when she has opened it again.
 */
const BuySheet = ({ frame, balance, me, token, isMember, isGone, open, onClose, onWorn, onAccountChanged }) => {
  const { t } = useTranslation();
  const isShort = useMediaQuery(SHORT);
  const heading = useRef(null);
  const openedAt = useRef(0);
  const isShown = useRef(false);
  useEffect(() => {
    isShown.current = open;
    if (open) openedAt.current = performance.now();
    return () => {
      isShown.current = false;
    };
  }, [open]);

  // Set before the request is sent: a second press can come before the button shows that it is busy.
  const sending = useRef(false);
  const failed = (words) => (error) => {
    if (error.code === "AccountChanged") onAccountChanged();
    else if (!isShown.current) toast.error(words(t, error));
  };
  const buy = useBuyFrame(token, {
    onSuccess: () => {
      if (!isShown.current) toast.success(t("frames.done.closed", { name: frame.name }));
    },
    onError: failed(purchaseWords),
    onSettled: () => {
      sending.current = false;
    },
  });
  const wear = useWearFrame(token, { onError: failed(failureWords) });
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    // Opened again, it says nothing of the last time, but goes on with what is still on its way.
    if (open) {
      if (!buy.isPending) buy.reset();
      if (!wear.isPending) wear.reset();
    }
  }

  const isDone = frame.owned;
  const isSignedOut = !isMember || buy.error?.status === 401;
  const missing = isMember ? missingPoints(frame.price ?? 0, balance) : 0;
  const points = (count) => t("frames.points", { count, formatted: formatNumber(count) });

  // The button she pressed is gone with the question: focus goes to what came of it.
  useEffect(() => {
    if (open && isDone) heading.current?.focus();
  }, [open, isDone]);

  const pay = (event) => {
    if (sending.current || event.detail > 1 || event.timeStamp - openedAt.current < TOO_SOON_MS) return;
    sending.current = true;
    buy.mutate({ key: frame.key, price: frame.price });
  };
  const ignoreHeld = (event) => event.repeat && event.preventDefault();
  const putOn = (event) => {
    // The second press of two on the button that was here before.
    if (event.detail > 1) return;
    wear.mutate(frame.key, {
      onSuccess: () => {
        onWorn(frame);
        onClose();
      },
    });
  };

  const has = Math.floor(Number(balance) || 0);
  const rows = [
    [t("frames.buying.price"), points(frame.price ?? 0)],
    isMember && (missing > 0 ? [t("frames.buying.now"), points(has)] : [t("frames.buying.after"), points(has - (frame.price ?? 0))]),
  ].filter(Boolean);
  const signIn = <SignInAgainLink path={framePath(frame.key)} />;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="sm"
      dismissible={!buy.isPending && !wear.isPending}
      title={isDone ? <span className="sr-only">{frame.name}</span> : t("frames.buying.title", { name: frame.name })}
      // The picture of what came of it starts beside the ×.
      bodyClassName={isDone ? "-mt-8" : undefined}
      footer={
        isDone ? (
          <>
            <Button key="later" variant="text" disabled={wear.isPending} onClick={onClose} className="order-last md:order-none">
              {t("frames.done.later")}
            </Button>
            <Button key="put-on" loading={wear.isPending} keepFocus onKeyDown={ignoreHeld} onClick={putOn}>
              {t("frames.done.putOn")}
            </Button>
          </>
        ) : (
          <>
            <Button key="not-now" variant="text" disabled={buy.isPending} onClick={onClose} className="order-last md:order-none">
              {t("frames.buying.notNow")}
            </Button>
            <Button
              key="buy"
              loading={buy.isPending}
              keepFocus
              disabled={isGone || isSignedOut || missing > 0}
              onKeyDown={ignoreHeld}
              onClick={pay}
            >
              {t("frames.action.buy", { count: frame.price ?? 0, formatted: formatNumber(frame.price ?? 0) })}
            </Button>
          </>
        )
      }
    >
      {isDone ? (
        <div className="flex flex-col items-center pb-2 text-center">
          <span className="flex p-5">
            <Avatar src={me.photo} name={me.name} size={isShort ? 132 : 192} decorative frame={frame} moving={open} />
          </span>
          <p ref={heading} role="status" tabIndex={-1} className="mt-1 text-headline-sm text-on-surface outline-hidden">
            {t("frames.done.title")}
          </p>
          <p className="mt-1 text-body-md text-on-surface-variant">{t("frames.done.message")}</p>
          {wear.isError && (
            <FormAlert className="mt-4 text-start" action={wear.error.status === 401 && signIn}>
              {failureWords(t, wear.error)}
            </FormAlert>
          )}
        </div>
      ) : (
        <div className={cx("flex flex-col pb-2", isShort ? "gap-2" : "gap-4")}>
          {/* What went wrong comes first where the rest may be out of sight. */}
          {isSignedOut ? (
            <FormAlert action={signIn}>{t("frames.signedOut")}</FormAlert>
          ) : (
            buy.isError && <FormAlert>{purchaseWords(t, buy.error)}</FormAlert>
          )}
          <div className={cx("flex", isShort ? "items-center gap-4" : "flex-col gap-4")}>
            <span className={cx("flex justify-center", isShort ? "p-1.5" : "p-3.5")}>
              <Avatar src={me.photo} name={me.name} size={isShort ? 64 : 132} decorative frame={frame} moving={open} />
            </span>
            <dl className="flex min-w-0 flex-1 flex-col divide-y divide-outline-variant">
              {rows.map(([name, value]) => (
                <div key={name} className={cx("flex items-baseline justify-between gap-4", isShort ? "py-1.5" : "py-2.5")}>
                  <dt className="text-body-md text-on-surface-variant">{name}</dt>
                  <dd className="text-title-sm text-on-surface tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="text-body-sm text-on-surface-variant">{t("frames.buying.final")}</p>
          {missing > 0 && !buy.isPending && <MissingPoints missing={missing} me={me} />}
        </div>
      )}
    </Sheet>
  );
};

export default BuySheet;
