import { Suspense } from "react";
import PageOutlet from "./PageOutlet";
import { StudioHeader } from "./lazy-shell";

// The studio header's height while the shell's chunk loads (lazy-shell.jsx).
const HEADER_PLACEHOLDER = <div aria-hidden="true" className="h-14 bg-surface lg:h-16" />;

/**
 * The writer studio's shell (docs/design/web-design-system.md §12): the studio header and <main id="main">. No site
 * footer and no bottom nav: the studio is a workspace.
 */
const StudioLayout = ({ legacy = false }) => (
  <div className="flex min-h-[calc(100dvh-var(--site-banner-offset,0px))] flex-col">
    <Suspense fallback={HEADER_PLACEHOLDER}>
      <StudioHeader />
    </Suspense>
    <main id="main" tabIndex={-1} data-legacy={legacy ? "" : undefined} className="flex-1 outline-hidden">
      <PageOutlet />
    </main>
  </div>
);

export default StudioLayout;
