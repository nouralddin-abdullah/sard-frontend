import { ArrowLeft, TriangleAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../ui/Button";
import Container from "../../../ui/Container";
import Icon from "../../../ui/Icon";
import { RulePageLinks } from "../competition/CompetitionDetails";
import { BACK } from "./rules-content";

/**
 * A rules page of the competitions (docs/design/page-inventory.md Phase 6B: the text template, DS §12): «العودة», then
 * in the reading column (max-w-text) the page's one h1 and the owner's introduction, the numbered rules as cards (each
 * its h2 and text), the warning where the page has one, and the line under them, word for word (rules-content.js).
 * Then the three rules pages, this one marked. The head tags are the page's own, as before, plus `noindex, follow`.
 *
 * «العودة» goes back where she came from on the site, or to the home page when she arrived here directly.
 */
const RulesPage = ({ page }) => {
  const navigate = useNavigate();
  const back = () => {
    const inApp = typeof window !== "undefined" && Number(window.history.state?.idx) > 0;
    if (inApp) navigate(-1);
    else navigate("/");
  };
  return (
    <>
      {/* noindex, follow: as public/_headers says for /contests* (docs/seo/indexing-decisions.md). */}
      <PageMeta title={page.meta.title} description={page.meta.description} path={page.path} robots="noindex, follow" />
      <Container width="text" className="flex flex-col gap-6 pt-4 lg:gap-8 lg:pt-6">
        <div>
          <Button variant="text" size="compact" icon={ArrowLeft} mirror onClick={back} className="-ms-3">
            {BACK}
          </Button>
        </div>
        <article className="flex flex-col gap-6 lg:gap-8">
          <header className="flex flex-col gap-3">
            <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{page.title}</h1>
            <p className="text-body-lg text-on-surface-variant">{page.intro}</p>
          </header>
          <ol className="flex flex-col gap-3">
            {page.items.map((item) => (
              <li key={item.number} className="flex gap-4 rounded-card bg-surface-container p-4 lg:p-5">
                <span aria-hidden="true" className="w-8 shrink-0 text-title-lg font-extrabold text-on-surface-variant tabular-nums">
                  {item.number}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="text-title-md text-on-surface">{item.title}</h2>
                  <p className="text-body-lg text-on-surface-variant">{item.description}</p>
                </div>
              </li>
            ))}
          </ol>
          {page.warning && (
            <aside role="note" aria-label={page.warning.title} className="flex gap-3 rounded-card bg-surface-container-high p-4 lg:p-5">
              <Icon icon={TriangleAlert} size={24} className="text-on-surface" />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-title-sm text-on-surface">{page.warning.title}</p>
                <p className="text-body-lg text-on-surface">{page.warning.text}</p>
              </div>
            </aside>
          )}
          <p className="text-body-md text-on-surface-variant">{page.footer}</p>
        </article>
        <RulePageLinks current={page.path} columns={1} className="mt-4" />
      </Container>
    </>
  );
};

export default RulesPage;
