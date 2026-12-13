import { create } from "zustand";

/**
 * What the shell around the current page is (docs/design/web-design-system.md §12): the layout of the matched route
 * ("standard", "reader", "auth", "studio", "bare"; null before the first route renders) and whether that page is still a
 * legacy one. AppRouter keeps it current; parts of the app outside the routes read it: the toaster sits above the bottom
 * nav only where there is one, the skip link only renders where a <main id="main"> exists.
 */
export const useShell = create(() => ({ layout: null, legacy: false }));

/** The layouts that render <main id="main"> (the bare one leaves the page to draw its own). */
export const hasMain = (layout) => layout !== null && layout !== "bare";
