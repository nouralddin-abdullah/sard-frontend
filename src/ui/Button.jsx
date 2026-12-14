import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import Icon from "./Icon";
import Spinner from "./Spinner";

const BASE =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full text-label-lg state-layer";

// docs/design/web-design-system.md §11.5. `kind` picks the disabled look: filled, outlined or text.
const VARIANTS = {
  primary: { classes: "bg-primary text-on-primary", kind: "filled" },
  tonal: { classes: "bg-surface-container-high text-on-surface", kind: "filled" },
  outlined: { classes: "border border-outline text-on-surface", kind: "outlined" },
  text: { classes: "text-on-surface", kind: "text" },
  link: { classes: "text-accent-text hover:underline", kind: "text" },
  destructive: { classes: "text-error", kind: "text" },
  "destructive-filled": { classes: "bg-error text-on-error", kind: "filled" },
};

const DISABLED = {
  filled: "bg-on-surface/12 text-on-surface/38",
  outlined: "border border-on-surface/12 text-on-surface/38",
  text: "text-on-surface/38",
};

// Compact buttons are 40 to the eye; hit-target keeps their touch target 48 (§10).
const height = (size) => (size === "compact" ? "h-10 hit-target" : "h-12");
const padding = (variant, size) => {
  if (variant === "link") return "px-0";
  if (VARIANTS[variant].kind === "text") return "px-3";
  return size === "compact" ? "px-5" : "px-6";
};

/**
 * A button (docs/design/web-design-system.md §11.5). With `href` it is a link that looks like a button.
 *
 * - variant: primary (the one main action), tonal, outlined (inside a card), text, link (the auth forms' one link),
 *   destructive (always confirmed), destructive-filled (only inside ConfirmDialog).
 * - size: default (48) or compact (40). fullWidth for sheets and forms on mobile.
 * - icon before the label, trailingIcon after it; `mirror` flips both in RTL (a trailing chevron).
 * - loading: keeps its width, swaps the leading icon for a spinner (or covers the label with one when there is no
 *   icon), aria-busy and disabled. With `keepFocus`, a loading button stays focusable instead (aria-disabled, its
 *   clicks ignored), so keyboard focus doesn't drop to the page while its action runs (a sheet's submit button).
 * - disabled: the `disabled` attribute on a button; aria-disabled and a prevented click on a link.
 */
const Button = ({
  variant = "primary",
  size = "default",
  icon,
  trailingIcon,
  mirror = false,
  loading = false,
  keepFocus = false,
  disabled = false,
  fullWidth = false,
  href,
  type = "button",
  className,
  children,
  onClick,
  ref,
  ...props
}) => {
  const { classes, kind } = VARIANTS[variant] ?? VARIANTS.primary;
  const inactive = disabled || loading;
  const coverLabel = loading && !icon;
  const classNames = cx(
    BASE,
    height(size),
    padding(variant, size),
    disabled ? DISABLED[kind] : classes,
    fullWidth && "w-full",
    inactive && "cursor-default",
    className
  );

  const content = (
    <>
      {icon && (
        <span className="inline-flex size-5 shrink-0 items-center justify-center">
          {loading ? <Spinner size={16} /> : <Icon icon={icon} size={20} mirror={mirror} />}
        </span>
      )}
      <span className={cx(coverLabel && "opacity-0")}>{children}</span>
      {trailingIcon && <Icon icon={trailingIcon} size={20} mirror={mirror} />}
      {coverLabel && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner size={16} />
        </span>
      )}
    </>
  );

  if (href !== undefined) {
    return (
      <Anchor
        ref={ref}
        href={href}
        aria-disabled={inactive || undefined}
        aria-busy={loading || undefined}
        onClick={(event) => {
          if (inactive) event.preventDefault();
          else onClick?.(event);
        }}
        className={classNames}
        {...props}
      >
        {content}
      </Anchor>
    );
  }

  // Loading with keepFocus: focusable and announced as unavailable, its presses ignored, never `disabled` (which would
  // blur it).
  const focusableBusy = keepFocus && loading && !disabled;
  return (
    <button
      ref={ref}
      type={type}
      disabled={inactive && !focusableBusy}
      aria-disabled={focusableBusy || undefined}
      aria-busy={loading || undefined}
      onClick={(event) => {
        if (focusableBusy) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={classNames}
      {...props}
    >
      {content}
    </button>
  );
};

export default Button;
