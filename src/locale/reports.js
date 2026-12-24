// The reports page's strings (src/pages/admin/reports): src/locale/ar/reports.json, added to i18next when this module
// first runs. The page imports it first (src/i18n.js); npm run test:unit checks that every key a file uses is loaded
// with it (scripts/check-strings.mjs).
import { addStrings } from "../i18n.js";
import strings from "./ar/reports.json";

addStrings(strings);
