import { useSyncExternalStore } from "react";
import { matchPath, useLocation } from "react-router-dom";
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import { Toaster } from "sonner";
import { useTheme } from "./theme/useTheme";

// Neutral icons: success and error differ by icon and wording, never by colour (docs/design/web-design-system.md §11.12).
const icon = (Icon, spin = false) => (
  <Icon size={20} strokeWidth={1.55} aria-hidden="true" className={spin ? "shrink-0 animate-spin" : "shrink-0"} />
);
const ICONS = {
  success: icon(CircleCheck),
  error: icon(CircleAlert),
  info: icon(Info),
  warning: icon(TriangleAlert),
  loading: icon(LoaderCircle, true),
};

// Toasts sit above whatever is fixed to the bottom of the screen. Until Phase 0C that is the legacy MobileNavigation
// (md:hidden, so below 768px); 0C's BottomNav shows below 1024px, and this query moves with it.
const BOTTOM_NAV = "(max-width: 767.98px)";
const READER_PATH = "/novel/:novelSlug/chapter/:chapterId";

const subscribe = (onChange) => {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(BOTTOM_NAV);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const hasBottomNav = () => typeof window.matchMedia === "function" && window.matchMedia(BOTTOM_NAV).matches;

/** The app's one Toaster: inverted, radius 14, no shadow (theme.css block 9), at the bottom centre. */
const AppToaster = () => {
  const theme = useTheme((state) => state.applied);
  const { pathname } = useLocation();
  const bottomNav = useSyncExternalStore(subscribe, hasBottomNav, () => false);

  let bottomOffset = 24;
  if (matchPath(READER_PATH, pathname)) bottomOffset = "calc(72px + env(safe-area-inset-bottom))";
  else if (bottomNav) bottomOffset = "calc(80px + env(safe-area-inset-bottom))";

  return (
    <Toaster
      dir="rtl"
      theme={theme}
      position="bottom-center"
      visibleToasts={3}
      gap={8}
      offset={{ bottom: bottomOffset }}
      mobileOffset={{ bottom: bottomOffset }}
      icons={ICONS}
      toastOptions={{ duration: 4000 }}
    />
  );
};

export default AppToaster;
