import { useTranslation } from "react-i18next";

/**
 * What stands in for a header when the shell's chunk cannot load at all (offline, a failed request, a file from an
 * older deploy): a bare header with the name «سرد» as a link home, a plain <a> so following it reloads the app. Text,
 * not the logo's SVG, so nothing is added to the entry (the chapter reader loads it too).
 */
export const HeaderFallback = () => {
  const { t } = useTranslation();
  return (
    <header data-shell="header" className="bg-surface">
      <div className="mx-auto flex h-14 w-full max-w-page items-center px-4 md:px-6 lg:h-16 lg:px-8">
        <a
          href="/"
          aria-label={t("ui.shell.home")}
          className="inline-flex h-12 items-center rounded-badge px-1 text-headline-sm text-accent"
        >
          {t("cover.brand")}
        </a>
      </div>
    </header>
  );
};

/** What stands in for the footers and the bottom nav then: nothing (the page keeps its own links). */
export const NoFallback = () => null;
