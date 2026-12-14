import { useEffect, useId, useRef, useState } from "react";
import { ChevronRight, Hourglass, Info, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useRequestWithdrawal } from "../../hooks/wallet/useWalletRequests";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import Sheet from "../../ui/Sheet";
import TextField from "../../ui/TextField";
import { formatDate, formatNumber } from "../../ui/format";
import AmountField from "./wallet/AmountField";
import MethodPicker from "./wallet/MethodPicker";
import { StepIndicator, Summary } from "./wallet/SheetParts";
import {
  MIN_WITHDRAWAL,
  balancePoints,
  formatMoney,
  parsePoints,
  wholePoints,
  withdrawalProblem,
  withdrawalQuote,
} from "./wallet/wallet-format";

const QUICK_AMOUNTS = [1000, 2000, 3000, 5000];

// The receiving details each method asks for: the field's label and its examples (InstaPay takes an address or a phone
// number, as the old placeholder said).
const DETAILS = {
  VodafoneCash: { label: "vodafone", examples: ["01XXXXXXXXX"], type: "tel" },
  InstaPay: { label: "instapay", examples: ["example@instapay", "01XXXXXXXXX"], type: "text" },
  PayPal: { label: "paypal", examples: ["example@paypal.com"], type: "email" },
};

/**
 * Withdrawing earnings (docs/design/page-inventory.md Phase 3C: WithdrawPointsModal as a sheet with steps; README
 * «Wallet: what can be withdrawn»). Step 1: what can be withdrawn now (released earnings, never bought points), the
 * balance, earnings still on hold and when the next is released, and the rule; how many points (at least 1000, at
 * most what can be withdrawn; ready amounts that are out of reach are left out), the method, and the summary (10 points
 * a pound, less 10%; PayPal in dollars). Step 2: where to send it (the method's number or address), «تأكيد طلب السحب».
 * The same request as before (POST /api/wallet/withdraw); the API's Arabic message says how it went (its refusal,
 * InsufficientWithdrawableBalance included, also in the sheet). Same props as before.
 */
