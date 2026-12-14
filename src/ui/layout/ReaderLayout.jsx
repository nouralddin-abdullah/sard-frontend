import PageOutlet from "./PageOutlet";

/**
 * The chapter reader's shell (docs/design/web-design-system.md §12): only <main id="main">. The reader draws its own top
 * and bottom bars; there is no site header, footer or bottom nav. The banner above it comes from App.jsx.
 */
const ReaderLayout = ({ legacy = false }) => (
  <main id="main" tabIndex={-1} data-legacy={legacy ? "" : undefined} className="outline-hidden">
    <PageOutlet />
  </main>
);

export default ReaderLayout;
