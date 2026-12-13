import { Monitor, Moon, Sun } from "lucide-react";
import SegmentedControl from "../SegmentedControl";
import { useTheme } from "./useTheme";

const OPTIONS = [
  { value: "light", label: "فاتح", icon: Sun },
  { value: "dark", label: "داكن", icon: Moon },
  { value: "system", label: "تلقائي", icon: Monitor },
];

/**
 * The theme picker (docs/design/web-design-system.md §2.4): a SegmentedControl with فاتح / داكن / تلقائي, a radio group
 * with one tab stop that the arrows (and Home/End) move and choose. It renders nothing while switching is off (§2.2).
 */
const ThemeControl = ({ className }) => {
  const enabled = useTheme((state) => state.enabled);
  const mode = useTheme((state) => state.mode);
  const setMode = useTheme((state) => state.setMode);

  if (!enabled) return null;
  return <SegmentedControl label="المظهر" options={OPTIONS} value={mode} onChange={setMode} className={className} />;
};

export default ThemeControl;
