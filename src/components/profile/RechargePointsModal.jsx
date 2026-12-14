import { useEffect, useId, useRef, useState } from "react";
import { ChevronRight, Copy, FileText, Info, Upload, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useRequestRecharge } from "../../hooks/wallet/useWalletRequests";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import IconButton from "../../ui/IconButton";
import Sheet from "../../ui/Sheet";
import { formatNumber } from "../../ui/format";
import { cx } from "../../utils/cx";
import AmountField from "./wallet/AmountField";
import MethodPicker from "./wallet/MethodPicker";
import { StepIndicator, Summary } from "./wallet/SheetParts";
import { MIN_RECHARGE, formatMoney, parsePoints, proofProblem, rechargeProblem, rechargeQuote } from "./wallet/wallet-format";

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

// Where to send the payment, by method (as the old modal showed them).
const PAY_TO = {
  VodafoneCash: { label: "vodafone", value: "01008396119" },
  InstaPay: { label: "instapay", value: "toasty@instapay" },
  PayPal: { label: "paypal", value: "nouralddinabdullah@gmail.com" },
};

// A file's size, as the picker shows it: «320 KB», «2.4 MB».
const fileSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/**
 * Topping up points on the website (docs/design/page-inventory.md Phase 3C: RechargePointsModal as a sheet with steps).
 * Step 1, the points and the method: how many (at least 500; ready amounts as chips), Vodafone Cash, InstaPay or
 * PayPal, and the order's summary (10 points a pound, plus a 10% fee; PayPal in dollars at 47 pounds), with what bought
 * points are for. Step 2, the payment: where to send the amount (copied with a tap), then the proof (a PNG or JPG
 * picture or a PDF up to 5 MB, refused here before uploading, as the API refuses it; chosen with «اختيار ملف», or
 * dropped on the proof's area with a mouse, as before), «إرسال للتحقق». The same request
 * as before (POST /api/wallet/recharge: PointsRequested, PaymentMethod, PaymentProof); the API's Arabic message says
 * how it went (a refusal also in the sheet, above the buttons), and the history and the balance refresh. Same props.
 */
