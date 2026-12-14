import PageOutlet from "./PageOutlet";

/**
 * The interim shell of the pages that still draw their own header (/authorsbenefits, /earnings, /metwekpeida until
 * Phase 6B) and of the dev-only style guide: nothing but the page (and the banner above it, from App.jsx). The page
 * keeps its own <main>. The wrapper generates no box (display: contents), so the pages' sticky bars and full-screen
 * boxes behave as before; it only carries the legacy mark for index.css.
 */
const BareLayout = ({ legacy = false }) => (
  <div data-legacy={legacy ? "" : undefined} className="contents">
    <PageOutlet />
  </div>
);

export default BareLayout;
