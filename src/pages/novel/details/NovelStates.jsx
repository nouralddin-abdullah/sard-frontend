import { BookX, CircleAlert, Compass, House, RotateCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../ui/Button";
import Container from "../../../ui/Container";
import EmptyState from "../../../ui/EmptyState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { errorMessage, isOffline } from "../../../ui/error-message";

/**
 * The page while the novel loads (or while an old slug is looked up): the header's shapes where they will be (the
 * breadcrumbs, the cover 144/240, the title, the author, the stats and the main button), so the cover, the LCP image,
 * appears exactly where its placeholder was.
 */
export const NovelPageSkeleton = () => {
  const { t } = useTranslation();
  return (
    // At least a screen tall: the footer stays below the fold until the page arrives (it would jump down: CLS).
    <Container className="min-h-dvh pt-4 lg:pt-6">
      <SkeletonRegion label={t("novel.loading")}>
        <Skeleton variant="text" className="w-48 text-body-sm" />
        <div className="mt-6 flex flex-col items-center gap-7 lg:mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-x-10 xl:grid-cols-[15rem_minmax(0,1fr)_17.5rem]">
          <div className="flex w-full flex-col items-center gap-6">
            <Skeleton variant="cover" className="w-36 lg:w-60" />
            <Skeleton className="hidden h-12 w-full rounded-full lg:block" />
          </div>
          <div className="flex w-full flex-col items-center gap-3 lg:items-start">
            <Skeleton variant="text" className="w-3/5 text-headline-sm lg:text-headline-lg" />
            <Skeleton variant="text" className="w-32 text-body-sm" />
            <Skeleton variant="text" className="mt-4 w-full max-w-md text-title-sm" />
            <Skeleton className="mt-4 h-12 w-full rounded-full lg:hidden" />
            <Skeleton variant="text" lines={4} className="mt-6 w-full text-body-lg" />
          </div>
        </div>
      </SkeletonRegion>
    </Container>
  );
};

/** No novel by this address (and no renamed novel behind it): noindex, one h1, links home and to Discover. */
export const NovelNotFound = () => {
  const { t } = useTranslation();
  return (
    <Container className="pt-10">
      <PageMeta title={t("novel.notFound.metaTitle")} robots="noindex" />
      <EmptyState
        icon={BookX}
        titleAs="h1"
        title={t("novel.notFound.title")}
        description={t("novel.notFound.message")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button href="/" size="compact" icon={House}>
              {t("novel.notFound.home")}
            </Button>
            <Button href="/search" size="compact" variant="tonal" icon={Compass}>
              {t("novel.notFound.discover")}
            </Button>
          </div>
        }
      />
    </Container>
  );
};

/** The novel couldn't be loaded (the API failed, or no connection): the reason, a retry, noindex. */
export const NovelLoadError = ({ error, onRetry, retrying }) => {
  const { t } = useTranslation();
  return (
    <Container className="pt-10">
      <PageMeta title={t("novel.loadError.metaTitle")} robots="noindex" />
      <EmptyState
        role="alert"
        icon={isOffline(error) ? WifiOff : CircleAlert}
        titleAs="h1"
        title={t("novel.loadError.title")}
        description={errorMessage(error) ?? t("novel.loadError.message")}
        action={
          <Button variant="tonal" size="compact" icon={RotateCw} loading={retrying} onClick={onRetry}>
            {t("ui.retry")}
          </Button>
        }
      />
    </Container>
  );
};
