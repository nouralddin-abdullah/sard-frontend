// Our own word «رواية» around a novel's name, which is shown exactly as its writer typed it
// (docs/seo/indexing-decisions.md). Apart from seo.js, which uses and re-exports it, so a cover (NovelCover, in the
// app's shell) doesn't bring all of seo.js with it. No browser APIs: the SEO worker uses it too.

import { normalizeArabic } from "./arabic-text.js";

// «رواية» as the first word of a name, whatever marks or emoji come before it, on normalized text.
const NOVEL_WORD = /^[^\p{L}\p{N}]*روايه(?![\p{L}\p{N}])/u;

/**
 * «رواية » before a novel's name, or "" when the name already begins with the word («رواية مذكرات الكاتب الهارب»):
 * never «رواية رواية». title: as stored.
 */
export const novelWord = (title) => (NOVEL_WORD.test(normalizeArabic(title)) ? "" : "رواية ");

/** The alt text of a novel's cover: «غلاف رواية {title}» (see novelWord). */
export const novelCoverAlt = (title) => `غلاف ${novelWord(title)}${title ?? ""}`;
