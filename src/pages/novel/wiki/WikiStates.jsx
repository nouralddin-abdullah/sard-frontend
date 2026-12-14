import { BookX, CircleAlert, Compass, House, RotateCw, SearchX, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../ui/Button";
import Container from "../../../ui/Container";
import EmptyState from "../../../ui/EmptyState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { errorMessage, isOffline } from "../../../ui/error-message";
import { cx } from "../../../utils/cx";

/** The wiki's grid of entries: 2 columns, 3 from sm, 4 from md, 5 from lg, 6 from xl. */
export const ENTRY_GRID =
  "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5 xl:grid-cols-6 xl:gap-x-5";

/** Entry cards while they load: the picture (3:4), the name and a line. */
export const EntryGridSkeleton = ({ count = 10, label }) => (
  <SkeletonRegion label={label} className={ENTRY_GRID}>
    {Array.from({ length: count }, (_, index) => (
      <span key={index} className="flex flex-col gap-2">
        <Skeleton className="aspect-[3/4] w-full rounded-input" />
        <span className="flex flex-col">
          <Skeleton variant="text" className="w-3/4 text-title-sm" />
          <Skeleton variant="text" className="w-1/2 text-body-sm" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/**
 * The wiki while its sections (and the novel, for the trail) load: the trail, the h1 and its line, the section chips
 * and the grid, where they will be. At least a screen tall, so the footer doesn't jump.
 */
export const WikiPageSkeleton = () => {
  const { t } = useTranslation();
  return (
    <Container className="min-h-dvh pt-4 lg:pt-6">
      <SkeletonRegion label={t("wiki.loading")} className="flex flex-col gap-6 lg:gap-8">
        <span className="flex flex-col gap-3">
          <Skeleton variant="text" className="w-56 text-body-sm" />
          <Skeleton variant="text" className="w-48 text-headline-sm lg:text-headline-md" />
          <Skeleton variant="text" className="w-full max-w-text text-body-lg" />
        </span>
        <span className="flex gap-2">
          {["w-24", "w-20", "w-28"].map((width) => (
            <Skeleton key={width} className={cx("h-8 rounded-full", width)} />
          ))}
        </span>
        <EntryGridSkeleton />
      </SkeletonRegion>
    </Container>
  );
};

/** An entry while it loads: the trail, the picture (144, 240 from lg) and the heading's lines. */
export const EntryPageSkeleton = () => {
  const { t } = useTranslation();
  return (
    <Container width="content" className="min-h-dvh pt-4 lg:pt-6">
      <SkeletonRegion label={t("wiki.entry.loading")}>
        <Skeleton variant="text" className="w-64 text-body-sm" />
        <div className="mt-6 flex flex-col items-center gap-7 lg:mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-x-10">
          <Skeleton className="aspect-[3/4] w-36 rounded-input lg:w-60" />
          <div className="flex w-full flex-col items-center gap-3 lg:items-start">
            <Skeleton className="h-6 w-20 rounded-badge" />
            <Skeleton variant="text" className="w-1/2 text-headline-sm lg:text-headline-lg" />
            <Skeleton variant="text" lines={2} className="w-full max-w-text text-body-lg" />
            <Skeleton className="mt-4 h-40 w-full" />
          </div>
        </div>
      </SkeletonRegion>
    </Container>
  );
};

/** No such novel (deleted, a draft, or not an id): noindex, one h1, links home and to Discover. */
export const WikiNovelNotFound = () => {
  const { t } = useTranslation();
  return (
    <Container className="pt-10">
      <PageMeta title={t("wiki.notFound.metaTitle")} robots="noindex" />
      <EmptyState
        icon={BookX}
        titleAs="h1"
        title={t("wiki.notFound.title")}
        description={t("wiki.notFound.message")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button href="/" size="compact" icon={House}>
              {t("wiki.notFound.home")}
            </Button>
            <Button href="/search" size="compact" variant="tonal" icon={Compass}>
              {t("wiki.notFound.discover")}
            </Button>
          </div>
        }
      />
    </Container>
  );
};

/** No such entry in this wiki (the page's meta says noindex): one h1, back to the wiki. */
export const EntryNotFound = ({ wikiHref, backLabel }) => {
  const { t } = useTranslation();
  return (
    <Container className="pt-10">
      <EmptyState
        icon={SearchX}
        titleAs="h1"
        title={t("wiki.entry.notFound")}
        description={t("wiki.entry.notFoundMessage")}
        action={
          <Button href={wikiHref} size="compact">
            {backLabel}
          </Button>
        }
      />
    </Container>
  );
};

/** The entry couldn't be loaded (the API failed, or no connection): the reason and a retry, one h1. */
export const EntryLoadError = ({ error, onRetry, retrying }) => {
  const { t } = useTranslation();
  return (
    <Container className="pt-10">
      <EmptyState
        role="alert"
        icon={isOffline(error) ? WifiOff : CircleAlert}
        titleAs="h1"
        title={t("wiki.entry.loadError")}
        description={errorMessage(error) ?? undefined}
        action={
          <Button variant="tonal" size="compact" icon={RotateCw} loading={retrying} onClick={onRetry}>
            {t("ui.retry")}
          </Button>
        }
      />
    </Container>
  );
};
