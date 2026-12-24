// The complete novels' page (/completed, «روايات مكتملة»): its address, texts and list, shared by the web app
// (src/pages/completed/page.jsx) and the SEO worker. Plain data and pure functions, no browser APIs.
//
// People search for complete novels as a kind of their own («روايات كاملة», «روايات مكتملة»); before this page only a
// filter of /search and a shelf per genre had them, neither an address search engines index. Keep the texts true for
// every novel listed: no counts, no novel names, and no promise that every chapter is free (a chapter can be in early
// access).

import { GENRES } from "../utils/genreSections.js";
import { translateGenre } from "../utils/translate-genre.js";
import {
  SITE_NAME,
  SITE_URL,
  breadcrumbListJsonLd,
  genreCompleteHeading,
  novelPagePath,
} from "../utils/seo.js";

export const PATH = "/completed";
/** The page's name: its h1, its breadcrumb and the links to it. */
export const NAME = "روايات مكتملة";

export const META = {
  title: `روايات عربية مكتملة - اقرأها كاملة أونلاين | ${SITE_NAME}`,
  description:
    "روايات عربية مكتملة على سرد، من الفصل الأول إلى النهاية: رومانسية وغموض ورعب وفانتازيا وغيرها. اختر روايتك واقرأها كاملة أونلاين على الموقع أو في تطبيق سرد.",
};

export const INTRO =
  "لا تحب انتظار الفصل التالي؟ هذه روايات سرد التي أنهاها كتّابها، من الفصل الأول إلى النهاية، مرتبة حسب النوع. اقرأها على الموقع، أو حمّل فصولها في تطبيق سرد لتقرأها بدون إنترنت.";

/** The request (the worker's and the app's): the complete novels with a published chapter, most popular first. */
export const COMPLETED_NOVELS_PATH =
  "/api/search/novels?status=Completed&withChapters=true&sortBy=MostPopular&pageNumber=1&pageSize=100";

// Novels this page doesn't list for now, by id: whether to feature them is still the owner's to decide. Their own pages
// and the other lists are not affected.
const NOT_LISTED = new Set([
  "9802913c-9f04-49ce-a4b5-cea405241182",
  "3a8e0868-6f00-4bab-9e71-fe3800659a5a",
  "0e7fa5ca-52da-4776-8f8f-eb9653822527",
  "3560a64c-ec19-4dfb-82d3-a33b9eb73803",
  "d2e010ad-43bb-4b5a-a4c5-337de50d8db5",
  "29ba9561-8e29-4547-8cca-fe9ae287832a",
  "37aebffa-ba83-44ff-9386-b7948dc4cb9e",
  "063d4d2e-7d85-45dd-9744-995a500ced3d",
  "d2216a8d-75c5-4df1-aa5f-09cf1ea6ba12",
  "4a8fc87f-ada8-4b6c-b7f4-5f455c322fc7",
  "98753715-223d-48ad-85a8-06ddcf5059ab",
  "1464bdf0-7fa8-4ab2-aa3d-d95e73292363",
  "4bc2b2e6-1201-4978-92fc-e2eab766a18e",
  "62241531-d417-4c0b-b196-519dbc2c0bee",
  "befc3f51-6b11-4098-84c7-070bde98de00",
]);

/**
 * The page's sections: [{ slug, heading, novels }], one per genre that has any, the genre with the most first (GENRES'
 * order on a tie). items: the answer's novels, in its order. Each novel is listed once, under the first of its genres
 * (the search names them in English: "Science Fiction"); one without a known genre is left out.
 */
export const completedSections = (items) => {
  const sections = GENRES.map((genre) => ({
    slug: genre.slug,
    name: genre.name,
    heading: genreCompleteHeading(translateGenre(genre.name)),
    novels: [],
  }));
  const seen = new Set();
  for (const novel of items || []) {
    const id = String(novel?.id ?? "").toLowerCase();
    if (!novel?.slug || !novel.title?.trim() || seen.has(id) || NOT_LISTED.has(id)) continue;
    const section = (novel.genres || []).map((name) => sections.find((s) => s.name === name)).find(Boolean);
    if (!section) continue;
    seen.add(id);
    section.novels.push(novel);
  }
  return sections
    .filter((section) => section.novels.length)
    .sort((a, b) => b.novels.length - a.novels.length)
    .map(({ slug, heading, novels }) => ({ slug, heading, novels }));
};

/** The page's structured data, for its sections: the list of its novels in the page's order, and its trail. */
export const completedJsonLd = (sections) => {
  const novels = sections.flatMap((section) => section.novels);
  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: NAME,
      url: `${SITE_URL}${PATH}`,
      description: META.description,
      inLanguage: "ar",
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${SITE_URL}/` },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: novels.length,
        itemListElement: novels.map((n, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_URL}${novelPagePath(n.slug)}`,
          name: n.title,
        })),
      },
    },
    breadcrumbListJsonLd([{ name: NAME, url: `${SITE_URL}${PATH}` }]),
  ];
};
