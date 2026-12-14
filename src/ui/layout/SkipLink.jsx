import { useTranslation } from "react-i18next";
import { hasMain, useShell } from "./shell-state";

/**
 * «تخطَّ إلى المحتوى» (docs/design/web-design-system.md §10): the first thing Tab reaches, ahead of the site banner and
 * the header, visible only while focused, and it moves focus to <main id="main">. Rendered by App.jsx above the banner;
 * nothing where the layout has no main (the bare interim pages).
 */
const SkipLink = () => {
  const { t } = useTranslation();
  const layout = useShell((state) => state.layout);
  if (!hasMain(layout)) return null;

  return (
    <a
      href="#main"
      // Focus it directly: following "#main" would also change the URL, and the router would treat that as a navigation.
      onClick={(event) => {
        const main = document.getElementById("main");
        if (!main) return;
        event.preventDefault();
        main.focus();
      }}
      // Parked above the screen until focused (not sr-only, whose position would fight `fixed`).
      className="fixed start-2 top-2 z-40 inline-flex h-12 -translate-y-20 items-center rounded-full bg-inverse-surface px-5 text-label-lg text-on-inverse-surface focus:translate-y-0"
    >
      {t("ui.shell.skipToContent")}
    </a>
  );
};

export default SkipLink;
