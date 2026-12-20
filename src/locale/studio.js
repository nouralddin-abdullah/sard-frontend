// The writer studio's strings (works, a work, a new novel, the chapter, cover and wiki entry editors):
// src/locale/ar/studio.json, added to i18next when this module first runs. The pages and sheets that use them import it
// first (src/i18n.js); npm run test:unit checks that every key a file uses is loaded with it
// (scripts/check-strings.mjs).
import { addStrings } from "../i18n.js";
import strings from "./ar/studio.json";

addStrings(strings);
