import { useEffect, useId, useRef, useState } from "react";
import { BookmarkPlus, BookOpen, Eye, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import ErrorRetryPanel from "../../ui/ErrorRetryPanel";
import IconButton from "../../ui/IconButton";
import SectionHeader from "../../ui/SectionHeader";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { formatCompact, formatScore } from "../../ui/format";
import AuthorLine from "../../ui/novel/AuthorLine";
import NovelCover from "../../ui/novel/NovelCover";
import Stat from "../../ui/novel/Stat";
import { HERO_COVER_SIZES } from "./hero-preload";

const novelPath = (novel) => `/novel/${novel.slug}`;

/**
 * The cover's colours as a faint wash behind the card (docs/design/page-inventory.md Phase 1A: «a blurred cover
 * backdrop»). Drawn from the cover's own <img> onto a tiny canvas once it has loaded, then scaled up and blurred: no
 * second download, and a canvas is never an LCP candidate, so the cover stays the page's largest image. At 12% the
 * text keeps its contrast over any cover (a white cover on dark or a black one on light still leaves 4.5:1 for
 * on-surface-variant).
 */
const CoverWash = ({ coverBox, src }) => {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const image = coverBox.current?.querySelector("img");
    const target = canvas.current;
    if (!image || !target) return undefined;
    const draw = () => {
      try {
        target.getContext("2d")?.drawImage(image, 0, 0, target.width, target.height);
        setReady(true);
      } catch {
        // No canvas: the card stays on its plain tone.
      }
    };
    if (image.complete && image.naturalWidth > 0) draw();
    else image.addEventListener("load", draw, { once: true });
    return () => image.removeEventListener("load", draw);
  }, [coverBox, src]);

  // The canvas reaches 96px past the card on every side, so the blur's soft edges fall outside it (the card clips).
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -inset-24 -z-10">
      <canvas
        ref={canvas}
        width={8}
        height={12}
        className={cx(
          "size-full blur-2xl transition-opacity duration-150 ease-out-cubic",
          ready ? "opacity-12" : "opacity-0"
        )}
      />
    </div>
  );
};

const Actions = ({ novel, onAddToList, onPrepareAddToList, className }) => {
  const { t } = useTranslation();
  return (
    <div className={cx("flex items-center gap-3", className)}>
      <Button href={novelPath(novel)} icon={BookOpen} className="flex-1 md:flex-none">
        {t("home.featured.start")}
      </Button>
      <IconButton
        icon={BookmarkPlus}
        variant="circle"
        label={t("home.featured.addToList")}
        onClick={() => onAddToList(novel)}
        onPointerEnter={onPrepareAddToList}
        onFocus={onPrepareAddToList}
      />
    </div>
  );
};

// Phones: the cover centred over the text, as the novel page's header (and the cover stays the largest image on the
// first screen). From md: the cover at the start and the text beside it; 240 wide from lg.
const CARD = "flex flex-col items-center gap-4 p-4 text-center md:flex-row md:items-stretch md:gap-6 md:text-start lg:gap-8 lg:p-5";
const COVER = "w-36 shrink-0 md:self-start lg:w-60";
const TEXT = "flex w-full min-w-0 flex-1 flex-col items-center md:items-start";

