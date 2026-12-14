import { SunMoon } from "lucide-react";
import IconButton from "../IconButton";
import Menu from "../Menu";
import ThemeControl from "../theme/ThemeControl";
import { useTheme } from "../theme/useTheme";

const LABEL = "المظهر";

/**
 * The guests' theme button in the header (docs/design/web-design-system.md §2.4, §11.1): SunMoon, opening فاتح / داكن /
 * تلقائي as a menu (a sheet on a phone). Members find the same choice in the account menu. Nothing while switching is
 * off.
 */
const ThemeMenu = () => {
  const enabled = useTheme((state) => state.enabled);
  if (!enabled) return null;

  return (
    <Menu label={LABEL} trigger={(props) => <IconButton icon={SunMoon} label={LABEL} {...props} />}>
      <ThemeControl variant="menu" showLabel={false} className="md:min-w-64" />
    </Menu>
  );
};

export default ThemeMenu;
