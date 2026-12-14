import { formatNumber } from "../../ui/format";

/**
 * Numbered steps ([{ title, text }]) as an ordered list of cards: the number in a 40 circle one tone up (decorative:
 * the list itself is ordered), the h3 and its line. One column on phones, two from sm, four from lg.
 */
const StepList = ({ steps }) => (
  <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
    {steps.map((step, index) => (
      <li key={step.title} className="flex gap-3 rounded-card bg-surface-container p-4 sm:flex-col lg:p-5">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-title-md text-on-surface tabular-nums"
        >
          {formatNumber(index + 1)}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-title-sm text-on-surface">{step.title}</h3>
          <p className="text-body-md text-on-surface-variant">{step.text}</p>
        </div>
      </li>
    ))}
  </ol>
);

export default StepList;
