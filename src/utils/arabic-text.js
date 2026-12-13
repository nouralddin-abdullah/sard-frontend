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

// Direction marks, zero-width characters and control characters (NUL, ESC, DEL, ...) that end up in pasted titles.
// Tab, line feed, vertical tab, form feed and carriage return are left to the whitespace collapse that follows, so
// words stay apart.
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const INVISIBLE = /[\u0000-\u0008\u000E-\u001F\u007F\u200B\u200C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/** Text without emoji, decorative symbols or invisible characters, spaces collapsed. */
export const stripDecoration = (text) =>
  String(text ?? "")
    .replace(DECORATION, "")
    .replace(INVISIBLE, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Text as a key for telling whether two titles are the same, never for display: normalizeArabic, then letters and
 * digits only, so spaces, punctuation and emoji don't count («في عالم ٱخر » and «في عالم آخر»; «و حقيقة» and «وحقيقة»).
 */
export const matchKey = (text) => normalizeArabic(stripDecoration(text)).replace(/[^\p{L}\p{Nd}]/gu, "");
