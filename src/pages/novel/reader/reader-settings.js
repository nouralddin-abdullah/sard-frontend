// The reader's settings (docs/design/web-design-system.md §6): stored in localStorage["sard-reader"] as JSON
// { theme, font, size, lineHeight, autoNext, focusMode, custom: { page, ink } }. Kept free of React so the rules and the
// migration of the old keys are unit-tested (reader-settings.test.js). Every storage access is in a try/catch: blocked
// site data or a private window gives the defaults, and a change still holds until the page is left.

export const STORAGE_KEY = "sard-reader";

/** Page themes: null follows the site (light -> light, dark -> dark); "custom" uses the reader's own colours (D5). */
export const THEMES = ["light", "sepia", "dark", "custom"];
/** Reading fonts: Noto Naskh Arabic (the default), Tajawal (the UI font), Amiri (drawn at size × 1.08). */
export const FONTS = ["naskh", "tajawal", "amiri"];

export const SIZE = { min: 14, max: 32, step: 1, initial: 20 };
export const LINE_HEIGHT = { min: 1.4, max: 2.6, step: 0.1, initial: 1.9 };

// design-ok: the colours the old reader's «ألوان مخصصة» started from, kept as the custom theme's first colours.
export const CUSTOM_DEFAULT = { page: "#2c2c2c", ink: "#ffffff" };

export const DEFAULTS = Object.freeze({
  theme: null,
  font: "naskh",
  size: SIZE.initial,
  lineHeight: LINE_HEIGHT.initial,
  autoNext: false,
  focusMode: false,
  custom: CUSTOM_DEFAULT,
});

/**
 * The old reader's keys (before Phase 1C), each its own localStorage entry. Read once, turned into the new settings
 * (MIGRATION in docs/design/page-inventory.md Phase 1C) and then deleted.
 */
export const LEGACY_KEYS = [
  "readerTheme",
  "readerFontFamily",
  "readerFontSize",
  "readerContinueReading",
  "readerCustomColors",
  "readerCustomBgColor",
  "readerCustomTextColor",
  "readerFocusMode",
];

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** A colour as #rrggbb (lower case), from #rgb or #rrggbb; null for anything else. */
export const normalizeHex = (value) => {
  const text = typeof value === "string" ? value.trim() : "";
  if (!HEX.test(text)) return null;
  const hex = text.slice(1).toLowerCase();
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
/** Rounds to one decimal, so 1.9000000000000001 never reaches the page or the storage. */
const tenth = (value) => Math.round(value * 10) / 10;

export const clampSize = (value) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? clamp(number, SIZE.min, SIZE.max) : SIZE.initial;
};

export const clampLineHeight = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? tenth(clamp(tenth(number), LINE_HEIGHT.min, LINE_HEIGHT.max)) : LINE_HEIGHT.initial;
};

/** Any stored or changed value as complete, valid settings: what isn't valid takes its default. */
export const normalizeSettings = (raw) => {
  const value = raw && typeof raw === "object" ? raw : {};
  const custom = value.custom && typeof value.custom === "object" ? value.custom : {};
  return {
    theme: THEMES.includes(value.theme) ? value.theme : null,
    font: FONTS.includes(value.font) ? value.font : DEFAULTS.font,
    size: value.size === undefined ? DEFAULTS.size : clampSize(value.size),
    lineHeight: value.lineHeight === undefined ? DEFAULTS.lineHeight : clampLineHeight(value.lineHeight),
    autoNext: value.autoNext === true,
    focusMode: value.focusMode === true,
    custom: {
      page: normalizeHex(custom.page) ?? CUSTOM_DEFAULT.page,
      ink: normalizeHex(custom.ink) ?? CUSTOM_DEFAULT.ink,
    },
  };
};

/** What the old reader drew by default: 18px at line height 2.0 (`leading-[2]`). */
export const LEGACY = Object.freeze({ size: 18, lineHeight: 2 });

const OLD_FONTS = { noto: "naskh", cairo: "naskh", scheherazade: "naskh", amiri: "amiri", tajawal: "tajawal" };

