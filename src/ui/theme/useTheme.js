import { create } from "zustand";

// The site theme (docs/design/web-design-system.md §2). index.html's inline script puts the same theme on <html> before
// the first paint; this store takes over once the app runs and keeps <html data-theme>, its color-scheme and the
// theme-color meta in step with the reader's choice, the OS setting, other tabs and the routes that force a theme.
//
// - mode: what the reader chose, "light" | "dark" | "system" (localStorage "sard-theme"; anything else is "system").
// - enabled: whether switching is on: VITE_THEME_SWITCHING=1 at build time, or localStorage "sard-theme-preview" = "1"
//   in this browser. While it is off the site is dark, whatever the mode.
// - resolved: the theme the mode gives ("system" follows prefers-color-scheme; dark when the OS gives no answer).
// - applied: what <html> shows: the newest forced theme (useForcedTheme) if any, else resolved.

const STORAGE_KEY = "sard-theme";
const PREVIEW_KEY = "sard-theme-preview";
const MODES = ["light", "dark", "system"];
// design-ok: the theme-color meta takes literal colours (the surface of each theme, §2.1).
const THEME_COLOR = { light: "#FFFFFF", dark: "#121212" };
const LIGHT_SCHEME = "(prefers-color-scheme: light)";

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Storage blocked (private mode, settings): the defaults apply.
  }
};

const isEnabled = () => import.meta.env.VITE_THEME_SWITCHING === "1" || read(PREVIEW_KEY) === "1";

const storedMode = () => {
  const mode = read(STORAGE_KEY);
  return MODES.includes(mode) ? mode : "system";
};

const lightScheme = () => {
  try {
    return typeof window.matchMedia === "function" ? window.matchMedia(LIGHT_SCHEME) : null;
  } catch {
    return null;
  }
};

const resolve = (enabled, mode) => {
  if (!enabled) return "dark";
  if (mode !== "system") return mode;
  return lightScheme()?.matches ? "light" : "dark";
};

const derive = (state) => {
  const resolved = resolve(state.enabled, state.mode);
  return { resolved, applied: state.forced[state.forced.length - 1]?.theme ?? resolved };
};

/** Puts the theme on <html>. A switch turns transitions off while the new colours land (theme.css), so nothing fades. */
const paint = (theme, switching) => {
  const root = document.documentElement;
  if (root.getAttribute("data-theme") === theme) return;
  if (switching) root.setAttribute("data-theme-switching", "");
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
  if (switching) {
    getComputedStyle(root).getPropertyValue("color"); // apply the new styles now, with transitions still off
    requestAnimationFrame(() => root.removeAttribute("data-theme-switching"));
  }
};

export const useTheme = create((set, get) => {
  const update = (partial) => {
    const next = { ...get(), ...partial };
    set({ ...partial, ...derive(next) });
    paint(get().applied, true);
  };

  const initial = { mode: storedMode(), enabled: isEnabled(), forced: [] };
  return {
    ...initial,
    ...derive(initial),

    /** Stores the reader's choice (light, dark or system) and shows it, if switching is on. */
    setMode: (mode) => {
      const next = MODES.includes(mode) ? mode : "system";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Not remembered: it holds until the page is loaded again.
      }
      update({ mode: next });
    },

    /** Shows `theme` until the returned function is called (see useForcedTheme). The newest forced theme wins. */
    force: (theme) => {
      const entry = { theme };
      update({ forced: [...get().forced, entry] });
      return () => update({ forced: get().forced.filter((item) => item !== entry) });
    },

    /** Reads the flag, the preview key and the stored mode again (another tab changed them). */
    refresh: () => update({ mode: storedMode(), enabled: isEnabled() }),
  };
});

if (typeof window !== "undefined") {
  // Same attributes as index.html's script; this only matters if that script didn't run.
  paint(useTheme.getState().applied, false);

  lightScheme()?.addEventListener?.("change", () => {
    const state = useTheme.getState();
    if (state.enabled && state.mode === "system") state.refresh();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === STORAGE_KEY || event.key === PREVIEW_KEY) useTheme.getState().refresh();
  });
}
