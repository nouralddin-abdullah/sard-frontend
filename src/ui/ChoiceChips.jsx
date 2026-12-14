import { useRef } from "react";
import { cx } from "../utils/cx";
import Chip from "./Chip";
import ChipRow from "./ChipRow";
import { rovingIndex } from "./keys";

/**
 * One choice among a few, as a row of chips (the app's ChoiceChip rows: a genre's sorts and statuses, the search's sort;
 * docs/design/web-design-system.md §11.6). A radio group with roving focus, like SegmentedControl, but chips that wrap
 * (`layout="wrap"`) or scroll sideways on mobile (`layout="scroll"`, ChipRow: wrapping from lg), so a long list of
 * choices stays readable. One tab stop; the arrows (in RTL the left arrow goes to the next chip), Home and End move and
 * choose. The chosen chip is inverted. Name the group with `label`, or `labelledBy` (the id of a visible heading).
 *
 *   <ChoiceChips label="الترتيب" value={sort} onChange={setSort}
 *     options={[{ value: "popular", label: "الأكثر شعبية" }, …]} />
 */
const ChoiceChips = ({ label, labelledBy, options, value, onChange, layout = "wrap", className }) => {
  const chips = useRef([]);
  const selectedIndex = options.findIndex((option) => option.value === value);

  const onKeyDown = (event, index) => {
    const next = rovingIndex(event, index, options.length);
    if (next === null) return;
    event.preventDefault();
    onChange(options[next].value);
    chips.current[next]?.focus();
  };

  const items = options.map((option, index) => {
    const selected = index === selectedIndex;
    return (
      <Chip
        key={String(option.value)}
        ref={(element) => {
          chips.current[index] = element;
        }}
        role="radio"
        aria-checked={selected}
        aria-pressed={undefined}
        tabIndex={selected || (selectedIndex === -1 && index === 0) ? 0 : -1}
        selected={selected}
        icon={option.icon}
        onClick={() => onChange(option.value)}
        onKeyDown={(event) => onKeyDown(event, index)}
      >
        {option.label}
      </Chip>
    );
  });

  return (
    <div role="radiogroup" aria-label={label} aria-labelledby={labelledBy} className={cx("min-w-0", className)}>
      {layout === "scroll" ? (
        <ChipRow>{items}</ChipRow>
      ) : (
        // 16 between wrapped rows: the chips' 48 touch targets (32 to the eye) then never overlap.
        <div className="flex flex-wrap gap-x-2 gap-y-4">{items}</div>
      )}
    </div>
  );
};

export default ChoiceChips;
