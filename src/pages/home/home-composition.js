// How the home's sections are made from the API's lists (docs/design/page-inventory.md, Phase 1A), the app's
// HomeComposition (sard-app lib/ui/features/home/view_models/home_view_model.dart). Pure, so the rules are unit-tested
// without React: npm run test:unit.

/** «مميزة اليوم»: the day's featured novels. */
export const FEATURED_COUNT = 6;
/** «مختارات لك»: two mosaic groups of five. */
export const PICKS_COUNT = 10;
/** «الأكثر رواجًا». */
export const TRENDING_COUNT = 15;
/** «أكمل القراءة». */
export const CONTINUE_COUNT = 10;
/** Asked of the trending ranking once: it feeds the featured novels, the picks and the trending shelf. */
export const TRENDING_PAGE_SIZE = 26;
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

// ---------------------------------------------------------------------------------------------------------------------
// «مميزة اليوم» (the owner's change of Phase 1A-b): six novels a day instead of one novel of the week, so a young
// catalogue shows more of itself. Drawn from four buckets of the two lists the home loads anyway, so smaller and newer
// novels get their turn; the same all day for everyone, a new set at midnight (Riyadh time).

/** The day a featured set belongs to: whole days since 1970 in Riyadh time (UTC+3, no daylight saving). */
export const featuredDay = (now = Date.now()) => Math.floor((now + 3 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000));

/** A small seeded random generator (mulberry32): the same day gives the same sequence on every device. */
const seeded = (seed) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Why a novel is featured (its card says so): the order the buckets take turns in. */
export const FEATURED_REASONS = ["trending", "new", "rising", "topRated"];

/**
 * The featured pool, from the trending list and the new arrivals: the week's top eight («الأكثر رواجًا»), the rest of
 * the trending list (novels on their way up, «صاعدة»: often small ones), the new arrivals («جديدة»), and the best rated
 * of both lists (4 stars or more from at least one review, «الأعلى تقييمًا»).
 */
export const featuredPool = ({ trending = [], newArrivals = [] }) => {
  const trend = rail(trending, TRENDING_PAGE_SIZE);
  const fresh = rail(newArrivals, NEW_ARRIVALS_COUNT);
  const rated = rail([...trend, ...fresh], TRENDING_PAGE_SIZE + NEW_ARRIVALS_COUNT)
    .filter((novel) => Number(novel.totalAverageScore) >= 4 && Number(novel.reviewCount) >= 1)
    .sort((a, b) => Number(b.totalAverageScore) - Number(a.totalAverageScore));
  return { trending: trend.slice(0, 8), rising: trend.slice(8), new: fresh, topRated: rated };
};

/**
 * «مميزة اليوم» for `day` (featuredDay()): up to FEATURED_COUNT { novel, reason }, each bucket shuffled with the day as
 * the seed and taking turns, a novel only once. The bucket that starts changes with the day too, so the first card
 * (the one a phone shows whole) is not always the week's top novel.
 */
export const dailyFeatured = (lists, day = featuredDay()) => {
  const random = seeded(Math.imul(day, 2654435761));
  const pool = featuredPool(lists);
  const queues = FEATURED_REASONS.map((reason) => ({ reason, novels: shuffle(pool[reason], random) }));
  const start = ((day % queues.length) + queues.length) % queues.length;
  const seen = new Set();
  const out = [];
  while (out.length < FEATURED_COUNT && queues.some((queue) => queue.novels.length)) {
    for (let turn = 0; turn < queues.length && out.length < FEATURED_COUNT; turn += 1) {
      const queue = queues[(start + turn) % queues.length];
      while (queue.novels.length) {
        const novel = queue.novels.shift();
        if (seen.has(novel.id)) continue;
        seen.add(novel.id);
        out.push({ novel, reason: queue.reason });
        break;
      }
    }
  }
  return out;
};

/** The ids of a featured set, for the shelves under it to leave out. */
export const featuredIds = (featured) => (featured ?? []).map((item) => item.novel.id);

/**
 * «مختارات لك»: novels like the one she read last (`recommended`) first, then the week's trending novels, without the
 * day's featured novels (`exclude`: ids) and the novels she is reading (`reading`: ids), each once, at most
 * PICKS_COUNT. For a guest, or a reader with no history, that is the trending list minus the featured novels.
 */
export const picks = ({ trending = [], recommended = [], reading = [], exclude = [] }) => {
  const seen = new Set([...reading, ...exclude]);
  const out = [];
  for (const novel of [...recommended, ...trending]) {
    if (out.length >= PICKS_COUNT) break;
    if (!opens(novel) || seen.has(novel.id)) continue;
    seen.add(novel.id);
    out.push(novel);
  }
  return out;
};

/** «الأكثر رواجًا»: the trending list without the featured novels and the picks, at most TRENDING_COUNT. */
export const trendingShelf = ({ trending = [], picks: shown = [], exclude = [] }) => {
  const seen = new Set([...shown.map((novel) => novel.id), ...exclude]);
  return rail(
    (trending ?? []).filter((novel) => !seen.has(novel.id)),
    TRENDING_COUNT
  );
};

/** «وصل حديثًا»: the new arrivals without the featured novels, at most NEW_ARRIVALS_COUNT. */
export const newShelf = ({ newArrivals = [], exclude = [] }) => {
  const seen = new Set(exclude);
  return rail(
    (newArrivals ?? []).filter((novel) => !seen.has(novel.id)),
    NEW_ARRIVALS_COUNT
  );
};

/**
 * What the home shows first for a guest, from the two early lists: the day's featured novels and the picks (whose
 * first, large cover is the page's LCP image at most sizes). The page and index.html's early script both use it, so
 * the script preloads exactly the cover the page will show.
 */
export const guestHome = ({ trending = [], newArrivals = [], day = featuredDay() }) => {
  const featured = dailyFeatured({ trending, newArrivals }, day);
  return { featured, picks: picks({ trending, exclude: featuredIds(featured) }) };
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
