import { useId } from "react";
import { NavLink } from "react-router-dom";
import { cx } from "../../utils/cx";

/**
 * One group of the site footer's links: a title and a list (named by the title), every item a real link that marks the
 * current page (aria-current). Each link fills its row (44 tall, the column wide), so it is a touch target on a phone.
 * `columns` lays the list out (the genres take two or three columns).
 */
const FooterLinks = ({ title, links, columns = "grid-cols-1", className }) => {
  const id = useId();
  return (
    <div className={className}>
      <p id={id} className="pb-1 text-title-sm text-on-surface">
        {title}
      </p>
      <ul aria-labelledby={id} className={cx("grid gap-x-4", columns)}>
        {links.map((link) => (
          <li key={link.key} className="min-w-0">
            <NavLink
              to={link.href}
              end
              className={({ isActive }) =>
                cx(
                  "flex min-h-11 w-full items-center rounded-badge text-body-md underline-offset-4 hover:underline",
                  isActive ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface"
                )
              }
            >
              <span dir="auto" className="truncate">
                {link.name}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default FooterLinks;
