import { Helmet } from "react-helmet-async";
import { DEFAULT_META, DEFAULT_TITLE } from "../../utils/default-head";

/**
 * The site's default head (index.html's title and data-rh tags, utils/default-head.js), set by a page that has no meta
 * of its own but must not keep another page's: /login and /register, which stay indexable with exactly this head
 * (docs/seo/indexing-decisions.md, the tests/seo-meta golden). Without it, after the studio sends a guest to /login,
 * the tab kept the studio's title (react-helmet-async leaves the last title when no page sets one) and the defaults it
 * had replaced were gone. No canonical and no og:url, as before.
 */
const DefaultMeta = () => (
  <Helmet>
    <title>{DEFAULT_TITLE}</title>
    {DEFAULT_META.map(({ name, property, content }) =>
      name ? <meta key={name} name={name} content={content} /> : <meta key={property} property={property} content={content} />
    )}
  </Helmet>
);

export default DefaultMeta;
