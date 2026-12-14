// The shell's own chunk: everything the standard, sign-in and studio layouts draw around a page (headers, footers,
// the bottom nav, and through them the account menu, the search and the menus). It loads on its own, so the chapter
// reader, which draws none of it, never downloads it (lazy-shell.jsx, load-shell.js). A barrel on purpose: one file is
// one chunk and one request.
export { default as SiteHeader } from "./SiteHeader";
export { default as SiteFooter } from "./SiteFooter";
export { default as BottomNav } from "./BottomNav";
export { default as StudioHeader } from "./StudioHeader";
export { default as AuthHeader } from "./AuthHeader";
export { default as AuthFooter } from "./AuthFooter";
