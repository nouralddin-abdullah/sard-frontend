import { ChevronRight } from "lucide-react";
import Anchor from "../../../ui/Anchor";
import Avatar from "../../../ui/Avatar";
import Icon from "../../../ui/Icon";
import { entryPath } from "./wiki";

// A row's hairline, inset to the text column (16 padding + 48 picture + 12 gap = 76).
const DIVIDER =
  "relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:ms-19 not-first:before:h-px not-first:before:bg-outline-variant";

/**
 * «العلاقات»: one linked row per related entry (wiki.js relationshipRows) in a card: its picture (48, round, the
 * initial without one), its name, what it is to this entry, and a chevron, since it opens another page.
 */
const EntryRelationships = ({ novelId, rows, label }) => (
  <ul aria-label={label} className="overflow-hidden rounded-card bg-surface-container">
    {rows.map((row) => (
      <li key={row.id} className={DIVIDER}>
        <Anchor
          href={entryPath(novelId, row.entityId)}
          className="relative flex min-h-16 items-center gap-3 px-4 py-3 state-layer"
        >
          <Avatar src={row.image} name={row.name} size={48} decorative />
          <span className="flex min-w-0 flex-1 flex-col">
            <bdi className="truncate text-title-sm text-on-surface">{row.name}</bdi>
            {row.label && <span className="truncate text-body-sm text-on-surface-variant">{row.label}</span>}
          </span>
          <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
        </Anchor>
      </li>
    ))}
  </ul>
);

export default EntryRelationships;
