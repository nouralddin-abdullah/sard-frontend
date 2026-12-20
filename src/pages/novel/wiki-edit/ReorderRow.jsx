import { ArrowDown, ArrowUp, EllipsisVertical, GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import IconButton from "../../../ui/IconButton";
import Menu from "../../../ui/Menu";
import { cx } from "../../../utils/cx";

/**
 * A row of a list she can reorder (the entry's articles, its gallery), as the work page's chapter rows (Phase 5A): the
 * handle to drag it by (or move it with the arrows) at the start, its content (`children`, with the row's main action
 * stretched over it: `before:absolute before:inset-0`), «لأعلى» and «لأسفل» under it (off at either end), and «⋮» with
 * its actions (`menu`: MenuItems) at the end. The handle and the move buttons show only when there is more than one
 * row. `names` holds the accessible names: { handle, up, down, actions }.
 */
const ReorderRow = ({
  id,
  index,
  count,
  reorder,
  names,
  hintId,
  disabled = false,
  style,
  dragging = false,
  menu,
  children,
}) => {
  const { t } = useTranslation();
  const movable = count > 1;
  return (
    <li
      style={style}
      className={cx(
        "relative flex items-start gap-1 py-3 pe-1 state-layer",
        movable ? "ps-1" : "ps-4",
        dragging ? "z-10 rounded-input bg-surface-container-high shadow-floating" : "transition-transform duration-150 ease-out-cubic"
      )}
    >
      {movable && (
        <button
          ref={reorder.control(id, "handle")}
          type="button"
          aria-label={names.handle}
          aria-describedby={hintId}
          disabled={disabled}
          onPointerDown={(event) => reorder.drag.start(event, index)}
          onKeyDown={(event) => reorder.onHandleKeyDown(event, index)}
          className={cx(
            "relative z-10 inline-flex size-12 shrink-0 touch-none items-center justify-center rounded-full text-on-surface-variant state-layer",
            disabled ? "cursor-default opacity-38" : dragging ? "cursor-grabbing" : "cursor-grab"
          )}
        >
          <Icon icon={GripVertical} size={20} />
        </button>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
        {children}
        {movable && (
          <div className="relative z-10 -ms-3 mt-1 flex flex-wrap gap-1">
            <Button
              ref={reorder.control(id, "up")}
              variant="text"
              size="compact"
              icon={ArrowUp}
              aria-label={names.up}
              disabled={disabled || index === 0}
              onClick={() => reorder.moveBy(id, -1)}
            >
              {t("wikiEditor.up")}
            </Button>
            <Button
              ref={reorder.control(id, "down")}
              variant="text"
              size="compact"
              icon={ArrowDown}
              aria-label={names.down}
              disabled={disabled || index === count - 1}
              onClick={() => reorder.moveBy(id, 1)}
            >
              {t("wikiEditor.down")}
            </Button>
          </div>
        )}
      </div>
      {menu && (
        <span className="relative z-10 shrink-0">
          <Menu label={names.actions} trigger={(props) => <IconButton icon={EllipsisVertical} label={names.actions} {...props} />}>
            {menu}
          </Menu>
        </span>
      )}
    </li>
  );
};

export default ReorderRow;