const HeroCard = ({ novel, onAddToList, onPrepareAddToList }) => {
  const { t } = useTranslation();
  const coverBox = useRef(null);
  const href = novelPath(novel);
  const views = Number(novel.totalViews) || 0;
  const score = Number(novel.totalAverageScore) || 0;
  const author = novel.author ?? {};

  return (
    <article className="relative isolate overflow-hidden rounded-card bg-surface-container">
      <CoverWash coverBox={coverBox} src={novel.coverImageUrl} />
      <div className={CARD}>
        {/* The title is the link for keyboards and screen readers; the cover is one more target for a pointer. */}
        <Anchor
          ref={coverBox}
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className={cx("group relative rounded-cover", COVER)}
        >
          <NovelCover src={novel.coverImageUrl} title={novel.title} alt="" sizes={HERO_COVER_SIZES} priority className="w-full">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-on-surface opacity-0 transition-opacity duration-150 ease-out-cubic group-hover:opacity-8"
            />
          </NovelCover>
        </Anchor>
        <div className={TEXT}>
          <h3 className="line-clamp-2 text-title-lg text-on-surface lg:text-headline-md">
            <Anchor href={href} className="relative rounded-badge hit-target hover:underline">
              {novel.title}
            </Anchor>
          </h3>
          {author.displayName && (
            <AuthorLine
              name={author.displayName}
              username={author.userName}
              avatarUrl={author.profilePhoto}
              className="mt-2 max-w-full"
            />
          )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 md:justify-start">
            <Stat
              icon={Eye}
              value={formatCompact(views)}
              label={t("ui.novel.views", { count: views, formatted: formatCompact(views) })}
            />
            {score > 0 && (
              <Stat icon={Star} value={formatScore(score)} label={t("ui.rating.label", { score: formatScore(score) })} />
            )}
          </div>
          {novel.summary && (
            <p
              dir="auto"
              className="mt-3 line-clamp-2 max-w-text text-body-md text-on-surface-variant lg:line-clamp-3 lg:text-body-lg"
            >
              {novel.summary}
            </p>
          )}
          <Actions
            novel={novel}
            onAddToList={onAddToList}
            onPrepareAddToList={onPrepareAddToList}
            className="mt-5 w-full md:mt-auto md:w-auto md:pt-5"
          />
        </div>
      </div>
    </article>
  );
};

/** The featured card while the trending list loads: the same box (cover, text lines, buttons), so nothing moves. */
const HeroSkeleton = () => (
  <SkeletonRegion className="block rounded-card bg-surface-container">
    <span className={CARD}>
      <Skeleton variant="cover" className={COVER} />
      <span className={TEXT}>
        <Skeleton variant="text" className="w-3/5 text-title-lg lg:text-headline-md" />
        <Skeleton variant="text" className="mt-2 w-1/3 text-body-sm" />
        <Skeleton variant="text" className="mt-2 w-1/4 text-label-md" />
        <Skeleton variant="text" lines={2} className="mt-3 w-full max-w-text text-body-md lg:text-body-lg" />
        <span className="mt-5 flex w-full items-center gap-3 md:mt-auto md:w-auto md:pt-5">
          <Skeleton className="h-12 flex-1 rounded-full md:w-40 md:flex-none" />
          <Skeleton variant="avatar" className="size-11 shrink-0" />
        </span>
      </span>
    </span>
  </SkeletonRegion>
);

/**
 * «رواية الأسبوع المميزة» (docs/design/page-inventory.md Phase 1A, D18): the first section, a static card for the week's
 * top trending novel. No rotation (WCAG 2.2.2); the rest of the week's top novels follow in «مختارات لك» and
 * «الأكثر رواجًا». The cover is the page's LCP image: eager, fetchpriority high, its 2:3 box fixed (and preloaded by
 * main.jsx). The heading stays even when there is nothing to feature (tests/root-home-routing.build.spec.js).
 */
const FeaturedHero = ({ novel, loading, error, onRetry, onAddToList, onPrepareAddToList }) => {
  const { t } = useTranslation();
  const headingId = useId();
  let body;
  if (novel) body = <HeroCard novel={novel} onAddToList={onAddToList} onPrepareAddToList={onPrepareAddToList} />;
  else if (loading) body = <HeroSkeleton />;
  else if (error) body = <ErrorRetryPanel error={error} onRetry={onRetry} />;
  else body = <p className="rounded-card bg-surface-container p-4 text-body-md text-on-surface-variant">{t("home.featured.empty")}</p>;

  return (
    <section aria-labelledby={headingId}>
      <SectionHeader id={headingId} title={t("home.featured.title")} />
      {body}
    </section>
  );
};

export default FeaturedHero;
