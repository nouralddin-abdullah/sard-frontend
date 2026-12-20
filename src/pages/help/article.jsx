import "../../locale/info";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileQuestion } from "lucide-react";
import NotFoundPage from "../../components/common/NotFoundPage";
import PageMeta from "../../components/common/PageMeta";
import { HELP_PATH, HELP_TOPICS, helpArticle, helpTopicPath } from "../../content/help-articles";
import Breadcrumbs from "../../ui/Breadcrumbs";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import Container from "../../ui/Container";
import ErrorState from "../../ui/ErrorState";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { clip } from "../../utils/seo";
import ProseMarkdown, { PROSE_CLASS } from "../info/ProseMarkdown";
import { articleBody } from "../info/document";
import { ArticleList, HelpContact } from "./HelpParts";
import { loadArticleText } from "./articles";

/** The other articles of the article's topic. */
const relatedArticles = (article) =>
  (HELP_TOPICS.find((topic) => topic.key === article.topic.key)?.articles ?? [])
    .filter((other) => other.id !== article.id)
    .map((other) => ({ ...other, topic: article.topic }));

// A screen tall, so the footer waits below the fold and nothing in view moves when the text arrives.
const ArticleSkeleton = () => (
  <SkeletonRegion className="flex min-h-dvh flex-col gap-6">
    <Skeleton variant="text" lines={1} className="w-1/2 text-title-lg" />
    <Skeleton variant="text" lines={4} className="text-body-lg leading-7" />
    <Skeleton variant="text" lines={3} className="text-body-lg leading-7" />
  </SkeletonRegion>
);

/**
 * A help article (/help/article/:id; docs/design/page-inventory.md Phase 6A) in the text template
 * (docs/design/web-design-system.md §12): breadcrumbs (the help centre › the topic › the article), the title as the page's
 * one h1, then the article's Markdown in the site's reading type, its own «# title» line left out and any other «#» an
 * h2. Then the topic's other articles and where to write. The invented view count, "last updated" and helpful votes
 * are gone. An id the help centre doesn't list gets the not-found view, noindex.
 */
const HelpArticlePage = () => {
  const { t } = useTranslation();
  const { articleId } = useParams();
  const article = helpArticle(articleId);
  const text = useQuery({
    queryKey: ["help-article", article?.id],
    queryFn: () => loadArticleText(article),
    enabled: Boolean(article),
    staleTime: Infinity,
    retry: 1,
  });
  const body = useMemo(() => (text.data ? articleBody(text.data, article?.title) : ""), [text.data, article?.title]);

  if (!article) {
    return (
      <>
        <PageMeta title="مركز المساعدة | سرد" robots="noindex" />
        <NotFoundPage
          icon={FileQuestion}
          title={t("info.article.notFound")}
          message={t("info.article.notFoundText")}
          showBackButton={false}
          showHomeButton={false}
          customAction={
            <Button href={HELP_PATH} icon={ArrowLeft} mirror>
              {t("info.article.back")}
            </Button>
          }
        />
      </>
    );
  }

  const related = relatedArticles(article);

  return (
    <>
      <PageMeta
        title={`${article.title} - مركز المساعدة | سرد`}
        // The article's opening text, without Markdown marks.
        description={text.data ? clip(text.data.replace(/[#>*_`|[\]()!-]+/g, " ")) || article.title : undefined}
        path={`${HELP_PATH}/article/${article.id}`}
        type="article"
        robots="noindex, follow"
      />
      <Container width="text" className="flex flex-col gap-12 pt-6 lg:pt-10">
        <article>
          <header className="mb-6 flex flex-col gap-3">
            <Breadcrumbs
              items={[
                { label: t("info.help.label"), href: HELP_PATH },
                { label: article.topic.title, href: helpTopicPath(article.topic.key) },
                { label: article.title },
              ]}
            />
            <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{article.title}</h1>
          </header>
          {text.isPending ? (
            <ArticleSkeleton />
          ) : text.error ? (
            <ErrorState
              message={t("info.article.loadFailed")}
              onRetry={() => text.refetch()}
              retrying={text.isFetching}
            />
          ) : (
            <ProseMarkdown titleLevel={2} className={`${PROSE_CLASS} [&>:first-child]:mt-0`}>
              {body}
            </ProseMarkdown>
          )}
        </article>

        {text.isSuccess && related.length > 0 && (
          <section aria-labelledby="help-related" className="flex flex-col gap-3">
            <h2 id="help-related" className="text-title-md text-on-surface lg:text-title-lg">
              {t("info.article.related")}
            </h2>
            <Card>
              <ArticleList articles={related} className="-mx-2" />
            </Card>
          </section>
        )}

        {!text.isPending && <HelpContact />}
      </Container>
    </>
  );
};

export default HelpArticlePage;
