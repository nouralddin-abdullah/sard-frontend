// The information pages' strings (about, help, legal, the writers' pages, the contests, not found):
// src/locale/ar/info.json, added to i18next when this module first runs. The pages and sheets that use them import it
// first (src/i18n.js); npm run test:unit checks that every key a file uses is loaded with it
// (scripts/check-strings.mjs).
import { addStrings } from "../i18n.js";
import strings from "./ar/info.json";

addStrings(strings);
