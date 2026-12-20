import { cx } from "../utils/cx";
import Breadcrumbs from "./Breadcrumbs";

/**
 * The top of a standard page (docs/design/web-design-system.md §12): breadcrumbs where they apply, the page's one h1
 * (headline-sm, headline-md from lg), an optional description (body-lg on-surface-variant, at most 720 wide), and
 * optional actions: at the end on desktop, under the title on mobile. A long unbroken word (a name, an address) in the
 * title or the description breaks rather than widen the page.
 */
const PageHeader = ({ title, description, breadcrumbs, actions, className }) => (
  <header className={cx("flex flex-col gap-3", className)}>
    {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="break-words text-headline-sm text-on-surface lg:text-headline-md">{title}</h1>
        {description && <p className="max-w-text break-words text-body-lg text-on-surface-variant">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  </header>
);

export default PageHeader;
