import "../../locale/info";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { BookOpen, CircleHelp, PenTool, Rocket, SearchX, Shield, Wallet } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { HELP_ARTICLES, HELP_PATH, HELP_POPULAR_SEARCHES, HELP_TOPICS } from "../../content/help-articles";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import Chip from "../../ui/Chip";
import Container from "../../ui/Container";
import EmptyState from "../../ui/EmptyState";
import Icon from "../../ui/Icon";
import SearchField from "../../ui/SearchField";
import { useHashScroll } from "../info/useHashScroll";
import { ArticleList, HelpContact } from "./HelpParts";
import { loadArticleTexts } from "./articles";
import { searchArticles, searchTerms } from "./help-search";

const TOPIC_ICONS = {
  "getting-started": Rocket,
  wallet: Wallet,
  security: Shield,
  writing: PenTool,
  reading: BookOpen,
};

/** One topic: its icon, name, how many articles and what it covers, then its articles as rows. /help#<key> lands here. */
const TopicCard = ({ topic }) => {
  const { t } = useTranslation();
  const titleId = `${topic.key}-title`;
  return (
    <Card
      as="section"
      id={topic.key}
      aria-labelledby={titleId}
      className="mb-4 flex scroll-mt-4 break-inside-avoid flex-col gap-3 lg:mb-5"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
          <Icon icon={TOPIC_ICONS[topic.key] ?? CircleHelp} size={24} className="text-on-surface" />
        </span>
        <div className="flex min-w-0 flex-col">
          <h2 id={titleId} className="text-title-md text-on-surface lg:text-title-lg">
            {topic.title}
          </h2>
          <p className="text-body-sm text-on-surface-variant">{t("info.help.articleCount", { count: topic.articles.length })}</p>
        </div>
      </div>
      <p className="text-body-md text-on-surface-variant">{topic.description}</p>
      <ArticleList articles={topic.articles} className="-mx-2" />
    </Card>
  );
};

/**
 * The help centre (/help; docs/design/page-inventory.md Phase 6A): the promise (the page's h1 since before the
 * redesign), a search field over every article's title, topic and text, the popular searches, the topics as cards with
 * their articles, and where to write when nothing answers. Only articles that exist are listed
 * (content/help-articles.js); the invented view counts, the topic pages that were in-page state, and the links to
 * pages Sard doesn't have (/contact, /community, a Twitter account) are gone. The search is in-page state; `?q=` (the
 * field's no-JavaScript form) fills it on arrival.
 *
 * Not indexed: public/_headers sends noindex, follow until the help centre is reviewed (docs/seo/indexing-decisions.md),
 * and the page says the same.
 */
const HelpCenterPage = () => {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [query, setQueryState] = useState(() => params.get("q") ?? "");
  // The query is mirrored in ?q=, so a reload (a chunk that failed after a deploy) keeps what the visitor typed.
  const setQuery = (next) => {
    setQueryState(next);
    setParams(next ? { q: next } : {}, { replace: true });
  };
  const [texts, setTexts] = useState(null);
  const input = useRef(null);
  const searching = searchTerms(query).length > 0;
  useHashScroll();

  // The articles' texts load with the first search; until then titles and topics answer.
  useEffect(() => {
    if (!searching || texts) return undefined;
    let live = true;
    loadArticleTexts(HELP_ARTICLES).then((loaded) => {
      if (live) setTexts(loaded);
    });
    return () => {
      live = false;
    };
  }, [searching, texts]);

  const results = useMemo(() => searchArticles(query, HELP_ARTICLES, texts ?? {}), [query, texts]);
  const shownQuery = query.trim();

  const clear = () => {
    setQuery("");
    input.current?.focus();
  };

  return (
    <>
      <PageMeta
        title="مركز المساعدة | سرد"
        description="إجابات عن أسئلتك حول سرد: إنشاء الحساب، القراءة وقوائم القراءة، الكتابة والنشر، المحفظة والنقاط، وحل المشكلات."
        path={HELP_PATH}
        robots="noindex, follow"
      />
      <Container className="flex flex-col gap-10 pt-8 lg:gap-14 lg:pt-14">
        <header className="mx-auto flex w-full max-w-text flex-col items-center gap-4 text-center">
          <p className="inline-flex items-center gap-2 text-label-lg text-on-surface-variant">
            <Icon icon={CircleHelp} size={20} />
            {t("info.help.label")}
          </p>
          <h1 className="text-headline-lg text-on-surface lg:text-display-sm">
            {t("info.help.title")} <span className="block">{t("info.help.titleLine2")}</span>
          </h1>
          <p className="text-body-lg text-on-surface-variant">{t("info.help.lead")}</p>
          <SearchField
            className="mt-2 w-full max-w-xl"
            value={query}
            onChange={setQuery}
            onSubmit={() => input.current?.blur()}
            action={HELP_PATH}
            placeholder={t("info.help.searchPlaceholder")}
            label={t("info.help.searchLabel")}
            inputRef={input}
          />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-body-sm text-on-surface-variant">{t("info.help.popular")}</span>
            {HELP_POPULAR_SEARCHES.map((term) => (
              <Chip key={term} selected={shownQuery === term} onClick={() => setQuery(term)}>
                {term}
              </Chip>
            ))}
          </div>
        </header>

        <p role="status" className="sr-only">
          {searching ? t("info.help.resultCount", { count: results.length }) : ""}
        </p>

        {searching && (
          <section aria-labelledby="help-results" className="mx-auto flex w-full max-w-content flex-col gap-1">
            <h2 id="help-results" className="text-title-md text-on-surface lg:text-title-lg">
              {t("info.help.resultsTitle", { query: shownQuery })}
            </h2>
            <p className="text-body-sm text-on-surface-variant">{t("info.help.resultCount", { count: results.length })}</p>
            {results.length > 0 ? (
              <Card className="mt-3">
                <ArticleList articles={results} withTopic className="-mx-2" />
              </Card>
            ) : (
              <EmptyState
                icon={SearchX}
                title={t("info.help.noResults")}
                description={t("info.help.noResultsHint")}
                action={
                  <Button variant="tonal" size="compact" onClick={clear}>
                    {t("info.help.clear")}
                  </Button>
                }
              />
            )}
          </section>
        )}

        {(!searching || results.length === 0) && (
          // Columns, not a grid: the topics hold one to five articles, so each card keeps its own height (no stretched,
          // empty cards) and the columns balance. They read down each column, in the topics' order.
          <div className="gap-4 md:columns-2 lg:columns-3 lg:gap-5">
            {HELP_TOPICS.map((topic) => (
              <TopicCard key={topic.key} topic={topic} />
            ))}
          </div>
        )}

        <HelpContact />
      </Container>
    </>
  );
};

export default HelpCenterPage;
