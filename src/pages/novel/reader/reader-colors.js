import { normalizeHex } from "./reader-settings.js";

// design-ok-file: this file computes the «مخصص» page theme's colours and holds the built-in themes' error and link
// colours for it (theme.css block 3).
//
// The «مخصص» page theme (docs/design/web-design-system.md §6, D5): the reader picks the page and ink colours, and every
// token the reader uses (bars, sheets, comments, the chapter list) is derived from them the way the three page themes
// are (theme.css block 3: the app's lerp(page, ink, t)), so a custom page looks like one of Sard's own.

const channels = (hex) => {
  const value = normalizeHex(hex) ?? "#000000";
  return [1, 3, 5].map((i) => Number.parseInt(value.slice(i, i + 2), 16));
};

const toHex = (rgb) => `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;

/** The colour `t` of the way from `from` to `to` (both #rrggbb). */
export const mix = (from, to, t) => {
  const a = channels(from);
  const b = channels(to);
  return toHex(a.map((c, i) => c + (b[i] - c) * t));
};

/** WCAG 2.x relative luminance of a colour. */
export const luminance = (hex) => {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2.x contrast ratio of two colours (1 to 21). */
export const contrastRatio = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** Body text needs 4.5:1 (WCAG AA): below it the settings warn (D5). */
export const MIN_CONTRAST = 4.5;

/** The ratio rounded down to one decimal for display («3.9:1»): never shows 4.5 for a pair that fails. */
export const shownRatio = (ratio) => Math.floor(ratio * 10) / 10;

/** Whether the page is light (dark ink on it): the light theme's error and link colours then, the dark ones otherwise. */
export const isLightPage = (page) => luminance(page) > 0.18;

// The error and link colours of the light and dark reader themes (theme.css block 3), for custom pages.
const LIGHT_EXTRAS = {
  "--error": "#C4262D",
  "--on-error": "#FFFFFF",
  "--error-container": "#FDECEC",
  "--on-error-container": "#8C1D21",
  "--accent-text": "#0A66C2",
  "--accent-container": "#E6F1FE",
  "--scrim": "rgb(0 0 0 / 0.4)",
  "--floating-shadow": "0 4px 16px rgb(0 0 0 / 0.08), 0 1px 3px rgb(0 0 0 / 0.06)",
};
// As above, the dark reader theme's.
const DARK_EXTRAS = {
  "--error": "#F2555A",
  "--on-error": "#121212",
  "--error-container": "#3A1C1D",
  "--on-error-container": "#FFDADB",
  "--accent-text": "#4DA3FD",
  "--accent-container": "#11263D",
  "--scrim": "rgb(0 0 0 / 0.6)",
  "--floating-shadow": "0 8px 24px rgb(0 0 0 / 0.45)",
};

/**
 * The CSS custom properties of a custom page (`page` and `ink` as #rrggbb), set as an inline style on the reader root
 * next to data-reader-theme="custom": the same tones as the built-in themes (low .03, container .06, high .09,
 * highest .13, outline .45, outline-strong .7, outline-variant .12, on-surface-variant .7).
 */
export const customTokens = ({ page, ink }) => {
  const surface = normalizeHex(page) ?? "#000000";
  const onSurface = normalizeHex(ink) ?? "#ffffff";
  const tone = (t) => mix(surface, onSurface, t);
  const light = isLightPage(surface);
  return {
    colorScheme: light ? "light" : "dark",
    "--surface": surface,
    "--surface-container-lowest": surface,
    "--surface-container-low": tone(0.03),
    "--surface-container": tone(0.06),
    "--surface-container-high": tone(0.09),
    "--surface-container-highest": tone(0.13),
    "--on-surface": onSurface,
    "--on-surface-variant": tone(0.7),
    "--outline": tone(0.45),
    "--outline-strong": tone(0.7),
    "--outline-variant": tone(0.12),
    "--primary": onSurface,
    "--on-primary": surface,
    "--inverse-surface": onSurface,
    "--on-inverse-surface": surface,
    ...(light ? LIGHT_EXTRAS : DARK_EXTRAS),
  };
};
