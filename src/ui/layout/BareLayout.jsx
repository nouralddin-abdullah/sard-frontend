import PageOutlet from "./PageOutlet";

/**
 * The shell of the dev-only style guide (/__ui): nothing but the page (and the banner above it, from App.jsx). It was
 * also the interim shell of the pages that drew their own header (/authorsbenefits, /earnings, /metwekpeida) until
 * Phase 6B moved them to the standard layout. The page keeps its own <main>.
 */
const BareLayout = () => <PageOutlet />;

export default BareLayout;
