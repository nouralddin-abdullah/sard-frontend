import { useRef } from "react";
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Library,
  Quote,
  Share,
  Smartphone,
  SquarePlus,
  WifiOff,
} from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { ANDROID_BETA_PAGE as PAGE } from "../../content/android-beta-page";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import Icon from "../../ui/Icon";
import IconButton from "../../ui/IconButton";
import { formatNumber } from "../../ui/format";
import { scrollBehavior } from "../../ui/useMediaQuery";
import { edgeFade, useScrollEdges } from "../../ui/useScrollEdges";
import { ANDROID_PLAY_LINK_LABEL, ANDROID_PLAY_URL } from "../../utils/android-beta";
import { cx } from "../../utils/cx";
import { pageBreadcrumbJsonLd } from "../../utils/seo";

// The Android app's production download page. Its texts and pictures come from content/android-beta-page, which the
// SEO worker renders for crawlers too (all but the iPhone section, for now).

const FEATURE_ICONS = {
  reading: BookOpen,
  offline: WifiOff,
  widget: Smartphone,
  quotes: Quote,
  notifications: Bell,
  library: Library,
};
const STEP_ICONS = { open: Compass, share: Share, add: SquarePlus };

// The hero picture fills the content column (960, less the gutters) from lg, the screen less the gutters from sm, and
// on a phone the whole screen width cut to 4:3 around the middle phones, so the 16:9 picture is drawn a third wider.
const HERO_SIZES =
  "(min-width: 1024px) 896px, (min-width: 768px) calc(100vw - 48px), (min-width: 640px) calc(100vw - 32px), 134vw";
// The screenshots are 240px wide from md and 62% of a phone's width (260 at most). The row scrolls in the content
// column and, on a phone, to the screen's edges.
const SHOT_SIZES = "(min-width: 768px) 240px, min(62vw, 260px)";

const SECTION_TITLE = "text-title-lg text-on-surface lg:text-headline-sm";

/** The Google Play link: a real link that opens a new tab, named for what it does. */
const PlayButton = ({ children, className }) => (
  <Button
    href={ANDROID_PLAY_URL}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={ANDROID_PLAY_LINK_LABEL}
    icon={Download}
    className={className}
  >
    {children}
  </Button>
);

/**
 * A section of the page: its h2 (and anything at the end of its row), then the content, in the content column. Named by
 * its h2 (a region), unless `unnamed`: the gallery's own scroller is the region «صور من التطبيق».
 */
const Section = ({ id, titleId, title, actions, unnamed = false, className, children }) => (
  <section id={id} aria-labelledby={unnamed ? undefined : titleId} className={cx("scroll-mt-4", className)}>
    <Container width="content" className="mb-5 flex min-h-11 items-center justify-between gap-4 lg:mb-6">
      <h2 id={titleId} className={SECTION_TITLE}>
        {title}
      </h2>
      {actions}
    </Container>
    {children}
  </section>
);

/**
 * The six screenshots side by side (docs/design/page-inventory.md Phase 6A keeps the region «صور من التطبيق», its
 * figures and sizes). On a phone they are swiped (each stops at the start); from md the arrows move them too, and turn
 * off at either end. The edge with more to see fades. scrollLeft is 0 at the start and grows negative right-to-left.
 */
