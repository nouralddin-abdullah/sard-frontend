import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import LogoMark from "../brand/LogoMark";

/**
 * The logo, a link home (docs/design/web-design-system.md §11.1, §11.16): the bare «سرد» wordmark in accent, 26 tall
 * (28 from lg), no tile behind it. It is never a heading: the page's own h1 is the only one. 48 tall, so it is a
 * comfortable touch target.
 */
const LogoLink = ({ className }) => {
  const { t } = useTranslation();
  return (
    <Anchor
      href="/"
      aria-label={t("ui.shell.home")}
      className={cx("-ms-1 inline-flex h-12 shrink-0 items-center rounded-badge px-1", className)}
    >
      <LogoMark />
    </Anchor>
  );
};

export default LogoLink;
