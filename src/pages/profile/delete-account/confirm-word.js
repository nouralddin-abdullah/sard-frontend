// The word she types to confirm deleting her account («حذف»), compared without diacritics, tatweel or the spaces
// around it, so «حَذْف» and « حذف » count as typed.

const MARKS = /[\u064B-\u065F\u0670\u0640]/g;

export const normalizeWord = (text) =>
  String(text ?? "")
    .replace(MARKS, "")
    .trim();

/** Whether `typed` is `word`, once both are normalized. */
export const isConfirmWord = (typed, word) =>
  normalizeWord(typed) === normalizeWord(word) && normalizeWord(word) !== "";
