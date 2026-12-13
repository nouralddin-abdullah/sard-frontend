/**
 * Joins class names and drops the falsy ones: cx("a", isOn && "b", undefined) is "a b" (docs/design/web-design-system.md
 * §11). It does not resolve conflicts (no tailwind-merge): a component never passes two utilities for one property.
 */
export const cx = (...classes) => classes.filter(Boolean).join(" ");

export default cx;
