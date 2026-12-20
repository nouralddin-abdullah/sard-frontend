import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import arTranslation from "./locale/ar/translation.json";

// Sard is Arabic-only (CLAUDE.md): one language, Arabic, right to left. Every string is in src/locale/ar, split by area
// so a page downloads only the strings it shows: translation.json holds the entry's (the shell, what the novel page and
// the chapter reader share, the common UI), and each other file is an area's (studio.json, wallet.json, ...), added by
// its module in src/locale/ when a page or sheet that needs it loads. All of them fill the one namespace, so a key reads
// the same wherever its file is (t("studio.editor.save")). scripts/check-strings.mjs (npm run test:unit) checks that
// every key a file uses is loaded with it.
i18n
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources: { ar: { translation: arTranslation } },
    lng: "ar",
    fallbackLng: "ar",

    interpolation: {
      escapeValue: false, // react already safes from xss
    },
  });

/**
 * Adds an area's strings (src/locale/ar/<area>.json) to the namespace, next to the entry's. Each src/locale/<area>.js
 * calls it when first imported; the pages and sheets that need an area import that module, so its strings are in place
 * before they render (React renders a lazy page once its chunk and the chunks it imports have run). Deep: a group can be
 * split between files (novel.untitledChapter is the entry's, the rest of novel.* the novel page's). Overwriting: the
 * dev server's hot reload of a strings file takes the new texts (a key is in one file only, so nothing else changes).
 */
export const addStrings = (strings) => {
  i18n.addResourceBundle("ar", "translation", strings, true, true);
};

export default i18n;
