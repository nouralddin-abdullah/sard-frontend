import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../../../utils/cx";

/**
 * Where she is in a sheet with steps: «الخطوة 1 من 2: …» and one 3px bar per step (the accent for the steps reached,
 * as a progress bar is the accent's to show). When the step changes, focus moves to this line, so a screen reader says
 * where she is and Tab goes on from the top of the new step (the button she pressed is gone).
 */
export const StepIndicator = ({ step, steps }) => {
  const { t } = useTranslation();
  const line = useRef(null);
  const first = useRef(step);
  useEffect(() => {
    if (step === first.current) return;
    first.current = null;
    line.current?.focus();
  }, [step]);
  return (
    <div className="flex flex-col gap-2 pb-4">
      <p ref={line} tabIndex={-1} className="text-label-md text-on-surface-variant outline-hidden">
        {t("wallet.step", { step, total: steps.length })}: {steps[step - 1]}
      </p>
      <div aria-hidden="true" className="flex gap-1">
        {steps.map((name, index) => (
          <span key={name} className={cx("h-0.75 flex-1 rounded-full", index < step ? "bg-accent" : "bg-outline-variant")} />
        ))}
      </div>
    </div>
  );
};

/**
 * A summary of amounts (a <dl>): each row a label at the start and its value at the end, left to right (amounts with a
 * sign or a currency read that way); `total` rows stand out. Rows are { label, value, total }.
 */
export const Summary = ({ title, rows, className }) => (
  <div className={cx("rounded-card bg-surface-container p-4", className)}>
    {title && <h3 className="mb-2 text-title-sm text-on-surface">{title}</h3>}
    <dl className="flex flex-col">
      {rows.map((row) => (
        <div
          key={row.label}
          className={cx(
            "flex items-baseline justify-between gap-4 py-1",
            row.total && "mt-1 border-t border-outline-variant pt-2"
          )}
        >
          <dt className={row.total ? "text-title-sm text-on-surface" : "text-body-md text-on-surface-variant"}>{row.label}</dt>
          <dd className={cx("tabular-nums", row.total ? "text-title-md text-on-surface" : "text-label-lg text-on-surface")}>
            <bdi>{row.value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  </div>
);
