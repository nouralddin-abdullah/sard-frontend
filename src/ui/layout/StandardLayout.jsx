import BottomNav from "./BottomNav";
import PageOutlet from "./PageOutlet";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

/**
 * The standard page shell (docs/design/web-design-system.md §12): the site header, <main id="main"> with the page, the
 * site footer, and below 1024 the bottom nav. The banner and the skip link come from App.jsx, above it. The whole shell
 * keeps room under the footer for the bottom nav and the home indicator (this replaces the old global 80px padding);
 * from 1024 there is no bottom nav and no room. At least a screen tall (less the banner), so the footer sits at the
 * bottom of a short page. `legacy` marks a page not yet rewritten on the tokens (index.css scopes the old base styles
 * to it).
 */
const StandardLayout = ({ legacy = false }) => (
  <div className="flex min-h-[calc(100dvh-var(--site-banner-offset,0px))] flex-col pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
    <SiteHeader />
    <main id="main" tabIndex={-1} data-legacy={legacy ? "" : undefined} className="flex-1 outline-hidden">
      <PageOutlet />
    </main>
    <SiteFooter flush={legacy} />
    <BottomNav />
  </div>
);

export default StandardLayout;
