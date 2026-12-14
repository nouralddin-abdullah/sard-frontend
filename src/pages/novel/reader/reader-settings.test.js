// Unit tests for the reader's settings and the migration of the old reader's keys (Phase 1C): npm run test:unit.
// design-ok-file: unit tests of the custom colours' migration (literal colours are the data).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULTS,
  LEGACY_KEYS,
  STORAGE_KEY,
  clampLineHeight,
  clampSize,
  fontPixels,
  loadSettings,
  migrateLegacy,
  normalizeHex,
  normalizeSettings,
  resolveTheme,
  saveSettings,
} from "./reader-settings.js";

/** A localStorage stand-in; `refuse` makes every write throw (blocked site data). */
const memoryStorage = (entries = {}, { refuse = false } = {}) => {
  const map = new Map(Object.entries(entries));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      if (refuse) throw new DOMException("blocked", "SecurityError");
      map.set(key, String(value));
    },
    removeItem: (key) => map.delete(key),
  };
};

test("the defaults: follow the site, Naskh, 20 / 1.9, auto-next and focus mode off", () => {
  assert.deepEqual(normalizeSettings(undefined), {
    theme: null,
    font: "naskh",
    size: 20,
    lineHeight: 1.9,
    autoNext: false,
    focusMode: false,
    custom: { page: "#2c2c2c", ink: "#ffffff" },
  });
  assert.deepEqual(normalizeSettings(DEFAULTS), normalizeSettings({}));
});

test("every value is checked: themes, fonts, ranges, steps, colours", () => {
  assert.equal(normalizeSettings({ theme: "sepia" }).theme, "sepia");
  assert.equal(normalizeSettings({ theme: "custom" }).theme, "custom");
  assert.equal(normalizeSettings({ theme: "pink" }).theme, null);
  assert.equal(normalizeSettings({ font: "cairo" }).font, "naskh");
  assert.equal(normalizeSettings({ font: "amiri" }).font, "amiri");
  assert.equal(clampSize(9), 14);
  assert.equal(clampSize(40), 32);
  assert.equal(clampSize("23.4"), 23);
  assert.equal(clampSize("big"), 20);
  assert.equal(clampLineHeight(1.9000000000000001), 1.9);
  assert.equal(clampLineHeight(1.2), 1.4);
  assert.equal(clampLineHeight(3), 2.6);
  assert.equal(clampLineHeight(1.85), 1.9);
  assert.equal(normalizeHex("#ABC"), "#aabbcc");
  assert.equal(normalizeHex(" #F4ECD8 "), "#f4ecd8");
  assert.equal(normalizeHex("red"), null);
  assert.equal(normalizeHex("#12345"), null);
  assert.deepEqual(normalizeSettings({ custom: { page: "nope", ink: "#000" } }).custom, { page: "#2c2c2c", ink: "#000000" });
  assert.equal(normalizeSettings({ autoNext: "true" }).autoNext, false, "only a real true turns it on");
});

