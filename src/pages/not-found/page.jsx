import "../../locale/info";
import { useTranslation } from "react-i18next";
import NotFoundPage from "../../components/common/NotFoundPage";
import PageMeta from "../../components/common/PageMeta";

/**
 * Any address the site doesn't have (the routes' catch-all; docs/design/page-inventory.md Phase 6A): «الصفحة غير
 * موجودة» with search, home, Discover, back, the genres and the main pages.
 *
 * Search engines: the app answers every unknown URL with status 200 (Cloudflare Pages serves index.html for any path),
 * so this page says noindex. A real 404 status needs the build and Pages' rules, not the page:
 * docs/seo/spa-followups.md §1b.
 */
const GlobalNotFoundPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageMeta title="الصفحة غير موجودة | سرد" robots="noindex" />
      <NotFoundPage
        title={t("info.notFound.title")}
        message={t("info.notFound.message")}
        showBackButton
        showHomeButton
        showSearchButton
        showLinks
      />
    </>
  );
};

export default GlobalNotFoundPage;
