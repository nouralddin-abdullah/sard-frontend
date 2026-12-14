import { useContext } from "react";
import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import Icon from "./Icon";
import { MenuContext } from "./menu-context";

/**
 * One item of a Menu (docs/design/web-design-system.md §11.10): 48 tall, label-lg, a 20 icon at the start. An item
 * that goes somewhere is an <a href>; the others are buttons calling `onSelect`. `destructive` is error-coloured (and
 * the action behind it confirms). Choosing an item closes the menu; after a button, focus goes back to the trigger. In
 * a popover the items are out of the tab order (the arrows move); in the action sheet they are in it.
 */
const MenuItem = ({
  icon,
  href,
  onSelect,
  destructive = false,
  disabled = false,
  mirror = false,
  className,
  children,
}) => {
  const menu = useContext(MenuContext);
  const classNames = cx(
    "relative flex h-12 w-full items-center gap-3 px-4 text-start text-label-lg state-layer focus-visible:-outline-offset-2",
    disabled ? "cursor-default text-on-surface/38" : destructive ? "text-error" : "text-on-surface",
    className
  );
  const choose = (event) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    onSelect?.(event);
    menu?.close({ restoreFocus: href === undefined });
  };
  const content = (
    <>
      {icon && <Icon icon={icon} size={20} mirror={mirror} />}
      <span className="min-w-0 flex-1">{children}</span>
    </>
  );

  if (href !== undefined) {
    return (
      <Anchor
        href={href}
        role="menuitem"
        tabIndex={menu?.sheet ? 0 : -1}
        aria-disabled={disabled || undefined}
        onClick={choose}
        className={classNames}
      >
        {content}
      </Anchor>
    );
  }
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={menu?.sheet ? 0 : -1}
      aria-disabled={disabled || undefined}
      onClick={choose}
      className={classNames}
    >
      {content}
    </button>
  );
};

export default MenuItem;
