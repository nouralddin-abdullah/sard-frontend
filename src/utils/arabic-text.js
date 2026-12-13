// Arabic text helpers shared by the web app and the SEO worker (cloudflare-worker/seo-worker.js). No browser APIs.

const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;

/**
 * Text for matching, never for display: no tashkeel or tatweel, أ إ آ ٱ -> ا, ة -> ه, ى -> ي, Latin in lower case,
 * compatibility forms folded (NFKC), spaces collapsed.
 */
export const normalizeArabic = (text) =>
  String(text ?? "")
    .normalize("NFKC")
    .replace(TASHKEEL, "")
    .replace(TATWEEL, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// Emoji, flags, skin tones, variation selectors, joiners and decorative symbols (♡ ☆ ۞ ☠). They add nothing to a
// title or a name in search results, and search engines drop many of them anyway.
const DECORATION =
  /\p{Extended_Pictographic}|\p{So}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\p{Variation_Selector}|\u200D|\u20E3/gu;

// Direction marks and zero-width characters that end up in pasted titles.
const INVISIBLE = /[\u200B\u200C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/** Text without emoji, decorative symbols or invisible characters, spaces collapsed. */
export const stripDecoration = (text) =>
  String(text ?? "")
    .replace(DECORATION, "")
    .replace(INVISIBLE, "")
    .replace(/\s+/g, " ")
    .trim();
