import { useId } from "react";
import { cx } from "../utils/cx";
import Radio from "./Radio";

/**
 * A group of radio options (docs/design/web-design-system.md §11.4): a <fieldset> whose <legend> names it, one Radio per
 * option. Controlled: `value` and `onChange(value)`.
 *
 *   <RadioGroup legend="الترتيب" value={sort} onChange={setSort}
 *     options={[{ value: "new", label: "الأحدث" }, { value: "top", label: "الأعلى تقييمًا" }]} />
 */
const RadioGroup = ({ legend, name, options, value, onChange, disabled = false, className }) => {
  const autoName = useId();
  return (
    <fieldset disabled={disabled} className={cx("min-w-0", className)}>
      <legend className="mb-1 text-title-sm text-on-surface">{legend}</legend>
      {options.map((option) => (
        <Radio
          key={option.value}
          name={name ?? autoName}
          value={option.value}
          label={option.label}
          description={option.description}
          checked={option.value === value}
          disabled={disabled || option.disabled}
          onChange={() => onChange?.(option.value)}
        />
      ))}
    </fieldset>
  );
};

export default RadioGroup;
