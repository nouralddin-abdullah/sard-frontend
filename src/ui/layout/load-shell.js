// Loads the shell's chunk (shell-chunk.js). AppRouter calls it as soon as the app starts on a page that has a shell, so
// the chunk downloads alongside the page's own code instead of after it; the lazy parts (lazy-shell.jsx) then find it
// ready. The browser keeps one copy: every call shares the same request.
export const loadShell = () => import("./shell-chunk");
