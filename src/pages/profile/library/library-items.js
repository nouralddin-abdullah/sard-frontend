// What the library shows of each entry of GET /api/library/reading-progress (ReadingProgressDTO): where «أكمل القراءة»
// leads, her progress as a whole percentage, and the novel to put first. Unit tests: library-items.test.js.

/** The novel's page. */
export const novelHref = (item) => `/novel/${item.slug}`;

/** Whether the entry still has a chapter to open (a novel whose chapters were all unpublished reports 0). */
export const canContinue = (item) => Boolean(item?.slug && item.lastReadChapterId && Number(item.totalChapters) > 0);

/** «أكمل القراءة»: the chapter she stopped at (the API resumes at a published one), else the novel's page. */
export const continueHref = (item) =>
  canContinue(item) ? `/novel/${item.slug}/chapter/${item.lastReadChapterId}` : novelHref(item);

/** Her progress through the novel, 0–100, whole. */
export const percentOf = (item) => Math.min(100, Math.max(0, Math.round(Number(item?.progressPercentage) || 0)));

/** The novel «أكمل القراءة» puts first: the most recently read one (the API answers newest first) she can go on with. */
export const continueFirst = (items) => (items ?? []).find(canContinue) ?? null;

/** The entries once each, in order (a page boundary moving while she loads more can repeat one). */
export const uniqueEntries = (pages) => {
  const seen = new Set();
  const out = [];
  for (const page of pages ?? []) {
    for (const item of page?.items ?? []) {
      if (!item?.novelId || seen.has(item.novelId)) continue;
      seen.add(item.novelId);
      out.push(item);
    }
  }
  return out;
};
