import { useRef } from "react";
import { cx } from "../utils/cx";
import Icon from "./Icon";
import { rovingIndex } from "./keys";

/**
 * A segmented control (docs/design/web-design-system.md §11.6): the theme picker, the leaderboard period, the reader
 * theme. A radio group in a surface-container-high pill: one tab stop, the arrows (in RTL the left arrow goes to the
 * next option), Home and End move and choose. The chosen segment is inverted, with a transparent border for Windows
 * High Contrast. Each segment's touch target is 48 tall.
 *
 *   <SegmentedControl label="المظهر" value={mode} onChange={setMode}
 *     options={[{ value: "light", label: "فاتح", icon: Sun }, …]} />
 */
const SegmentedControl = ({ label, options, value, onChange, className }) => {
  const segments = useRef([]);
  const selectedIndex = options.findIndex((option) => option.value === value);

  const onKeyDown = (event, index) => {
    const next = rovingIndex(event, index, options.length);
    if (next === null) return;
    event.preventDefault();
    onChange(options[next].value);
    segments.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx("inline-flex rounded-full bg-surface-container-high p-1", className)}
    >
      {options.map((option, index) => {
        const selected = index === selectedIndex;
        return (
          <button
            key={option.value}
            ref={(element) => {
              segments.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (selectedIndex === -1 && index === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cx(
              "relative inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-transparent px-3 text-label-md state-layer hit-target",
              selected ? "bg-primary text-on-primary" : "text-on-surface"
            )}
          >
            {option.icon && <Icon icon={option.icon} size={16} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
};

export default SegmentedControl;
