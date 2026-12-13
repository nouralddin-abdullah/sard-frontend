import { Suspense } from "react";
import PageOutlet from "./PageOutlet";
import { BottomNav, SiteFooter, SiteHeader } from "./lazy-shell";

// What stands in for the shell's parts while their chunk loads (lazy-shell.jsx): the header's exact height on the
// surface, and below 1024 the bottom nav's bar, so the page doesn't move when they arrive. The footer needs none: it
// comes after the page.
const HEADER_PLACEHOLDER = <div aria-hidden="true" className="h-14 bg-surface lg:h-16" />;
const BOTTOM_NAV_PLACEHOLDER = (
  <div
    aria-hidden="true"
    className="fixed inset-x-0 bottom-0 z-30 h-[calc(65px+env(safe-area-inset-bottom))] border-t border-outline-variant bg-surface lg:hidden"
  />
);

/**
 * The standard page shell (docs/design/web-design-system.md §12): the site header, <main id="main"> with the page, the
 * site footer, and below 1024 the bottom nav. The banner and the skip link come from App.jsx, above it. The whole shell
 * keeps room under the footer for the bottom nav and the home indicator (this replaces the old global 80px padding);
 * from 1024 there is no bottom nav and no room. At least a screen tall (less the banner), so the footer sits at the
 * bottom of a short page. `legacy` marks a page not yet rewritten on the tokens (index.css scopes the old base styles
 * to it). The header, footer and bottom nav come from the shell's own chunk; the page doesn't wait for it.
 */
const StandardLayout = ({ legacy = false }) => (
  <div className="flex min-h-[calc(100dvh-var(--site-banner-offset,0px))] flex-col pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
    <Suspense fallback={HEADER_PLACEHOLDER}>
      <SiteHeader />
    </Suspense>
    <main id="main" tabIndex={-1} data-legacy={legacy ? "" : undefined} className="flex-1 outline-hidden">
      <PageOutlet />
    </main>
    <Suspense fallback={null}>
      <SiteFooter flush={legacy} />
    </Suspense>
    <Suspense fallback={BOTTOM_NAV_PLACEHOLDER}>
      <BottomNav />
    </Suspense>
  </div>
);

export default StandardLayout;
