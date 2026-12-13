import { cx } from "../utils/cx";

// docs/design/web-design-system.md §7.2.
const WIDTHS = {
  page: "max-w-page", //       1200: header, footer, home, discover, genre, profile, studio dashboard
  content: "max-w-content", // 960: novel page body, settings, studio forms, notifications, library
  text: "max-w-text", //       720: legal, help article, about
  reader: "max-w-reader", //   680: chapter text, chapter editor
  form: "max-w-form", //       440: sign-in, register, password, delete account
};

/** The page column: centered, the §7.1 gutters (16, 24 from md, 32 from lg) and one of the five widths. */
const Container = ({ as = "div", width = "page", className, children, ...props }) => {
  const Element = as;
  return (
    <Element className={cx("mx-auto w-full px-4 md:px-6 lg:px-8", WIDTHS[width] ?? WIDTHS.page, className)} {...props}>
      {children}
    </Element>
  );
};

export default Container;