const WithdrawPointsModal = ({ isOpen, onClose, onSuccess, currentBalance = 0, withdrawable, pendingEarnings = 0, nextReleaseAt = null }) => {
  const { t } = useTranslation();
  const formId = useId();
  const [step, setStep] = useState(1);
  const [text, setText] = useState(String(MIN_WITHDRAWAL));
  const [method, setMethod] = useState("VodafoneCash");
  const [details, setDetails] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [detailsError, setDetailsError] = useState(null);
  const [failure, setFailure] = useState(null);
  const withdraw = useRequestWithdrawal();
  // Set before the request is sent: a second press (a double click, Enter twice) can come before the button shows it
  // is busy, and must not send a second withdrawal. Cleared by a refusal, and by the next opening.
  const sending = useRef(false);
  useEffect(() => {
    if (isOpen) sending.current = false;
  }, [isOpen]);
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  const [lastOpen, setLastOpen] = useState(isOpen);
  if (isOpen !== lastOpen) {
    setLastOpen(isOpen);
    if (isOpen) {
      setStep(1);
      setText(String(MIN_WITHDRAWAL));
      setMethod("VodafoneCash");
      setDetails("");
      setAmountTouched(false);
      setDetailsError(null);
      setFailure(null);
    }
  }
  if (!opened) return null;

  // Only released earnings can be withdrawn (the API's wallet says how much). An API without the field: the balance,
  // as before; the API refuses what isn't withdrawable anyway.
  const knowsWithdrawable = typeof withdrawable === "number";
  const available = wholePoints(knowsWithdrawable ? withdrawable : currentBalance);
  const points = parsePoints(text);
  const problem = withdrawalProblem(points, available);
  const quote = withdrawalQuote(points ?? 0, method);
  const money = (value) => t(`wallet.money.${quote.currency}`, { amount: formatMoney(value) });
  const field = DETAILS[method];
  const release = formatDate(nextReleaseAt);
  const unit = (count) => t("wallet.pointsUnit", { count: Math.abs(wholePoints(count)) });

  const problemText = {
    min: t("wallet.withdraw_sheet.min", { min: formatNumber(MIN_WITHDRAWAL) }),
    none: t("wallet.withdraw_sheet.none"),
    over: t("wallet.withdraw_sheet.over", { max: formatNumber(available) }),
  }[problem];

  const next = () => {
    setAmountTouched(true);
    if (!problem) setStep(2);
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (sending.current) return;
    if (!details.trim()) {
      setDetailsError(t("wallet.withdraw_sheet.detailsRequired"));
      return;
    }
    sending.current = true;
    setFailure(null);
    try {
      const { message } = await withdraw.mutateAsync({ points, method, details: details.trim() });
      toast.success(message ?? t("wallet.withdraw_sheet.sent"));
      onSuccess?.();
      onClose();
    } catch (error) {
      sending.current = false;
      setFailure(error.message);
      toast.error(error.message);
    }
  };

  const steps = [t("wallet.withdraw_sheet.amountStep"), t("wallet.withdraw_sheet.detailsStep")];

  return (
    <Sheet
      open={Boolean(isOpen)}
      onClose={onClose}
      title={t("wallet.withdraw_sheet.title")}
      closeOnBackdrop={step === 1 && !withdraw.isPending}
      dismissible={!withdraw.isPending}
      initialFocus={step === 1 ? "input" : undefined}
      footer={
        step === 1 ? (
          <Button key="next" onClick={next} trailingIcon={ChevronRight} mirror>
            {t("wallet.next")}
          </Button>
        ) : (
          <>
            <Button key="back" variant="text" onClick={() => setStep(1)} disabled={withdraw.isPending}>
              {t("wallet.back")}
            </Button>
            <Button key="submit" type="submit" form={formId} icon={Send} mirror loading={withdraw.isPending}>
              {t("wallet.withdraw_sheet.submit")}
            </Button>
          </>
        )
      }
    >
      <StepIndicator step={step} steps={steps} />
      {step === 1 ? (
        <div className="flex flex-col gap-5 pb-2">
          <div className="rounded-card bg-surface-container p-4">
            <dl className="flex flex-wrap gap-x-8 gap-y-3">
              <div className="flex flex-col">
                <dt className="text-label-md text-on-surface-variant">
                  {knowsWithdrawable ? t("wallet.withdrawable") : t("wallet.withdraw_sheet.balance")}
                </dt>
                <dd className="flex items-baseline gap-1">
                  <bdi dir="ltr" className="text-headline-sm text-on-surface tabular-nums">
                    {balancePoints(available)}
                  </bdi>
                  <span className="text-title-sm text-on-surface-variant">{unit(available)}</span>
                </dd>
              </div>
              {knowsWithdrawable && (
                <div className="flex flex-col">
                  <dt className="text-label-md text-on-surface-variant">{t("wallet.withdraw_sheet.balance")}</dt>
                  <dd className="flex items-baseline gap-1">
                    <bdi dir="ltr" className="text-title-lg text-on-surface tabular-nums">
                      {balancePoints(currentBalance)}
                    </bdi>
                    <span className="text-title-sm text-on-surface-variant">{unit(currentBalance)}</span>
                  </dd>
                </div>
              )}
            </dl>
            {wholePoints(pendingEarnings) > 0 && (
              <p className="mt-3 flex items-start gap-2 text-body-sm text-on-surface">
                <Icon icon={Hourglass} size={16} className="mt-0.5 text-on-surface-variant" />
                <span>
                  {t("wallet.pendingEarnings")}: <bdi>{formatNumber(wholePoints(pendingEarnings))}</bdi> {unit(pendingEarnings)}
                  {release && <>. {t("wallet.nextRelease", { date: release })}</>}
                </span>
              </p>
            )}
            {knowsWithdrawable && <p className="mt-3 text-body-sm text-on-surface-variant">{t("wallet.withdraw_sheet.rule")}</p>}
          </div>

          <AmountField
            label={t("wallet.withdraw_sheet.amount")}
            helper={t("wallet.withdraw_sheet.amountHint", { min: formatNumber(MIN_WITHDRAWAL) })}
            error={(amountTouched || (points !== null && points > available && available > 0)) && problem ? problemText : null}
            text={text}
            onChange={(value) => {
              setText(value);
              setAmountTouched(false);
            }}
            amounts={QUICK_AMOUNTS}
            isDisabled={(amount) => amount > available}
          />
          <MethodPicker legend={t("wallet.withdraw_sheet.method")} value={method} onChange={setMethod} />
          <Summary
            title={t("wallet.withdraw_sheet.summary")}
            rows={[
              { label: t("wallet.withdraw_sheet.points"), value: formatNumber(points ?? 0) },
              { label: t("wallet.withdraw_sheet.base"), value: money(quote.base) },
              // The minus sign stays in front of the number (a left-to-right isolate around both).
              {
                label: t("wallet.withdraw_sheet.deduction"),
                value: t(`wallet.money.${quote.currency}`, { amount: `\u2066\u2212${formatMoney(quote.deduction)}\u2069` }),
              },
              { label: t("wallet.withdraw_sheet.net"), value: money(quote.net), total: true },
            ]}
          />
        </div>
      ) : (
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pb-2">
          <Summary
            rows={[
              { label: t("wallet.withdraw_sheet.points"), value: formatNumber(points ?? 0) },
              { label: t("wallet.withdraw_sheet.net"), value: money(quote.net), total: true },
            ]}
          />
          <TextField
            key={method}
            label={t(`wallet.withdraw_sheet.${field.label}`)}
            type={field.type}
            dir="ltr"
            autoComplete="off"
            value={details}
            error={detailsError}
            helper={t("wallet.withdraw_sheet.detailsHint", {
              example: field.examples.map((example) => `\u2066${example}\u2069`).join(` ${t("wallet.withdraw_sheet.or")} `),
            })}
            onChange={(event) => {
              setDetails(event.target.value);
              setDetailsError(null);
              setFailure(null);
            }}
          />
          <p className="flex items-start gap-2 text-body-sm text-on-surface-variant">
            <Icon icon={Info} size={16} className="mt-0.5" />
            {t("wallet.withdraw_sheet.review")}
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

export default WithdrawPointsModal;
