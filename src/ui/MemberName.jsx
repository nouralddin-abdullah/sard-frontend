import { cx } from "../utils/cx";
import NameBadge from "./NameBadge";

/**
 * A member's name on one line with the badge she wears after it (docs/design/web-design-system.md §11.17): every place that
 * names a member shows the name through this. Where the line is short the name ends with its «…» and the badge stays
 * whole. Without a badge (she wears none, or there are none) it is the name alone, as if this weren't here.
 *
 * `className` is the name's. A name inside a sentence, or one that may take several lines, has <NameBadge inline />.
 *
 *   <MemberName name={user.displayName} badge={user.badge} className="text-title-sm text-on-surface" />
 */
const MemberName = ({ name, badge, className }) => {
  const text = <bdi className={cx("min-w-0 truncate", className)}>{name}</bdi>;
  if (!badge?.image) return text;
  return (
    <span className="flex max-w-full min-w-0 items-center gap-1.5">
      {text}
      <NameBadge badge={badge} />
    </span>
  );
};

export default MemberName;
