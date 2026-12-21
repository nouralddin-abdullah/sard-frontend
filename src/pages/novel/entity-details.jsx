import "../../locale/wiki";
import { useId } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, FileText, SquarePen } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { ICON_COMPONENTS } from "../../constants/category-icons";
import { useGetEntity } from "../../hooks/entity/useGetEntity";
import Anchor from "../../ui/Anchor";
import Breadcrumbs from "../../ui/Breadcrumbs";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import Icon from "../../ui/Icon";
import Pill from "../../ui/Pill";
import SectionHeader from "../../ui/SectionHeader";
import { cx } from "../../utils/cx";
import {
  SITE_URL,
  clip,
  httpUrl,
  novelPagePath,
  wikiEntryDescription,
  wikiEntryJsonLd,
  wikiEntryName,
  wikiEntryTitle,
  wikiHeading,
} from "../../utils/seo";
import { isIndexableWikiEntity } from "../../utils/wiki-pages";
import ArticleBody, { ENTRY_PROSE } from "./wiki/ArticleBody";
import EntryAttributes from "./wiki/EntryAttributes";
import EntryGallery from "./wiki/EntryGallery";
import EntryPicture from "./wiki/EntryPicture";
import EntryRelationships from "./wiki/EntryRelationships";
import { useWikiNovel } from "./wiki/useWikiNovel";
import { EntryLoadError, EntryNotFound, EntryPageSkeleton, WikiNovelNotFound } from "./wiki/WikiStates";
import {
  attributeRows,
  descriptionParagraphs,
  entryArticles,
  entryEditPath,
  entryPath,
  galleryImages,
  relationshipRows,
  sameId,
  sectionIconId,
  wikiBreadcrumbs,
  wikiPath,
} from "./wiki/wiki";

const isMissing = (error) => error?.status === 404 || error?.status === 400;

/**
 * Back to the wiki, at the end of the entry: a text link with the mirrored back arrow (a text button's look), whose label
 * (it names the novel) wraps on a phone instead of widening the page.
 */
const BackLink = ({ href, children }) => (
  <Anchor
    href={href}
    className="relative -ms-3 inline-flex min-h-12 max-w-full items-center gap-2 self-start rounded-input px-3 py-2 text-label-lg text-on-surface state-layer"
  >
    <Icon icon={ArrowLeft} size={20} mirror />
    <span className="min-w-0 break-words">{children}</span>
  </Anchor>
);

/** A section of the entry: its h2 (the section header's type and spacing), then its content. */
const EntrySection = ({ title, children }) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <SectionHeader id={headingId} title={title} />
      {children}
    </section>
  );
};

/**
 * One entry, loaded: the trail سرد › {novel} › موسوعة الرواية › {name}; its picture (144 centered on a phone, 240 at
 * the start from lg, sticky; the page's main image, eager) beside the header: the section, the h1 (the name), the role,
 * the short description and, for the novel's author, «تعديل المدخل» (the editor, Phase 5C). Then the attributes (a
 * definition list in a card), the description, the articles (the author's HTML, sanitised as before, in the text
 * type), the gallery (larger on a click or Enter) and the relationships (linked rows). An entry with nothing of that
 * says so. Without a picture the column is the text's alone, at most max-w-text (720) wide. Long words and addresses in
 * the author's text break rather than widen the page.
 */
const EntryView = ({ novelId, entityId, novel, entity, name }) => {
  const { t } = useTranslation();
  const paragraphs = descriptionParagraphs(entity.description);
  const attributes = attributeRows(entity.attributes);
  const articles = entryArticles(entity.articles);
  const gallery = galleryImages(entity.galleryImages);
  const relationships = relationshipRows(entity.relationships);
  const hasBody = paragraphs.length + attributes.length + articles.length + gallery.length + relationships.length > 0;
  const picture = String(entity.imageUrl ?? "").trim() || null;
  const section = String(entity.section ?? "").trim();
  const sectionIcon = ICON_COMPONENTS[sectionIconId({ name: section, icon: entity.icon })];
  const role = String(entity.role ?? "").trim();
  const summary = String(entity.shortDescription ?? "").trim();
  const isOwner = Boolean(entity.isOwner);
  const novelTitle = String(novel?.title ?? "").trim();

  return (
    <Container width="content" className="pt-6 lg:pt-8">
      <Breadcrumbs
        items={wikiBreadcrumbs({ novel, novelId, entry: name, home: t("wiki.home"), wiki: t("wiki.breadcrumb") })}
      />
      <div
        className={cx(
          "mt-6 flex flex-col gap-7 lg:mt-8",
          picture && "lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-x-10"
        )}
      >
        {picture && (
          <div className="flex justify-center lg:sticky lg:top-24">
            <div className="w-36 lg:w-60">
              <EntryPicture src={picture} alt={name} priority width={240} height={320} />
            </div>
          </div>
        )}

        <div className={cx("flex min-w-0 flex-col gap-7 lg:gap-8", !picture && "max-w-text")}>
          <header
            className={cx(
              "flex flex-col gap-3",
              picture ? "items-center text-center lg:items-start lg:text-start" : "items-start"
            )}
          >
            {section && (
              <Pill icon={sectionIcon} className="max-w-full">
                <span className="min-w-0 truncate">{section}</span>
              </Pill>
            )}
            <h1 className="max-w-full break-words text-headline-sm text-on-surface lg:text-headline-lg">{name}</h1>
            {role && (
              <p className="max-w-full break-words text-title-sm text-on-surface-variant">{t("wiki.entry.role", { role })}</p>
            )}
            {summary && <p className="max-w-full break-words text-body-lg text-on-surface-variant">{summary}</p>}
            {isOwner && (
              <Button
                href={entryEditPath(novelId, entityId)}
                variant="tonal"
                size="compact"
                icon={SquarePen}
                className="mt-1"
              >
                {t("wiki.entry.edit")}
              </Button>
            )}
          </header>

          {attributes.length > 0 && <EntryAttributes rows={attributes} />}

          {paragraphs.length > 0 && (
            <EntrySection title={t("wiki.entry.about")}>
              <div className={ENTRY_PROSE}>
                {paragraphs.map((paragraph, index) => (
                  <p key={index} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))}
              </div>
            </EntrySection>
          )}

          {articles.map((article) =>
            article.title ? (
              <EntrySection key={article.id} title={article.title}>
                <ArticleBody html={article.content} />
              </EntrySection>
            ) : (
              <ArticleBody key={article.id} html={article.content} titled={false} />
            )
          )}

          {gallery.length > 0 && (
            <EntrySection title={t("wiki.entry.gallery")}>
              <EntryGallery images={gallery} name={name} />
            </EntrySection>
          )}

          {relationships.length > 0 && (
            <EntrySection title={t("wiki.entry.relationships")}>
              <EntryRelationships novelId={novelId} rows={relationships} label={t("wiki.entry.relationships")} />
            </EntrySection>
          )}

          {!hasBody && (
            <div className="flex max-w-text items-start gap-3 rounded-card bg-surface-container p-4 lg:p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                <Icon icon={FileText} size={20} className="text-on-surface-variant" />
              </span>
              <span className="flex min-w-0 flex-col gap-1 pt-0.5">
                <span className="text-title-sm text-on-surface">{t("wiki.entry.thin")}</span>
                <span className="text-body-md text-on-surface-variant">
                  {isOwner ? t("wiki.entry.thinOwnerMessage") : t("wiki.entry.thinMessage")}
                </span>
              </span>
            </div>
          )}

          <BackLink href={wikiPath(novelId)}>
            {novelTitle ? t("wiki.back", { wiki: wikiHeading(novelTitle) }) : t("wiki.backNoNovel")}
          </BackLink>
        </div>
      </div>
    </Container>
  );
};

