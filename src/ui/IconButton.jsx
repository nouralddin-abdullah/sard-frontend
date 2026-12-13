import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import Icon from "./Icon";
import Tooltip from "./Tooltip";

const VARIANTS = {
  standard: "text-on-surface",
  tonal: "bg-surface-container-high text-on-surface",
  circle: "border border-outline text-on-surface",
};
const DISABLED = {
  standard: "text-on-surface/38",
  tonal: "bg-on-surface/12 text-on-surface/38",
  circle: "border border-on-surface/12 text-on-surface/38",
};

// default: 48 on touch, 40 from lg. compact: 40 (a field's eye button), touch target grown to 48. sm: 32 (a search
// field's clear button), touch target grown to 48. The circle is the app's 44 round button next to «ابدأ القراءة».
const SIZES = { default: "size-12 lg:size-10", compact: "size-10 hit-target", sm: "size-8 hit-target" };

/**
 * An icon-only button (docs/design/web-design-system.md §11.5). `label` is required: it is the aria-label and the
 * desktop tooltip. Variants: standard, tonal, circle (44, outline border, 20 icon). With `href` it is a link;
 * `pressed` makes it a toggle (aria-pressed).
 */
const IconButton = ({
  icon,
  label,
  variant = "standard",
  size = "default",
  mirror = false,
  href,
  pressed,
  disabled = false,
  tooltip = true,
  type = "button",
  className,
  ref,
  ...props
}) => {
  const circle = variant === "circle";
  const classNames = cx(
    "relative inline-flex shrink-0 items-center justify-center rounded-full state-layer",
    circle && size === "default" ? "size-11" : SIZES[size],
    disabled ? DISABLED[variant] : VARIANTS[variant],
    className
  );
  const glyph = <Icon icon={icon} size={circle || size !== "default" ? 20 : 24} mirror={mirror} />;

  const element =
    href !== undefined ? (
      <Anchor
        ref={ref}
        href={href}
        aria-label={label}
        aria-disabled={disabled || undefined}
        className={classNames}
        {...props}
        onClick={(event) => {
          if (disabled) event.preventDefault();
          else props.onClick?.(event);
        }}
      >
        {glyph}
      </Anchor>
    ) : (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        className={classNames}
        {...props}
      >
        {glyph}
      </button>
    );

  return tooltip ? <Tooltip label={label}>{element}</Tooltip> : element;
};

export default IconButton;