test("migration table (page-inventory Phase 1C): theme, font, size, auto-next, custom colours, focus mode", () => {
  const migrate = (entries) => migrateLegacy((key) => entries[key] ?? null);

  // readerTheme: dark -> null (follow the site); light and sepia kept.
  assert.equal(migrate({ readerTheme: "dark" }).theme, null);
  assert.equal(migrate({ readerTheme: "light" }).theme, "light");
  assert.equal(migrate({ readerTheme: "sepia" }).theme, "sepia");
  // readerFontFamily: noto, cairo, scheherazade -> naskh; amiri, tajawal kept.
  for (const old of ["noto", "cairo", "scheherazade"]) assert.equal(migrate({ readerFontFamily: old }).font, "naskh", old);
  assert.equal(migrate({ readerFontFamily: "amiri" }).font, "amiri");
  assert.equal(migrate({ readerFontFamily: "tajawal" }).font, "tajawal");
  // readerFontSize: every value kept, the old default 18 included (she sees what she saw), at the old line height 2.0.
  assert.equal(migrate({ readerFontSize: "18" }).size, 18);
  for (const size of [14, 16, 20, 22, 24, 28, 32]) assert.equal(migrate({ readerFontSize: String(size) }).size, size);
  assert.equal(migrate({ readerFontSize: "18" }).lineHeight, 2);
  assert.equal(migrate({ readerTheme: "light" }).size, 18, "no size stored: the old default, not the new one");
  assert.equal(migrate({ readerTheme: "light" }).lineHeight, 2);
  // readerContinueReading -> autoNext; readerFocusMode -> focusMode.
  assert.equal(migrate({ readerContinueReading: "true" }).autoNext, true);
  assert.equal(migrate({ readerContinueReading: "false" }).autoNext, false);
  assert.equal(migrate({ readerFocusMode: "true" }).focusMode, true);
  // readerCustom* -> custom { page, ink }; the theme is custom while they were in use.
  const custom = migrate({ readerTheme: "sepia", readerCustomColors: "true", readerCustomBgColor: "#102030", readerCustomTextColor: "#EEE" });
  assert.equal(custom.theme, "custom");
  assert.deepEqual(custom.custom, { page: "#102030", ink: "#eeeeee" });
  // Colours kept, not in use: the theme stays hers, the colours wait for «مخصص».
  const kept = migrate({ readerTheme: "light", readerCustomColors: "false", readerCustomBgColor: "#102030", readerCustomTextColor: "#f0f0f0" });
  assert.equal(kept.theme, "light");
  assert.deepEqual(kept.custom, { page: "#102030", ink: "#f0f0f0" });
  // Nothing old: nothing to migrate.
  assert.equal(migrate({}), null);
});

test("the first visit migrates the old keys into sard-reader once and deletes them", () => {
  const storage = memoryStorage({
    readerTheme: "sepia",
    readerFontFamily: "cairo",
    readerFontSize: "18",
    readerContinueReading: "true",
    readerCustomColors: "false",
    readerCustomBgColor: "#2C2C2C",
    readerCustomTextColor: "#FFFFFF",
    readerFocusMode: "true",
    unrelated: "kept",
  });
  const settings = loadSettings(storage);
  assert.deepEqual(settings, {
    theme: "sepia",
    font: "naskh",
    size: 18,
    lineHeight: 2,
    autoNext: true,
    focusMode: true,
    custom: { page: "#2c2c2c", ink: "#ffffff" },
  });
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), settings);
  for (const key of LEGACY_KEYS) assert.equal(storage.getItem(key), null, key);
  assert.equal(storage.getItem("unrelated"), "kept");
  // Later visits read sard-reader.
  assert.deepEqual(loadSettings(storage), settings);
});

test("sard-reader wins over old keys a tab from before wrote again, which are dropped", () => {
  const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ theme: "light", size: 24 }), readerTheme: "sepia" });
  const settings = loadSettings(storage);
  assert.equal(settings.theme, "light");
  assert.equal(settings.size, 24);
  assert.equal(storage.getItem("readerTheme"), null);
});

test("blocked or broken storage never loses a setting or throws", () => {
  // A write refused: the old keys stay for the next visit, the settings hold for this one.
  const refusing = memoryStorage({ readerTheme: "light", readerFontSize: "24" }, { refuse: true });
  assert.equal(loadSettings(refusing).theme, "light");
  assert.equal(refusing.getItem("readerTheme"), "light");
  assert.equal(saveSettings(refusing, DEFAULTS), false);
  // Unreadable JSON: the defaults.
  assert.deepEqual(loadSettings(memoryStorage({ [STORAGE_KEY]: "{oops" })), normalizeSettings({}));
  // No storage at all.
  assert.deepEqual(loadSettings(null), normalizeSettings({}));
  const throwing = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => {} };
  assert.deepEqual(loadSettings(throwing), normalizeSettings({}));
});

test("the page theme: hers, else the site's", () => {
  assert.equal(resolveTheme(null, "light"), "light");
  assert.equal(resolveTheme(null, "dark"), "dark");
  assert.equal(resolveTheme(null, undefined), "dark");
  assert.equal(resolveTheme("sepia", "dark"), "sepia");
  assert.equal(resolveTheme("custom", "light"), "custom");
});

test("Amiri is drawn 8% larger (§6)", () => {
  assert.equal(fontPixels("naskh", 20), 20);
  assert.equal(fontPixels("amiri", 20), 21.6);
  assert.equal(fontPixels("tajawal", 14), 14);
});