/**
 * A wiki entry (docs/design/page-inventory.md Phase 2B). The novel's name for the trail comes with the entry (or from
 * a novel the app already holds; useWikiNovel), never from a request of its own, which would count a novel view.
 * States: loading (a skeleton), the novel not found (when the API says so: noindex), the entry not found (or an entry
 * of another novel, as the SEO worker treats it: noindex), a failure (the reason and a retry), and the entry. The head
 * tags are as before the redesign (the canonical's ids in lower case, as the worker writes them).
 */
const EntityDetailsPage = () => {
  const { t } = useTranslation();
  const { novelId, entityId } = useParams();

  // API hook
  const { data: entityData, isLoading, error, refetch, isFetching } = useGetEntity(novelId, entityId);
  // The API finds an entry by its own id alone: one of another novel doesn't belong under this novel's address.
  const otherNovel = Boolean(entityData?.novelId) && !sameId(entityData.novelId, novelId);
  // The novel the entry's answer names (not when the entry is another novel's), else one already in the app.
  const { novel, missing: novelMissing } = useWikiNovel(novelId, otherNovel ? undefined : entityData);

  // Page meta, as the SEO worker renders this entry for crawlers: entries without real content are noindex. Once the
  // novel is known (useWikiNovel), the title, description and structured data are the worker's, which name the novel
  // (src/utils/seo.js; docs/seo/spa-followups.md §2); without it, as before.
  const entityName = wikiEntryName(entityData);
  const entryUrl = `${SITE_URL}${entryPath(novelId, entityId)}`;
  const picture = httpUrl(entityData?.imageUrl);
  const entityMeta =
    entityData && !otherNovel ? (
      <PageMeta
        title={novel?.title ? wikiEntryTitle(entityName, novel.title) : `${entityName} - موسوعة الرواية | سرد`}
        description={
          novel?.title
            ? wikiEntryDescription(entityData, entityName, novel.title)
            : clip(entityData.shortDescription || entityData.description || `${entityName} في موسوعة الرواية على سرد.`)
        }
        path={entryPath(novelId, entityId)}
        robots={isIndexableWikiEntity(entityData) ? undefined : "noindex, follow"}
        image={picture || undefined}
        type="article"
        jsonLd={
          novel?.title
            ? wikiEntryJsonLd({
                entity: entityData,
                name: entityName,
                novelTitle: novel.title,
                novelUrl: `${SITE_URL}${novelPagePath(novel.slug)}`,
                wikiUrl: `${SITE_URL}${wikiPath(novelId)}`,
                url: entryUrl,
                image: picture,
              })
            : undefined
        }
      />
    ) : (
      <PageMeta title="موسوعة الرواية | سرد" robots={error || otherNovel ? "noindex" : undefined} />
    );

  if (novelMissing) return <WikiNovelNotFound />;

  let body;
  if (isLoading) {
    body = <EntryPageSkeleton />;
  } else if (isMissing(error) || otherNovel || (!error && !entityData)) {
    body = <EntryNotFound wikiHref={wikiPath(novelId)} backLabel={t("wiki.backNoNovel")} />;
  } else if (error) {
    body = <EntryLoadError error={error} onRetry={() => refetch()} retrying={isFetching} />;
  } else {
    body = <EntryView novelId={novelId} entityId={entityId} novel={novel} entity={entityData} name={entityName} />;
  }

  return (
    <>
      {entityMeta}
      {body}
    </>
  );
};

export default EntityDetailsPage;
