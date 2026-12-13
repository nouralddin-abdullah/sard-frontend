import { useLayoutEffect } from "react";
import { useTheme } from "./useTheme";

/**
 * Shows `theme` on the whole page while the calling component is mounted, whatever the reader chose, and gives the page
 * back to the chosen theme when it unmounts. For routes not yet rewritten on the tokens (`legacy: true`, which stay
 * dark) and for screenshot tests (docs/design/web-design-system.md §2.4). A layout effect, so it lands before paint.
 */
const useForcedTheme = (theme = "dark") => {
  const force = useTheme((state) => state.force);
  useLayoutEffect(() => force(theme), [force, theme]);
};

export default useForcedTheme;
