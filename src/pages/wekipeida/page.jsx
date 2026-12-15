import { useState } from "react";
import { ArrowDown, BookMarked } from "lucide-react";
import { Helmet } from "react-helmet-async";
import AuthRequiredModal from "../../components/common/AuthRequiredModal";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import Icon from "../../ui/Icon";
import useMediaQuery, { REDUCED_MOTION } from "../../ui/useMediaQuery";
import { STUDIO_PATH } from "../../ui/layout/nav";
import { cx } from "../../utils/cx";
import { useWriterCta } from "../writers/useWriterCta";
import { CLOSING, HERO, META, STEPS } from "./content";

/**
 * A step's picture or video, in a framed card. Videos play muted on a loop (not under reduced motion), with controls, in
 * a 16:9 frame that crops a recording's black bands, as the old page did.
 */
const StepMedia = ({ media, label }) => {
  const reduced = useMediaQuery(REDUCED_MOTION);
  if (media.kind === "mask") {
    // White lettering made for the old brown page: drawn in the text colour through it, so it reads in both themes,
    // centred in its card.
    return (
      <div className="flex min-h-48 items-center justify-center rounded-card bg-surface-container p-6 lg:min-h-64 lg:p-10">
        <div
          role="img"
          aria-label={media.alt}
          className="w-full max-w-60 bg-on-surface lg:max-w-72"
          style={{
            aspectRatio: `${media.width} / ${media.height}`,
            maskImage: `url("${media.src}")`,
            WebkitMaskImage: `url("${media.src}")`,
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            maskPosition: "center",
            WebkitMaskPosition: "center",
          }}
        />
      </div>
    );
  }
  if (media.kind === "video") {
    return (
      <div className="relative overflow-hidden rounded-card bg-surface-container-highest image-frame">
        <video
          // Keyed so that turning reduced motion on or off starts the video, or leaves it still, from the beginning.
          key={reduced ? "still" : "playing"}
          src={media.src}
          width={media.width}
          height={media.height}
          autoPlay={!reduced}
          loop
          muted
          playsInline
          controls
          preload="metadata"
          aria-label={label}
          className="block aspect-video h-auto w-full object-cover"
        />
      </div>
    );
  }
  return (
    <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-card bg-surface-container-highest image-frame">
      <img
        src={media.src}
        alt={media.alt}
        width={media.width}
        height={media.height}
        loading="lazy"
        decoding="async"
        className="block h-auto w-full"
      />
    </div>
  );
};

/** One step of the guide: its number, its h2 and line in a card, beside its picture (alternating sides from md). */
const GuideStep = ({ step, index }) => {
  const titleId = `section-${index + 1}-title`;
  const flip = index % 2 === 1;
  return (
    <li>
      <section
        id={`section-${index + 1}`}
        aria-labelledby={titleId}
        className="grid scroll-mt-20 items-center gap-6 md:grid-cols-2 md:gap-10 lg:scroll-mt-24 lg:gap-16"
      >
        <div className={cx("flex flex-col gap-2", flip && "md:order-2")}>
          <span aria-hidden="true" className="text-title-lg font-extrabold text-on-surface-variant tabular-nums">
            {step.number}
          </span>
          <h2 id={titleId} className="text-title-lg text-on-surface lg:text-headline-sm">
            {step.title}
          </h2>
          <p className="max-w-text text-body-lg text-on-surface-variant">{step.text}</p>
        </div>
        <div className={cx("min-w-0", flip && "md:order-1")}>
          <StepMedia media={step.media} label={step.title} />
        </div>
      </section>
    </li>
  );
};

/**
 * The wiki guide (/metwekpeida; docs/design/page-inventory.md Phase 6B): on the standard layout and the tokens (no
 * longer its own full-screen scroll-snap box, its Markazi type, copper and brown). The hero (the h1 «مرحباً بك في
 * ويكبيديا سرد», its line, «ابدأ الدليل» down to the first step), the four steps with their pictures and videos, and «أنت
 * جاهز الآن» (now an h2: one h1 per page) with «ابدأ استكشاف ويكبيديا»: a link to the writer studio, which asks a
 * guest to sign in first, as before, and brings her to the studio once she has. The head tags are as before, plus
 * `noindex, follow`.
 */
const WekipeidaTutorial = () => {
  const [signInOpen, setSignInOpen] = useState(false);
  const cta = useWriterCta();
  const startStudio = (event) => {
    if (!cta.guest) return;
    event.preventDefault();
    setSignInOpen(true);
  };

  return (
    <>
      {/* noindex, follow: as public/_headers says for /metwekpeida (docs/seo/indexing-decisions.md). */}
      <Helmet>
        <title>{META.title}</title>
        <meta name="description" content={META.description} />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href={META.canonical} />
      </Helmet>
      <div className="flex flex-col gap-14 pt-6 lg:gap-20 lg:pt-12">
        <Container as="section" aria-labelledby="guide-title" className="flex flex-col items-center gap-4 text-center">
          <p className="inline-flex items-center gap-2 text-label-lg text-on-surface-variant">
            <Icon icon={BookMarked} size={20} />
            {HERO.label}
          </p>
          <h1 id="guide-title" className="text-headline-lg text-on-surface lg:text-display-sm">
            {HERO.title}
          </h1>
          <p className="max-w-text text-body-lg text-on-surface-variant">{HERO.lead}</p>
          <Button href="#section-1" variant="tonal" trailingIcon={ArrowDown} className="mt-2">
            {HERO.start}
          </Button>
        </Container>

        <Container>
          <ol className="flex flex-col gap-14 lg:gap-20">
            {STEPS.map((step, index) => (
              <GuideStep key={step.number} step={step} index={index} />
            ))}
          </ol>
        </Container>

        <Container as="section" aria-labelledby="guide-ready">
          <div className="flex flex-col items-center gap-4 rounded-sheet bg-surface-container px-4 py-8 text-center md:px-8 lg:py-12">
            <span className="flex size-14 items-center justify-center rounded-full bg-surface-container-high">
              <Icon icon={BookMarked} size={28} className="text-on-surface" />
            </span>
            <h2 id="guide-ready" className="text-title-lg text-on-surface lg:text-headline-sm">
              {CLOSING.title}
            </h2>
            <Button href={STUDIO_PATH} onClick={startStudio} className="w-full sm:w-auto">
              {CLOSING.cta}
            </Button>
          </div>
        </Container>
      </div>
      <AuthRequiredModal
        isOpen={signInOpen}
        onClose={() => setSignInOpen(false)}
        action={CLOSING.signIn}
        returnTo={STUDIO_PATH}
      />
    </>
  );
};

export default WekipeidaTutorial;
