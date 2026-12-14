import { useLayoutEffect } from "react";
import { Route, Routes, matchRoutes, useLocation } from "react-router-dom";
import routes from "../../utils/routes";
import AuthLayout from "../../ui/layout/AuthLayout";
import BareLayout from "../../ui/layout/BareLayout";
import ReaderLayout from "../../ui/layout/ReaderLayout";
import StandardLayout from "../../ui/layout/StandardLayout";
import StudioLayout from "../../ui/layout/StudioLayout";
import { loadShell } from "../../ui/layout/load-shell";
import { useShell } from "../../ui/layout/shell-state";
import useForcedTheme from "../../ui/theme/useForcedTheme";

// The layout shells (docs/design/web-design-system.md §12). Each route in utils/routes names one; the pages are grouped
// under it as a React Router layout route, so the shell stays on screen while a page's lazy chunk loads (the loading
// placeholder and the error boundary sit inside each layout's <main>, see ui/layout/PageOutlet).
const LAYOUTS = {
  standard: StandardLayout,
  reader: ReaderLayout,
  auth: AuthLayout,
  studio: StudioLayout,
  bare: BareLayout,
};

const MATCHABLE = routes.map((route) => ({ path: route.url, layout: route.layout, legacy: route.legacy }));

/** The route the URL shows (its layout and legacy flag), by React Router's own ranking. */
const currentRoute = (location) => {
  const matches = matchRoutes(MATCHABLE, location);
  return matches ? matches[matches.length - 1].route : null;
};

// The layouts whose header, footer and bottom nav come from the shell's chunk (ui/layout/lazy-shell.jsx). On a first
// load of one of them, start that chunk now, with the entry, so it downloads alongside the page's code; the chapter
// reader (and the bare pages) never download it.
const SHELL_LAYOUTS = new Set(["standard", "auth", "studio"]);
if (typeof window !== "undefined" && SHELL_LAYOUTS.has(currentRoute(window.location)?.layout ?? "standard")) {
  loadShell().catch(() => {
    // Nothing to do here: the lazy parts ask for the chunk themselves, and if it still can't load they fall back to a
    // minimal header instead of failing the page (lazy-shell.jsx).
  });
}

const AppRouter = () => {
  const location = useLocation();
  const route = currentRoute(location);
  const layout = route?.layout ?? "standard";
  const legacy = route?.legacy === true;

  // A page not yet on the tokens stays dark in a light preview (DS §2.2). Keyed on the flag, not the page, so moving
  // between two legacy pages never flips the theme.
  useForcedTheme("dark", legacy);

  // For what sits outside the routes: the toaster (above the bottom nav) and the skip link (only where there is a main).
  useLayoutEffect(() => {
    useShell.setState({ layout, legacy });
  }, [layout, legacy]);

  return (
    <Routes>
      {Object.keys(LAYOUTS).map((name) => {
        const Layout = LAYOUTS[name];
        return (
          <Route key={name} element={<Layout legacy={legacy} />}>
            {routes
              .filter((item) => item.layout === name)
              .map((item) => (
                <Route key={item.url} path={item.url} element={item.component} />
              ))}
          </Route>
        );
      })}
    </Routes>
  );
};

export default AppRouter;
