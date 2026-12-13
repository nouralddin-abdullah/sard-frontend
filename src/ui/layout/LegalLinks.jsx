import { NavLink } from "react-router-dom";
import { cx } from "../../utils/cx";
import { LEGAL_PAGES } from "../../utils/legal-pages";

/**
 * The three legal pages (privacy, terms, guidelines), in the site footer and under the sign-in pages. The nav keeps its
 * name «الشروط والسياسات» and the current page is marked (aria-current, on-surface); the specs and Google Play's
 * reviewers rely on both. Bold on-surface links (docs/design/web-design-system.md §12, auth). 44 tall rows.
 */
const LegalLinks = ({ className }) => (
  <nav aria-label="الشروط والسياسات" className={className}>
    <ul className="flex flex-wrap items-center justify-center gap-x-4">
      {LEGAL_PAGES.map((page) => (
        <li key={page.key}>
          <NavLink
            to={page.path}
            className={({ isActive }) =>
              cx(
                "inline-flex min-h-11 items-center rounded-badge px-1 text-label-lg underline-offset-4 hover:underline",
                isActive ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface"
              )
            }
          >
            {page.name}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);

export default LegalLinks;