const Gallery = () => {
  const { gallery } = PAGE;
  const box = useRef(null);
  const edges = useScrollEdges(box);
  const fade = edgeFade(edges);

  /** Moves most of a screen's width towards the end (1) or the start (-1); at once for readers who want less motion. */
  const move = (towardsEnd) => {
    const element = box.current;
    const rtl = getComputedStyle(element).direction === "rtl";
    element.scrollBy({ left: towardsEnd * (rtl ? -1 : 1) * element.clientWidth * 0.8, behavior: scrollBehavior() });
  };

  // Always drawn from md (no layout change when the row is measured), each off at its end.
  const arrows = (
    <div className="hidden items-center gap-2 md:flex">
      <IconButton icon={ChevronLeft} mirror variant="circle" label="الصور السابقة" disabled={!edges.start} onClick={() => move(-1)} />
      <IconButton icon={ChevronRight} mirror variant="circle" label="الصور التالية" disabled={!edges.end} onClick={() => move(1)} />
    </div>
  );

  return (
    <Section titleId="android-gallery" title={gallery.heading} actions={arrows} unnamed>
      <div className="mx-auto max-w-content">
        <div
          ref={box}
          role="region"
          aria-labelledby="android-gallery"
          tabIndex={0}
          style={fade.style}
          className={cx(
            "overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-px-4 scrollbar-none md:scroll-px-6 lg:scroll-px-8",
            fade.className
          )}
        >
          <ul className="flex w-max gap-4 px-4 pb-2 md:px-6 lg:px-8">
            {gallery.shots.map((shot) => (
              <li key={shot.key} className="w-[62vw] max-w-[260px] shrink-0 snap-start md:w-[240px]">
                <figure>
                  <span className="relative block overflow-hidden rounded-card bg-surface-container image-frame">
                    <img
                      src={shot.src}
                      srcSet={shot.srcSet}
                      sizes={SHOT_SIZES}
                      width={shot.width}
                      height={shot.height}
                      loading="lazy"
                      decoding="async"
                      alt={gallery.alt(shot)}
                      className="block h-auto w-full"
                    />
                  </span>
                  <figcaption className="mt-3 text-center text-body-sm text-on-surface-variant">{shot.caption}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
};

/**
 * «تستخدم آيفون؟»: the app is Android-only, so the honest way for an iPhone is the website, added to the home screen:
 * what that gives, three steps in Safari (with the icons Safari shows), and the way in. No iPhone app or date promised.
 */
const IphoneSection = () => {
  const { iphone } = PAGE;
  return (
    <section id={iphone.id} aria-labelledby="android-iphone" className="scroll-mt-4">
      <Container width="content">
        {/* Phones: what, the steps, the way in. From lg: what and the way in at the start, the steps beside them. */}
        <div className="grid gap-5 rounded-card bg-surface-container p-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:p-8">
          <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-1">
            <h2 id="android-iphone" className={SECTION_TITLE}>
              {iphone.heading}
            </h2>
            <p className="text-body-lg text-on-surface-variant">{iphone.text}</p>
          </div>
          <ol className="flex flex-col gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            {iphone.steps.map((step, index) => (
              <li key={step.key} className="flex items-center gap-3 rounded-card bg-surface-container-high p-4">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-title-md text-on-surface tabular-nums"
                >
                  {formatNumber(index + 1)}
                </span>
                <p className="min-w-0 flex-1 text-body-md text-on-surface">{step.text}</p>
                <Icon icon={STEP_ICONS[step.key]} size={24} className="text-on-surface-variant" />
              </li>
            ))}
          </ol>
          <div className="lg:col-start-1 lg:row-start-2">
            <Button href="/" icon={BookOpen}>
              {iphone.cta}
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
};

/**
 * The Android app's page (/android; docs/design/page-inventory.md Phase 6A): the promise and Google Play, the app in
 * pictures, what is in it, the download, the way for iPhone visitors, and the owner's questions. Every asserted text,
 * link and picture size is kept (tests/android-beta*.spec.js).
 *
 * The hero picture keeps its box before it loads at every width (4:3 on phones, 16:9 from sm): the desktop rule used
 * to be `aspect-auto h-auto`, which dropped the ratio the width and height attributes give, so the picture took no room
 * until it arrived and then pushed the page down (desktop CLS 0.16 in the 2026-12-13 report).
 */
const AndroidBetaPage = () => {
  const { hero, features, download, faq, iphone } = PAGE;

  return (
    <>
      <PageMeta
        title={PAGE.title}
        description={PAGE.description}
        path={PAGE.path}
        image={PAGE.shareImage.url}
        jsonLd={pageBreadcrumbJsonLd(PAGE.name, PAGE.path)}
      />
      <div className="flex flex-col gap-14 lg:gap-20">
        <section aria-labelledby="android-title" className="pt-8 lg:pt-14">
          <Container width="content" className="flex flex-col items-center text-center">
            <h1 id="android-title" className="text-headline-lg text-on-surface lg:text-display-sm">
              {hero.title}
            </h1>
            <p className="mt-3 max-w-text text-body-lg text-on-surface-variant">{hero.text}</p>
            <PlayButton className="mt-6">{hero.cta}</PlayButton>
            <Button href={`#${iphone.id}`} variant="text" size="compact" trailingIcon={ChevronDown} className="mt-2">
              {iphone.heroLink}
            </Button>
            <img
              src={hero.image.src}
              srcSet={hero.image.srcSet}
              sizes={HERO_SIZES}
              width={hero.image.width}
              height={hero.image.height}
              fetchPriority="high"
              alt={hero.image.alt}
              className="-mx-4 mt-8 aspect-[4/3] w-[calc(100%+2rem)] max-w-none bg-surface-container object-cover sm:mx-0 sm:aspect-video sm:w-full sm:max-w-full sm:rounded-sheet lg:mt-12"
            />
          </Container>
        </section>

        <Section titleId="android-features" title={features.heading}>
          <Container width="content">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
              {features.items.map((item) => (
                <li key={item.key} className="flex items-start gap-3 rounded-card bg-surface-container p-4 lg:p-5">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-container-high">
                    <Icon icon={FEATURE_ICONS[item.key]} size={24} className="text-on-surface" />
                  </span>
                  <p className="min-w-0 self-center text-body-md text-on-surface">{item.text}</p>
                </li>
              ))}
            </ul>
          </Container>
        </Section>

        <Gallery />

        <section id={download.id} aria-labelledby="android-download" className="scroll-mt-4">
          <Container width="content">
            <div className="flex flex-col items-start gap-3 rounded-card bg-surface-container p-5 lg:p-8">
              <h2 id="android-download" className={SECTION_TITLE}>
                {download.heading}
              </h2>
              <p className="max-w-text text-body-lg text-on-surface-variant">{download.text}</p>
              <PlayButton className="mt-3">{download.cta}</PlayButton>
            </div>
          </Container>
        </section>

        <IphoneSection />

        <Section titleId="android-faq" title={faq.heading}>
          <Container width="content">
            <div className="divide-y divide-outline-variant rounded-card bg-surface-container">
              {faq.items.map((item) => (
                <div key={item.question} className="p-4 lg:p-5">
                  <h3 className="text-title-sm text-on-surface">{item.question}</h3>
                  <p className="mt-1 text-body-md text-on-surface-variant">{item.answer}</p>
                </div>
              ))}
            </div>
          </Container>
        </Section>
      </div>
    </>
  );
};

export default AndroidBetaPage;
