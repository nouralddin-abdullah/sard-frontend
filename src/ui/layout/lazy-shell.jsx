import { lazy } from "react";
import { loadShell } from "./load-shell";

// The shell's parts, loaded from their own chunk (shell-chunk.js). The layouts render them in Suspense with a
// placeholder of the same size, so nothing moves when they arrive.
const part = (name) => lazy(() => loadShell().then((module) => ({ default: module[name] })));

export const SiteHeader = part("SiteHeader");
export const SiteFooter = part("SiteFooter");
export const BottomNav = part("BottomNav");
export const StudioHeader = part("StudioHeader");
export const AuthHeader = part("AuthHeader");
export const AuthFooter = part("AuthFooter");
