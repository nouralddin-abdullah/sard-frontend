import { COVER_SIZES } from "../../ui/novel/cover-sizes.js";
import { coverSources } from "../../utils/cover-image.js";
import { peekEarly, rankingsUrl } from "../../utils/early-fetch.js";
import { TRENDING_PAGE_SIZE, featured } from "./home-composition.js";

// The home's featured cover is its LCP element (field LCP was 3.2 s on mobile). index.html asks for the trending list
// before the app's code arrives; as soon as the app starts (main.jsx), this starts downloading the featured cover with
// a high priority, before the home page's own code has even loaded. The <img> in FeaturedHero uses the same srcset and
// sizes, so the browser takes this response instead of asking again.

/** The featured cover's rendered width: 144, 240 from lg (FeaturedHero's w-36 lg:w-60; DS §11.8 "Hero"). */
export const HERO_COVER_SIZES = COVER_SIZES.hero;

/** The trending request the home makes (index.html's inline script asks for this exact URL). */
export const HOME_TRENDING_URL = rankingsUrl("Trending", TRENDING_PAGE_SIZE, 1);

/** On the home page, preload the featured cover once the early trending list has arrived. Never throws. */
export const preloadHomeHero = () => {
  if (typeof window === "undefined" || window.location.pathname !== "/") return;
  const request = peekEarly(HOME_TRENDING_URL);
  if (!request) return;
  request
    .then((data) => {
      const sources = coverSources(featured(data?.items)?.coverImageUrl);
      if (!sources) return;
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.fetchPriority = "high";
      if (sources.srcSet) {
        link.imageSrcset = sources.srcSet;
        link.imageSizes = HERO_COVER_SIZES;
      } else {
        link.href = sources.src;
      }
      document.head.appendChild(link);
    })
    .catch(() => {
      // The home asks again and shows its own error; nothing to preload.
    });
};
