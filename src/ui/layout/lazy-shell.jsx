import { lazy } from "react";
import { loadShell } from "./load-shell";
import { HeaderFallback, NoFallback } from "./ShellFallback";

// The shell's parts, loaded from their own chunk (shell-chunk.js). The layouts render them in Suspense with a
// placeholder of the same size, so nothing moves when they arrive.
//
// If the chunk cannot load (offline, a failed request, a file from an older deploy), a part falls back instead of
// throwing: the layouts have no error boundary of their own, and a throw there blanked the whole page (Phase 1A-b,
// M1). The headers become a bare header with a link home; the footers and the bottom nav are left out. The page itself
// still renders. (main.jsx first reloads the page once for a missing chunk; a second failure lands here.)
const part = (name, Fallback = NoFallback) =>
  lazy(() =>
    loadShell()
      .then((module) => {
        const Part = module?.[name];
        if (!Part) throw new Error(`The shell's chunk has no ${name}`);
        return { default: Part };
      })
      .catch((error) => {
        console.warn(`The site's ${name} could not load; a minimal stand-in is shown`, error);
        return { default: Fallback };
      })
  );

export const SiteHeader = part("SiteHeader", HeaderFallback);
export const SiteFooter = part("SiteFooter");
export const BottomNav = part("BottomNav");
export const StudioHeader = part("StudioHeader", HeaderFallback);
export const AuthHeader = part("AuthHeader", HeaderFallback);
export const AuthFooter = part("AuthFooter");
