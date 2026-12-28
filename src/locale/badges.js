// The badges' strings (src/pages/badges, src/components/badges): src/locale/ar/badges.json, added to i18next when this
// module first runs. The pages that show badges import it first (src/i18n.js); npm run test:unit checks that every key a
// file uses is loaded with it (scripts/check-strings.mjs). The names and texts of the badges themselves are the server's.
import { addStrings } from "../i18n.js";
import strings from "./ar/badges.json";

addStrings(strings);
