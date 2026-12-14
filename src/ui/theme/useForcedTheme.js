import { useLayoutEffect } from "react";
import { useTheme } from "./useTheme";

/**
 * Shows `theme` on the whole page while the calling component is mounted (and `enabled`), whatever the reader chose, and
 * gives the page back to the chosen theme when it unmounts or `enabled` turns false. For routes not yet rewritten on the
 * tokens (`legacy: true`, which stay dark: AppRouter passes the current route's flag, so moving between two legacy pages
 * never flips the theme) and for screenshot tests (docs/design/web-design-system.md §2.4). A layout effect, so it lands
 * before paint.
 */
const useForcedTheme = (theme = "dark", enabled = true) => {
  const force = useTheme((state) => state.force);
  useLayoutEffect(() => (enabled ? force(theme) : undefined), [force, theme, enabled]);
};

export default useForcedTheme;
