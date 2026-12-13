import { useContext } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cx } from "../../utils/cx";
import Icon from "../Icon";
import { MenuContext } from "../menu-context";
import SegmentedControl from "../SegmentedControl";
import { useTheme } from "./useTheme";

const OPTIONS = [
  { value: "light", label: "فاتح", icon: Sun },
  { value: "dark", label: "داكن", icon: Moon },
  { value: "system", label: "تلقائي", icon: Monitor },
];
const LABEL = "المظهر";

/**
 * The theme picker (docs/design/web-design-system.md §2.4): فاتح / داكن / تلقائي. It renders nothing while switching is
 * off (§2.2).
 *
 * - Default: a SegmentedControl, a radio group with one tab stop that the arrows (and Home/End) move and choose
 *   (settings, the site footer).
 * - `variant="menu"`: the same row inside a Menu (the account menu, the guests' theme button), as a group of
 *   menuitemradio items under the «المظهر» label, so the menu's own arrows reach each choice; choosing one keeps the
 *   menu open, so the change can be seen. `showLabel={false}` drops the visible label where the menu's own title
 *   already says «المظهر» (the guests' theme button).
 */
const ThemeControl = ({ variant, showLabel = true, className }) => {
  const enabled = useTheme((state) => state.enabled);
  const mode = useTheme((state) => state.mode);
  const setMode = useTheme((state) => state.setMode);
  const menu = useContext(MenuContext);

  if (!enabled) return null;
  if (variant !== "menu") {
    return <SegmentedControl label={LABEL} options={OPTIONS} value={mode} onChange={setMode} className={className} />;
  }

  return (
    <div role="group" aria-label={LABEL} className={cx("px-4 py-2", className)}>
      {showLabel && (
        <p aria-hidden="true" className="pb-2 text-label-md text-on-surface-variant">
          {LABEL}
        </p>
      )}
      <div className="flex rounded-full bg-surface-container-high p-1">
        {OPTIONS.map((option) => {
          const selected = option.value === mode;
          return (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              tabIndex={menu?.sheet ? 0 : -1}
              onClick={() => setMode(option.value)}
              className={cx(
                "relative inline-flex h-8 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-transparent px-2 text-label-md state-layer hit-target focus-visible:-outline-offset-2",
                selected ? "bg-primary text-on-primary" : "text-on-surface"
              )}
            >
              <Icon icon={option.icon} size={16} />
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ThemeControl;
