// How the home's sections are made from the API's lists (docs/design/page-inventory.md, Phase 1A), the app's
// HomeComposition (sard-app lib/ui/features/home/view_models/home_view_model.dart). Pure, so the rules are unit-tested
// without React: npm run test:unit.

/** «مختارات لك»: two mosaic groups of five. */
export const PICKS_COUNT = 10;
/** «الأكثر رواجًا». */
export const TRENDING_COUNT = 15;
/** «أكمل القراءة». */
export const CONTINUE_COUNT = 10;
/** Asked of the trending ranking once: the hero, the picks and the trending shelf. */
export const TRENDING_PAGE_SIZE = 1 + PICKS_COUNT + TRENDING_COUNT;
/** «وصل حديثًا». */
export const NEW_ARRIVALS_COUNT = 12;
/** «الأعلى على الإطلاق». */
export const ALL_TIME_COUNT = 10;
/** Each genre shelf. */
export const GENRE_SHELF_COUNT = 10;
/** Recommendations asked for the picks (a little more than the picks, as some are left out). */
export const RECOMMENDATIONS_COUNT = PICKS_COUNT + 2;

const opens = (novel) => Boolean(novel && novel.slug);

/** A list's novels that can be opened (they have a slug), each once, at most `count`. */
export const rail = (novels, count) => {
  const seen = new Set();
  const out = [];
  for (const novel of novels ?? []) {
    if (out.length >= count) break;
    if (!opens(novel) || seen.has(novel.id)) continue;
    seen.add(novel.id);
    out.push(novel);
  }
  return out;
};

/** «رواية الأسبوع المميزة»: the week's top trending novel (one that can be opened), or null. */
export const featured = (trending) => rail(trending, 1)[0] ?? null;

/**
 * «مختارات لك»: novels like the one she read last (`recommended`) first, then the week's trending novels, without the
 * featured novel and the novels she is reading (`reading`: novel ids), each once, at most PICKS_COUNT. For a guest, or
 * a reader with no history, that is the trending list after the featured novel.
 */
export const picks = ({ trending = [], recommended = [], reading = [], hero = null }) => {
  const seen = new Set(reading);
  if (hero) seen.add(hero.id);
  const out = [];
  for (const novel of [...recommended, ...trending]) {
    if (out.length >= PICKS_COUNT) break;
    if (!opens(novel) || seen.has(novel.id)) continue;
    seen.add(novel.id);
    out.push(novel);
  }
  return out;
};

/** «الأكثر رواجًا»: the trending list without the featured novel and the picks, at most TRENDING_COUNT. */
export const trendingShelf = ({ trending = [], picks: shown = [], hero = null }) => {
  const seen = new Set(shown.map((novel) => novel.id));
  if (hero) seen.add(hero.id);
  return rail(
    (trending ?? []).filter((novel) => !seen.has(novel.id)),
    TRENDING_COUNT
  );
};

/**
 * «أكمل القراءة»: her most recently read novels that still have a chapter to open, at most CONTINUE_COUNT (the library
 * answers newest first). A novel whose chapters were all unpublished reports 0 chapters and is left out.
 */
export const continueReading = (library) => {
  const seen = new Set();
  const out = [];
  for (const item of library ?? []) {
    if (out.length >= CONTINUE_COUNT) break;
    if (!item?.slug || !item.lastReadChapterId || item.totalChapters === 0 || seen.has(item.novelId)) continue;
    seen.add(item.novelId);
    out.push(item);
  }
  return out;
};