const RechargePointsModal = ({ isOpen, onClose, onSuccess }) => {
  const { t } = useTranslation();
  const proofId = useId();
  const proofInput = useRef(null);
  const [step, setStep] = useState(1);
  const [text, setText] = useState(String(MIN_RECHARGE));
  const [method, setMethod] = useState("VodafoneCash");
  const [proof, setProof] = useState(null);
  const [proofError, setProofError] = useState(null);
  // A file is being dragged over the proof's area.
  const [dragging, setDragging] = useState(false);
  const [amountTouched, setAmountTouched] = useState(false);
  const [failure, setFailure] = useState(null);
  const recharge = useRequestRecharge();
  // Set before the request is sent: a second press (a double click, Enter twice) can come before the button shows it
  // is busy, and must not send the same proof twice. Cleared by a refusal, and by the next opening.
  const sending = useRef(false);
  useEffect(() => {
    if (isOpen) sending.current = false;
  }, [isOpen]);
  // Rendered from its first opening on, so it can close with its animation and give focus back.
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  // Each opening starts afresh.
  const [lastOpen, setLastOpen] = useState(isOpen);
  if (isOpen !== lastOpen) {
    setLastOpen(isOpen);
    if (isOpen) {
      setStep(1);
      setText(String(MIN_RECHARGE));
      setMethod("VodafoneCash");
      setProof(null);
      setProofError(null);
      setAmountTouched(false);
      setFailure(null);
    }
  }
  if (!opened) return null;

  const points = parsePoints(text);
  const problem = rechargeProblem(points);
  const quote = rechargeQuote(points ?? 0, method);
  const money = (value) => t(`wallet.money.${quote.currency}`, { amount: formatMoney(value) });
  const payTo = PAY_TO[method];

  const next = () => {
    setAmountTouched(true);
    if (!problem) setStep(2);
  };

  // A file chosen or dropped: refused here as the API would refuse it (its type, its size, an empty file).
  const takeProof = (file) => {
    if (!file) return;
    const issue = proofProblem(file);
    setFailure(null);
    if (issue) {
      setProofError(t(`wallet.recharge_sheet.${{ size: "proofSize", empty: "proofEmpty" }[issue] ?? "proofType"}`));
      return;
    }
    setProofError(null);
    setProof(file);
  };

  const pickProof = (event) => {
    const file = event.target.files?.[0];
    // Cleared, so that the same file can be chosen again after a refusal or a removal.
    event.target.value = "";
    takeProof(file);
  };

  // Dropping a file (a screenshot dragged from the desktop): only files are taken, never a dragged link or text.
  const carriesFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes("Files");
  const drop = {
    onDragOver: (event) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setDragging(true);
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
    },
    onDrop: (event) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      takeProof(event.dataTransfer.files?.[0]);
    },
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(payTo.value);
      toast.success(t("wallet.recharge_sheet.copied"));
    } catch {
      toast.error(t("wallet.recharge_sheet.copyFailed"));
    }
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (sending.current) return;
    if (!proof) {
      setProofError(t("wallet.recharge_sheet.proofRequired"));
      return;
    }
    sending.current = true;
    setFailure(null);
    try {
      const { message } = await recharge.mutateAsync({ points, method, proof });
      toast.success(message ?? t("wallet.recharge_sheet.sent"));
      onSuccess?.();
      onClose();
    } catch (error) {
      sending.current = false;
      setFailure(error.message);
      toast.error(error.message);
    }
  };

  const formId = `${proofId}-form`;
  const steps = [t("wallet.recharge_sheet.amountStep"), t("wallet.recharge_sheet.payStep")];

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={onClose}
      title={t("wallet.recharge_sheet.title")}
      closeOnBackdrop={step === 1 && !recharge.isPending}
      dismissible={!recharge.isPending}
      initialFocus={step === 1 ? "input" : undefined}
      footer={
        step === 1 ? (
          <Button key="next" onClick={next} trailingIcon={ChevronRight} mirror>
            {t("wallet.next")}
          </Button>
        ) : (
          <>
            <Button key="back" variant="text" onClick={() => setStep(1)} disabled={recharge.isPending}>
              {t("wallet.back")}
            </Button>
            <Button key="submit" type="submit" form={formId} icon={Upload} loading={recharge.isPending}>
              {t("wallet.recharge_sheet.submit")}
            </Button>
          </>
        )
      }
    >
      <StepIndicator step={step} steps={steps} />
      {step === 1 ? (
        <div className="flex flex-col gap-5 pb-2">
          <AmountField
            label={t("wallet.recharge_sheet.amount")}
            helper={t("wallet.recharge_sheet.amountHint", { min: formatNumber(MIN_RECHARGE) })}
            error={amountTouched && problem ? t("wallet.recharge_sheet.min", { min: formatNumber(MIN_RECHARGE) }) : null}
            text={text}
            onChange={(value) => {
              setText(value);
              setAmountTouched(false);
            }}
            amounts={QUICK_AMOUNTS}
          />
          <MethodPicker legend={t("wallet.recharge_sheet.method")} value={method} onChange={setMethod} />
          <Summary
            title={t("wallet.recharge_sheet.summary")}
            rows={[
              { label: t("wallet.recharge_sheet.points"), value: formatNumber(points ?? 0) },
              { label: t("wallet.recharge_sheet.base"), value: money(quote.base) },
              { label: t("wallet.recharge_sheet.fee"), value: money(quote.fee) },
              { label: t("wallet.recharge_sheet.total"), value: money(quote.total), total: true },
            ]}
          />
          <p className="flex items-start gap-2 text-body-sm text-on-surface-variant">
            <Icon icon={Info} size={16} className="mt-0.5" />
            {t("wallet.recharge_sheet.boughtNote")}
          </p>
        </div>
      ) : (
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pb-2">
          <div className="rounded-card bg-surface-container p-4">
            <p className="text-body-md text-on-surface">
              {t("wallet.recharge_sheet.payTo", { amount: money(quote.total) })}
            </p>
            <p className="mt-1 text-label-md text-on-surface-variant">{t(`wallet.recharge_sheet.${payTo.label}`)}</p>
            <div className="mt-2 flex items-center gap-2 rounded-input bg-surface-container-high ps-4 pe-1">
              <span className="min-w-0 flex-1 truncate py-3 text-body-lg text-on-surface tabular-nums select-all">
                <bdi dir="ltr">{payTo.value}</bdi>
              </span>
              <IconButton icon={Copy} size="compact" label={t("wallet.recharge_sheet.copy")} onClick={copy} />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span id={proofId} className="text-title-sm text-on-surface">
              {t("wallet.recharge_sheet.proof")}
            </span>
            <p className="text-body-sm text-on-surface-variant">{t("wallet.recharge_sheet.proofHint")}</p>
            {/* The drop area: dashed around the choose button (with a mouse it also says a file can be dropped on it);
                once a proof is chosen, dropping another on its row replaces it. */}
            <div
              {...drop}
              data-proof-drop=""
              className={cx(
                "flex flex-col gap-2 rounded-card transition-colors",
                !proof && "items-center border-2 border-dashed px-4 py-5 text-center",
                !proof && (dragging ? "border-accent bg-accent-container" : "border-outline-variant"),
                proof && dragging && "bg-accent-container outline-2 outline-offset-4 outline-dashed outline-accent"
              )}
            >
              {proof ? (
                <div className="flex items-center gap-3 rounded-input bg-surface-container-high py-2 ps-4 pe-1">
                  <Icon icon={FileText} size={24} className="text-on-surface-variant" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span dir="auto" className="truncate text-body-md text-on-surface">
                      {proof.name}
                    </span>
                    <span dir="ltr" className="text-start text-body-sm text-on-surface-variant">
                      {fileSize(proof.size)}
                    </span>
                  </span>
                  <IconButton icon={X} size="compact" label={t("wallet.recharge_sheet.removeProof")} onClick={() => setProof(null)} />
                </div>
              ) : (
                <>
                  <Icon icon={Upload} size={28} className="text-on-surface-variant" />
                  <p className="hidden text-body-md text-on-surface pointer-fine:block">{t("wallet.recharge_sheet.dropHint")}</p>
                </>
              )}
              <div>
                <Button
                  variant="tonal"
                  size="compact"
                  icon={Upload}
                  aria-describedby={proofId}
                  onClick={() => proofInput.current?.click()}
                >
                  {proof ? t("wallet.recharge_sheet.changeProof") : t("wallet.recharge_sheet.chooseProof")}
                </Button>
              </div>
            </div>
            <input
              ref={proofInput}
              type="file"
              accept="image/png,image/jpeg,image/jpg,application/pdf"
              aria-label={t("wallet.recharge_sheet.proof")}
              onChange={pickProof}
              tabIndex={-1}
              className="sr-only"
            />
            {proofError && (
              <p role="alert" className="text-body-sm text-error">
                {proofError}
              </p>
            )}
          </div>

          <p className="flex items-start gap-2 text-body-sm text-on-surface-variant">
            <Icon icon={Info} size={16} className="mt-0.5" />
            {t("wallet.recharge_sheet.review")}
          </p>

          {failure && (
            <p role="alert" className="rounded-input bg-error-container p-3 text-body-md text-on-error-container">
              {failure}
            </p>
          )}
        </form>
      )}
    </Sheet>
  );
};

export default RechargePointsModal;
