import { cx } from "../utils/cx";
import Anchor from "./Anchor";
import Icon from "./Icon";

/**
 * A chip (docs/design/web-design-system.md §11.6): a 32 pill (touch target 48), resting on surface-container-high,
 * inverted when selected (with a transparent border so Windows High Contrast still shows the selection). Two kinds:
 *
 *   <Chip href="/genre/fantasy" selected>فانتازيا</Chip>       a link chip (genres): aria-current when selected
 *   <Chip selected={on} onClick={toggle}>مكتملة</Chip>       a filter chip: a button with aria-pressed
 */
const Chip = ({ href, selected = false, icon, current = "page", className, children, ref, ...props }) => {
  const classNames = cx(
    "relative inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-transparent px-3 text-label-md state-layer hit-target",
    selected ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface",
    className
  );
  const content = (
    <>
      {icon && <Icon icon={icon} size={16} />}
      {children}
    </>
  );

  if (href !== undefined) {
    return (
      <Anchor ref={ref} href={href} aria-current={selected ? current : undefined} className={classNames} {...props}>
        {content}
      </Anchor>
    );
  }
  return (
    <button ref={ref} type="button" aria-pressed={selected} className={classNames} {...props}>
      {content}
    </button>
  );
};

export default Chip;
