import PageOutlet from "./PageOutlet";
import StudioHeader from "./StudioHeader";

/**
 * The writer studio's shell (docs/design/web-design-system.md §12): the studio header and <main id="main">. No site
 * footer and no bottom nav: the studio is a workspace.
 */
const StudioLayout = ({ legacy = false }) => (
  <div className="flex min-h-[calc(100dvh-var(--site-banner-offset,0px))] flex-col">
    <StudioHeader />
    <main id="main" tabIndex={-1} data-legacy={legacy ? "" : undefined} className="flex-1 outline-hidden">
      <PageOutlet />
    </main>
  </div>
);

export default StudioLayout;
