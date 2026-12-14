import { Check } from "lucide-react";
import Icon from "../../ui/Icon";
import { cx } from "../../utils/cx";

/** A list of short facts, each after a check mark (on-surface: a fact, not a state, so not the accent). */
const CheckList = ({ items, className }) => (
  <ul className={cx("flex flex-col gap-3", className)}>
    {items.map((item) => (
      <li key={item} className="flex items-start gap-3">
        <Icon icon={Check} size={20} className="mt-0.5 text-on-surface" />
        <span className="min-w-0 text-body-md text-on-surface">{item}</span>
      </li>
    ))}
  </ul>
);

export default CheckList;
