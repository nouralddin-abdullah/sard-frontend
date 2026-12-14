/* global __SARD_SHELL_CHUNKS__, __SARD_HOME_CHUNKS__, __SARD_READER_CHUNKS__, __SARD_READER_STYLES__, __SARD_READER_FONTS__ */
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
    reader: { chunks: __SARD_READER_CHUNKS__, styles: __SARD_READER_STYLES__, fonts: __SARD_READER_FONTS__ },
    day: featuredDay(),
  });
} catch {
  // Only hints: the app does the same work itself.
}
