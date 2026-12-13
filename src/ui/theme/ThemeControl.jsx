import { useRef } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "./useTheme";

const OPTIONS = [
  { mode: "light", label: "فاتح", Icon: Sun },
  { mode: "dark", label: "داكن", Icon: Moon },
  { mode: "system", label: "تلقائي", Icon: Monitor },
];

// Arrow keys move along the row as it reads: in RTL the left arrow goes to the next option.
const STEP = { ArrowDown: 1, ArrowUp: -1 };

/**
 * The theme picker: a segmented control (docs/design/web-design-system.md §11.6) with فاتح / داكن / تلقائي. It is a
 * radio group: one tab stop, arrows (and Home/End) move and choose. It renders nothing while switching is off (§2.2).
 */
const ThemeControl = ({ className = "" }) => {
  const enabled = useTheme((state) => state.enabled);
  const mode = useTheme((state) => state.mode);
  const setMode = useTheme((state) => state.setMode);
  const buttons = useRef([]);

  if (!enabled) return null;

  const onKeyDown = (event, index) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const step = STEP[event.key] ?? { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[event.key];
    let next = step === undefined ? null : (index + step + OPTIONS.length) % OPTIONS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = OPTIONS.length - 1;
    if (next === null) return;
    event.preventDefault();
    setMode(OPTIONS[next].mode);
    buttons.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-label="المظهر" className={`inline-flex rounded-full bg-surface-container-high p-1 ${className}`}>
      {OPTIONS.map((option, index) => {
        const { mode: value, label, Icon } = option;
        const selected = value === mode;
        return (
          <button
            key={value}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => setMode(value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`relative inline-flex h-8 items-center gap-1 rounded-full border border-transparent px-3 text-label-md state-layer ${
              selected ? "bg-primary text-on-primary" : "text-on-surface"
            }`}
          >
            <Icon size={16} strokeWidth={1.55} aria-hidden="true" className="shrink-0" />
            {label}
          </button>
        );
      })}
    </div>
  );
};

export default ThemeControl;
