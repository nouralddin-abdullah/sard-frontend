// The account's strings (the sign-in pages, the account settings, the account deletion page):
// src/locale/ar/account.json, added to i18next when this module first runs. The pages and sheets that use them import
// it first (src/i18n.js); npm run test:unit checks that every key a file uses is loaded with it
// (scripts/check-strings.mjs).
import { addStrings } from "../i18n.js";
import strings from "./ar/account.json";

addStrings(strings);
