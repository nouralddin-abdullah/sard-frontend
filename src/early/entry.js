/* global __SARD_SHELL_CHUNKS__, __SARD_HOME_CHUNKS__ */
import { featuredDay } from "../pages/home/home-composition.js";
import { startEarly } from "./early.js";

// The inline script of index.html (vite.config.js bundles this file and puts it in place of /*sard:early*/; the
// build defines the two chunk lists, the dev server leaves them empty).
try {
  startEarly({
    win: window,
    doc: document,
    shellChunks: __SARD_SHELL_CHUNKS__,
    homeChunks: __SARD_HOME_CHUNKS__,
    day: featuredDay(),
  });
} catch {
  // Only hints: the app does the same work itself.
}
