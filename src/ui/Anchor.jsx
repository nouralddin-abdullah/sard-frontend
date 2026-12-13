import { Link } from "react-router-dom";

// A scheme ("https:", "mailto:"), a protocol-relative "//host", or a "#fragment" on this page.
const NOT_A_ROUTE = /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i;

/**
 * Every link the primitives render: a real <a href> (crawlable, middle-click opens a tab, docs/design/web-design-system.md
 * §16). A path inside the site goes through React Router's <Link>, so following it doesn't reload the app; anything
 * else, a new tab or a download is a plain anchor. Without `href` it renders an <a> without one (a disabled link).
 */
const Anchor = ({ href, ref, ...props }) => {
  if (href == null || NOT_A_ROUTE.test(href) || props.target || props.download) {
    return <a ref={ref} href={href ?? undefined} {...props} />;
  }
  return <Link ref={ref} to={href} {...props} />;
};

export default Anchor;