/**
 * The new settings from the old keys (`read(key)` gives a key's stored string or null), as the Phase 1C table says:
 * - readerTheme: dark -> null (follow the site), light and sepia kept;
 * - readerFontFamily: noto, cairo, scheherazade -> naskh; amiri and tajawal kept;
 * - readerFontSize: kept as it is, 18 included (the old default);
 * - lineHeight: the old reader's 2.0 (it had no setting for it);
 * - readerContinueReading -> autoNext; readerFocusMode -> focusMode;
 * - readerCustomBgColor / readerCustomTextColor -> custom { page, ink }, and the theme is "custom" while
 *   readerCustomColors was on.
 * The rule (the lead's decision, 2026-12-14): a returning reader sees exactly what she saw before. The old reader saved
 * every setting, its defaults included, the first time it opened, so a stored 18 is almost always the old default
 * rather than a choice and can't be told apart from one: it stays 18 at the old 2.0 line height. Only a reader with
 * nothing stored gets the new defaults (20 / 1.9). Amiri is still drawn at size × 1.08 (fontPixels).
 * Null when none of the old keys is there (nothing to migrate).
 */
export const migrateLegacy = (read) => {
  const values = Object.fromEntries(LEGACY_KEYS.map((key) => [key, read(key)]));
  if (LEGACY_KEYS.every((key) => values[key] === null || values[key] === undefined)) return null;

  const oldTheme = values.readerTheme;
  let theme = oldTheme === "light" || oldTheme === "sepia" ? oldTheme : null;
  if (values.readerCustomColors === "true") theme = "custom";

  const oldSize = Number.parseInt(values.readerFontSize, 10);
  const size = Number.isFinite(oldSize) ? clampSize(oldSize) : LEGACY.size;

  return normalizeSettings({
    theme,
    font: OLD_FONTS[values.readerFontFamily] ?? DEFAULTS.font,
    size,
    lineHeight: LEGACY.lineHeight,
    autoNext: values.readerContinueReading === "true",
    focusMode: values.readerFocusMode === "true",
    custom: { page: values.readerCustomBgColor, ink: values.readerCustomTextColor },
  });
};

const tryRead = (storage, key) => {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const tryWrite = (storage, key, value) => {
  try {
    storage?.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

const removeLegacy = (storage) => {
  for (const key of LEGACY_KEYS) {
    try {
      storage?.removeItem(key);
    } catch {
      // Blocked storage: nothing was there to remove either.
    }
  }
};

/**
 * The settings for this visit. `sard-reader` when it is there (old keys left behind by a tab from before are dropped);
 * else the old keys, migrated, saved as `sard-reader` and deleted (only once the new entry is written, so a failed
 * write loses nothing); else the defaults, written nowhere until she changes something.
 */
export const loadSettings = (storage) => {
  const stored = tryRead(storage, STORAGE_KEY);
  if (stored !== null) {
    let parsed = null;
    try {
      parsed = JSON.parse(stored);
    } catch {
      parsed = null;
    }
    const settings = normalizeSettings(parsed);
    if (LEGACY_KEYS.some((key) => tryRead(storage, key) !== null)) removeLegacy(storage);
    return settings;
  }
  const migrated = migrateLegacy((key) => tryRead(storage, key));
  if (!migrated) return normalizeSettings(DEFAULTS);
  if (saveSettings(storage, migrated)) removeLegacy(storage);
  return migrated;
};

/** Writes the settings; false when the storage refused (the change still holds for this page). */
export const saveSettings = (storage, settings) => tryWrite(storage, STORAGE_KEY, JSON.stringify(normalizeSettings(settings)));

/** The page theme shown: the reader's choice, or the site's theme (light or dark) when she hasn't made one. */
export const resolveTheme = (theme, siteTheme) => (THEMES.includes(theme) ? theme : siteTheme === "light" ? "light" : "dark");

/** The text size a font is drawn at: Amiri's letters are small for their size, so it is set 8% larger (§6). */
export const fontPixels = (font, size) => (font === "amiri" ? Math.round(size * 1.08 * 10) / 10 : size);
