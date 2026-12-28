// The frames' strings (src/pages/frames, and the ways to them on the profile and in the settings): src/locale/ar/frames.json,
// added to i18next when this module first runs. The pages that use them import it first (src/i18n.js); npm run test:unit
// checks that every key a file uses is loaded with it (scripts/check-strings.mjs). The names, lines and shelves of the frames
// themselves are the server's.
import { addStrings } from "../i18n.js";
import strings from "./ar/frames.json";

addStrings(strings);
