import { LogIn, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../ui/Button";
import Container from "../../../ui/Container";
import EmptyState from "../../../ui/EmptyState";
import ErrorState from "../../../ui/ErrorState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { LOGIN_PATH } from "../../../ui/layout/nav";
import { rememberReturnPath } from "../../../utils/return-path";
import { wikiPath } from "../wiki/wiki";

/** The editor while the entry loads: the trail, the heading, then the details form's shape. One h1, for screen readers. */
export const EditorSkeleton = () => {
  const { t } = useTranslation();
  return (
    <Container width="content" className="flex flex-col gap-6 pt-6 lg:pt-8">
      <h1 className="sr-only">{t("wikiEditor.loadingTitle")}</h1>
      <SkeletonRegion label={t("wikiEditor.loading")} className="flex flex-col gap-6">
        <Skeleton variant="text" className="w-64 text-body-sm" />
        <span className="flex flex-col gap-2">
          <Skeleton className="h-6 w-20 rounded-badge" />
          <Skeleton variant="text" className="w-1/2 text-headline-sm lg:text-headline-md" />
        </span>
        <span className="flex flex-col gap-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
          <Skeleton className="aspect-[3/4] w-24 rounded-input sm:w-32 lg:w-60" />
          <span className="flex flex-col gap-5">
            <Skeleton className="h-14 rounded-input" />
            <Skeleton className="h-14 rounded-input" />
            <Skeleton className="h-14 rounded-input" />
            <Skeleton className="h-30 rounded-input" />
          </span>
        </span>
      </SkeletonRegion>
    </Container>
  );
};

/**
 * No editor here: the entry doesn't exist (or belongs to another novel, or is a section's row), or she isn't the
 * novel's author. The same words either way (the page is the author's only, and says nothing more to anyone else),
 * noindex, one h1, back to the wiki.
 */
export const EditorNotFound = ({ novelId }) => {
  const { t } = useTranslation();
  return (
    <Container className="pt-10">
      <PageMeta title={t("wikiEditor.notFound.metaTitle")} robots="noindex" />
      <EmptyState
        icon={SearchX}
        titleAs="h1"
        title={t("wikiEditor.notFound.title")}
        description={t("wikiEditor.notFound.message")}
        action={
          <Button href={wikiPath(novelId)} size="compact">
            {t("wikiEditor.notFound.back")}
          </Button>
        }
      />
    </Container>
  );
};

/** Her session ended (the token is no longer accepted): sign in again and come back here. */
export const EditorSignIn = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <Container className="pt-10">
      <EmptyState
        icon={LogIn}
        titleAs="h1"
        title={t("wikiEditor.signIn.title")}
        description={t("wikiEditor.signIn.message")}
        action={
          <Button href={LOGIN_PATH} size="compact" icon={LogIn} mirror onClick={() => rememberReturnPath(pathname)}>
            {t("wikiEditor.signIn.button")}
          </Button>
        }
      />
    </Container>
  );
};

/** The entry couldn't be loaded: the reason and a retry, one h1 (for screen readers). */
export const EditorLoadError = ({ query }) => {
  const { t } = useTranslation();
  return (
    <Container width="content" className="pt-6 lg:pt-8">
      <h1 className="sr-only">{t("wikiEditor.loadingTitle")}</h1>
      <ErrorState
        error={query.error}
        message={t("wikiEditor.loadError")}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    </Container>
  );
};
