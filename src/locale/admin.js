// The admins' pages' strings (src/pages/admin): what the pages share, and the badges' page: src/locale/ar/admin.json, added
// to i18next when this module first runs. The pages import it first (src/i18n.js); npm run test:unit checks that every key
// a file uses is loaded with it (scripts/check-strings.mjs).
import { addStrings } from "../i18n.js";
import strings from "./ar/admin.json";

addStrings(strings);
