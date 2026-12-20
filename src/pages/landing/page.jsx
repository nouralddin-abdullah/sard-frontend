import { Fragment } from "react";
import { BookOpen, UserPlus } from "lucide-react";
import Cookies from "js-cookie";
import PageMeta from "../../components/common/PageMeta";
import { SOCIAL_LINK_REL, SOCIAL_LINK_TARGET, socialFollowLine } from "../../constants/social";
import { TOKEN_KEY } from "../../constants/token-key";
import { useGetRankings } from "../../hooks/novel/useGetRankings";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Anchor from "../../ui/Anchor";
import Button from "../../ui/Button";
import Container from "../../ui/Container";
import SectionHeader from "../../ui/SectionHeader";
import { LANDING_DESCRIPTION, SITE_TITLE, aboutPageJsonLd } from "../../utils/seo";
import { ABOUT_PATH, HOME_PATH } from "../../utils/site-routes";
import HomeShelf from "../home/HomeShelf";
import { novelTile } from "../home/tiles";
import ClosingCta from "../writers/ClosingCta";
import FeatureCard from "../writers/FeatureCard";
import WriterHero from "../writers/WriterHero";
import AboutMock from "./AboutMock";
import GenreCards from "./GenreCards";
import { CLOSING, FEATURES, HERO, TRENDING } from "./content";

const TRENDING_COUNT = 8;

/** The hero's calls: «ابدأ القراءة الآن» to the home page, and for a guest «إنشاء حساب مجاني». */
const HeroCta = () => {
  const me = useGetLoggedInUser();
  const guest = !me.data?.userName && !(Boolean(Cookies.get(TOKEN_KEY)) && me.isLoading);
  return (
    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
      <Button href={HOME_PATH} icon={BookOpen} className="w-full sm:w-auto">
        {HERO.read}
      </Button>
      {guest && (
        <Button href="/register" variant="tonal" icon={UserPlus} className="w-full sm:w-auto">
          {HERO.register}
        </Button>
      )}
    </div>
  );
};

/**
 * «تابع سرد على فيسبوك وإنستغرام وتيك توك.»: Sard's accounts (src/constants/social.js), each network a body-text link
 * that opens in a new tab, as the SEO worker's /about has it.
 */
const FollowLine = () => (
  <p className="mt-4 text-body-md text-on-surface-variant lg:mt-6">
    {socialFollowLine().map((part, index) =>
      typeof part === "string" ? (
        <Fragment key={index}>{part}</Fragment>
      ) : (
        <Anchor
          key={part.key}
          href={part.url}
          target={SOCIAL_LINK_TARGET}
          rel={SOCIAL_LINK_REL}
          className="relative text-accent-text hit-target hover:underline"
        >
          {part.name}
        </Anchor>
      )
    )}
  </p>
);

/**
 * «عن سرد» (/about and /about/, and the old landing page; docs/design/page-inventory.md Phase 6B): an identity rebuild
 * on the marketing template of the writer pages. In order: the hero (the h1 «اكتشف عالماً من الإبداع» as before, the
 * line under it, «ابدأ القراءة الآن», and the readers' comments on a paragraph as its illustration), the trending
 * novels (a shelf of real links, «عرض المزيد» to the home page), the genres (links to their pages) and search, why
 * Sard with the line that links its accounts, and the call to write. The head tags are the page's own (SITE_TITLE,
 * LANDING_DESCRIPTION, /about) as before, with the worker's AboutPage JSON-LD (aboutPageJsonLd); routes.jsx keeps its
 * CanonicalRedirect.
 */
const LandingPage = () => {
  const trending = useGetRankings("Trending", TRENDING_COUNT);
  const novels = trending.data?.items?.slice(0, TRENDING_COUNT) ?? [];
  return (
    <>
      <PageMeta title={SITE_TITLE} description={LANDING_DESCRIPTION} path={ABOUT_PATH} jsonLd={aboutPageJsonLd()} />
      <div className="flex flex-col gap-12 lg:gap-16">
        <WriterHero
          id="about-title"
          icon={BookOpen}
          label={HERO.label}
          title={HERO.title}
          lead={HERO.lead}
          cta={<HeroCta />}
          illustration={<AboutMock />}
        />
        <Container className="flex flex-col gap-12 lg:gap-16">
          <HomeShelf
            title={TRENDING.title}
            href={HOME_PATH}
            seeAllLabel={TRENDING.more}
            items={novels}
            loading={trending.isPending}
            error={trending.error}
            onRetry={() => trending.refetch()}
            renderItem={novelTile}
          />
          <GenreCards />
          <section aria-labelledby="about-features">
            <SectionHeader id="about-features" title={FEATURES.title} />
            <ul className="grid gap-3 md:grid-cols-3 lg:gap-4">
              {FEATURES.items.map((feature) => (
                <FeatureCard key={feature.title} icon={feature.icon} title={feature.title} text={feature.text} />
              ))}
            </ul>
            <FollowLine />
          </section>
        </Container>
        <ClosingCta id="about-closing" title={CLOSING.title} text={CLOSING.text} secondary={CLOSING.secondary} />
      </div>
    </>
  );
};

export default LandingPage;
