import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import arTranslation from "./locale/ar/translation.json";

// Sard is Arabic-only (CLAUDE.md): one language, Arabic, right to left. Every string is in src/locale/ar.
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

export default i18n;
