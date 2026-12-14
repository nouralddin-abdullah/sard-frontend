import { BookOpen, BookX, CircleAlert, House, RotateCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageMeta from "../../../components/common/PageMeta";
import Button from "../../../ui/Button";
import EmptyState from "../../../ui/EmptyState";
import Skeleton from "../../../ui/Skeleton";
import SkeletonRegion from "../../../ui/SkeletonRegion";
import { errorMessage, isOffline } from "../../../ui/error-message";
import { novelHref } from "./reader";

/**
 * The reader while the chapter loads: the top bar's slot (56, where the bar will be, so nothing moves when it comes),
 * then the title and the first paragraphs' shapes at the reading size, in the reading column.
 */
export const ReaderSkeleton = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh">
      <div className="sticky top-0 h-14" aria-hidden="true" />
      <SkeletonRegion label={t("reader.loading")} className="mx-auto w-full max-w-reader px-5 pt-6 lg:pt-10">
        <Skeleton variant="text" className="sard-reading-title w-3/4" />
        <div className="mt-6 flex flex-col gap-6">
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} variant="text" lines={3} className="sard-reading" />
          ))}
        </div>
      </SkeletonRegion>
    </div>
  );
};

/** The way back: the novel's page when the novel is known, and the home. */
const WayBack = ({ novel }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {novel?.slug && (
        <Button href={novelHref(novel.slug)} size="compact" icon={BookOpen}>
          {t("reader.toNovel")}
        </Button>
      )}
      <Button href="/" size="compact" variant={novel?.slug ? "tonal" : "primary"} icon={House}>
        {t("reader.home")}
      </Button>
    </div>
  );
};

/**
 * No chapter at this address (or no novel, after the renamed-novel look-up; an id that can't be a chapter's): one h1,
 * noindex, the way back (docs/seo/spa-followups.md §1a; the worker answers crawlers with a 404).
 */
export const ChapterNotFound = ({ novel }) => {
  const { t } = useTranslation();
  return (
    <div className="mx-auto w-full max-w-content px-4 pt-16">
      <PageMeta title={t("reader.notFound.metaTitle")} robots="noindex" />
      <EmptyState
        icon={BookX}
        titleAs="h1"
        title={t("reader.notFound.title")}
        description={t("reader.notFound.message")}
        action={<WayBack novel={novel} />}
      />
    </div>
  );
};

/** The chapter couldn't be loaded (the API failed, or no connection): the reason, a retry, noindex, one h1. */
export const ChapterLoadError = ({ error, onRetry, retrying, novel }) => {
  const { t } = useTranslation();
  return (
    <div className="mx-auto w-full max-w-content px-4 pt-16">
      <PageMeta title={t("reader.loadError.metaTitle")} robots="noindex" />
      <EmptyState
        role="alert"
        icon={isOffline(error) ? WifiOff : CircleAlert}
        titleAs="h1"
        title={t("reader.loadError.title")}
        description={errorMessage(error) ?? t("reader.loadError.message")}
        action={
          <div className="flex flex-col items-center gap-3">
            <Button variant="tonal" size="compact" icon={RotateCw} loading={retrying} onClick={onRetry}>
              {t("ui.retry")}
            </Button>
            {novel?.slug && (
              <Button variant="text" size="compact" href={novelHref(novel.slug)}>
                {t("reader.toNovel")}
              </Button>
            )}
          </div>
        }
      />
    </div>
  );
};
