import { useId, useRef } from "react";
import { ChevronRight, Sparkles, Star, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import Anchor from "../../ui/Anchor";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import Icon from "../../ui/Icon";
import Pill from "../../ui/Pill";
import SectionHeader from "../../ui/SectionHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { COVER_SIZES } from "../../ui/novel/cover-sizes";
import NovelCover from "../../ui/novel/NovelCover";
import Shelf from "../../ui/novel/Shelf";
import CoverWash from "./CoverWash";

// One card and a peek of the next on a phone, about one and a half from sm, two from md, three from lg.
const CARD_WIDTH = "w-[84%] sm:w-[62%] md:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)]";
// The cards on the first screen load at once (three on a desktop); the rest when they come near.
const EAGER = 3;

const REASON_ICONS = { trending: TrendingUp, new: Sparkles, rising: TrendingUp, topRated: Star };

/**
 * One featured novel: a whole-card link (a big target for a thumb) with the cover, why it is featured, the title, the
 * author, the start of the synopsis and «ابدأ القراءة». Two title lines and three synopsis lines are always kept (four
 * from md), so every card and the skeleton are one height. Named by its title for screen readers, described by the
 * reason and the author.
 */
const FeaturedCard = ({ novel, reason, eager }) => {
  const { t } = useTranslation();
  const coverBox = useRef(null);
  const titleId = useId();
  const reasonId = useId();
  const authorId = useId();
  const author = novel.author?.displayName;
  return (
    <Anchor
      href={`/novel/${novel.slug}`}
      aria-labelledby={titleId}
      aria-describedby={author ? `${reasonId} ${authorId}` : reasonId}
      className="relative isolate flex h-full gap-3 overflow-hidden rounded-card bg-surface-container p-3 state-layer md:gap-4 md:p-4"
    >
      <CoverWash coverBox={coverBox} src={novel.coverImageUrl} />
      <span ref={coverBox} className="w-28 shrink-0 self-start md:w-32 lg:w-36">
        <NovelCover
          src={novel.coverImageUrl}
          title={novel.title}
          alt=""
          sizes={COVER_SIZES.featured}
          loading={eager ? "eager" : "lazy"}
          className="w-full"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <Pill variant={reason === "new" ? "new" : "neutral"} icon={REASON_ICONS[reason]}>
          <span id={reasonId}>{t(`home.featured.reason.${reason}`)}</span>
        </Pill>
        <span id={titleId} className="mt-2 line-clamp-2 min-h-[2lh] max-w-full break-words text-title-md text-on-surface">
          {novel.title}
        </span>
        <span id={authorId} className="mt-1 min-h-[1lh] max-w-full truncate text-body-sm text-on-surface-variant">
          {author && <bdi>{author}</bdi>}
        </span>
        <span
          dir="auto"
          className="mt-2 line-clamp-3 min-h-[3lh] text-body-sm text-on-surface-variant md:line-clamp-4 md:min-h-[4lh]"
        >
          {novel.summary}
        </span>
        <span className="mt-auto inline-flex items-center gap-1 pt-3 text-label-lg text-on-surface">
          {t("home.featured.start")}
          <Icon icon={ChevronRight} size={20} mirror />
        </span>
      </span>
    </Anchor>
  );
};

/** The rail while the lists load: three cards of the same size (the shelf's widths), so nothing moves. */
const FeaturedSkeleton = () => (
  <SkeletonRegion className="-mx-4 flex gap-3 overflow-hidden px-4 py-1 md:-mx-6 md:gap-4 md:px-6 lg:-mx-8 lg:px-8">
    {[0, 1, 2].map((index) => (
      <span key={index} className={`flex shrink-0 gap-3 rounded-card bg-surface-container p-3 md:gap-4 md:p-4 ${CARD_WIDTH}`}>
        <Skeleton variant="cover" className="w-28 shrink-0 self-start md:w-32 lg:w-36" />
        <span className="flex min-w-0 flex-1 flex-col">
          <Skeleton className="h-6 w-20 rounded-badge" />
          <Skeleton variant="text" lines={2} className="mt-2 text-title-md" />
          <Skeleton variant="text" className="mt-1 w-1/2 text-body-sm" />
          <Skeleton variant="text" lines={3} className="mt-2 text-body-sm md:hidden" />
          <Skeleton variant="text" lines={4} className="mt-2 hidden text-body-sm md:flex" />
          <Skeleton variant="text" className="mt-auto w-1/3 pt-3 text-label-lg" />
        </span>
      </span>
    ))}
  </SkeletonRegion>
);

/**
 * «مميزة اليوم» (the owner's change in Phase 1A-b, replacing the single «رواية الأسبوع المميزة»): the day's six featured
 * novels (home-composition.js: dailyFeatured) as a rail of cards: swiped on a phone, scrolled with the circle buttons
 * on a desktop (or with a mouse at any width), and every card reached with Tab. Nothing moves by itself (WCAG 2.2.2).
 * The heading stays while it loads, when it failed and when there is nothing to feature.
 */
const FeaturedToday = ({ featured, loading, error, onRetry }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const title = t("home.featured.title");

  if (featured.length) {
    return (
      <Shelf title={title} itemClassName={CARD_WIDTH}>
        {featured.map(({ novel, reason }, index) => (
          <FeaturedCard key={novel.id} novel={novel} reason={reason} eager={index < EAGER} />
        ))}
      </Shelf>
    );
  }
  let body;
  if (loading) body = <FeaturedSkeleton />;
  else if (error) body = <ErrorRetryPanel error={error} onRetry={onRetry} />;
  else body = <p className="rounded-card bg-surface-container p-4 text-body-md text-on-surface-variant">{t("home.featured.empty")}</p>;
  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={title} />
      {body}
    </section>
  );
};

export default FeaturedToday;
