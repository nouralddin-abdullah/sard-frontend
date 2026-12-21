// Near-duplicate novels (P3-4 in docs/seo/audit-actions.md): the same work uploaded twice or more, under titles that
// read the same once normalized («في عالم ٱخر » and «في عالم ٱخر»). Nothing is deleted or redirected. One copy stays
// indexable; another gets `noindex, follow`, and a canonical to the kept copy only when its chapters are the kept copy's
// chapters. The worker decides from its cached novel list (novelCatalog in seo-worker.js), when the list is built, so
// a page costs no extra API call. The pairs found and what was decided: docs/seo/indexing-decisions.md.

import { SEPARATED_TAIL, isStatusNoise } from '../src/utils/seo.js';
import { matchKey, stripDecoration } from '../src/utils/arabic-text.js';
import { countLetters } from '../src/utils/wiki-pages.js';
import { toUtcIso } from '../src/utils/date.js';

/** A copy with at most this many published chapters, and fewer than the kept one, is near-empty. */
export const NEAR_EMPTY_CHAPTERS = 1;

/**
 * A novel's title reduced to what two uploads of one work share, for matching only: without the status authors write
 * into it («(مكتملة)», «/ كاملة», «(قيد التعديل)»), emoji, a leading «رواية» or stray dots. Never shown: every page
 * shows the title as its writer typed it (docs/seo/indexing-decisions.md), so this stays private to novelTitleKey. The
 * backend's sitemap decides its duplicates with a port of novelTitleKey: change both together or neither. Falls back to
 * the title as stored when nothing readable would be left.
 */
const titleForMatchingOnly = (title) => {
  const stored = String(title ?? '').replace(/\s+/g, ' ').trim();
  let text = stripDecoration(stored).replace(/\(([^()]*)\)|\[([^[\]]*)\]/g, (group, round, square) =>
    isStatusNoise(round ?? square) ? ' ' : group
  );
  for (let before = null; before !== text; ) {
    before = text;
    text = text.replace(SEPARATED_TAIL, (tail, words) => (isStatusNoise(words) ? '' : tail));
  }
  text = text
    .trim()
    .replace(/^رواي[ةه](?=[\s(:\-–—"«]|$)\s*[:\-–—]?\s*/u, '')
    .replace(/^\(\s*([^()]+?)\s*\)$/, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/"\s*([^"]*?)\s*"/g, '"$1"')
    .replace(/^[\s.…·•\-–—_~*]+/, '')
    .replace(/[\s.…·•\-–—_~*،,:؛/|]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (countLetters(text)) return text;
  // Nothing but a status («( مكتملة )», «رواية (مكتملة)»): the stored title, tidied.
  const tidy = stripDecoration(stored).replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  return countLetters(tidy) ? tidy : stored;
};

/** A novel's title as a key for finding copies (titleForMatchingOnly), letters and digits only. */
export const novelTitleKey = (title) => matchKey(titleForMatchingOnly(title));

/**
 * A chapter's title as a key for finding the same chapter in a copy: what follows the last colon when it has a few
 * letters (a re-upload often renames the heading before it: «الجزء الرابع الفصل الأول: ما وراء الأفق» and «افتتاحية
 * الجزء الرابع و الفصل الأول: ما وراء الأفق»), otherwise the whole title. "" for a title without letters («.»).
 */
export const chapterTitleKey = (title) => {
  const text = stripDecoration(title);
  const tail = text.split(/[:：]/).at(-1);
  return matchKey(countLetters(tail) >= 3 ? tail : text);
};

/** An API date as a number to compare (the API's dates are UTC, mostly without the "Z"); unknown sorts last. */
const time = (value) => {
  const iso = toUtcIso(value);
  return iso ? Date.parse(iso) : Infinity;
};

/**
 * Novels whose titles have the same key, two or more to a group, each group sorted with the copy to keep first: the
 * most published chapters, then the oldest (created), then the id. novels: [{ id, title, chapters, created }].
 */
export function titleGroups(novels) {
  const groups = new Map();
  for (const novel of novels) {
    const key = novelTitleKey(novel.title);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(novel);
  }
  const order = (a, b) => b.chapters - a.chapters || time(a.created) - time(b.created) || (a.id < b.id ? -1 : 1);
  return [...groups.values()].filter((group) => group.length > 1).map((group) => group.slice().sort(order));
}

const sameAccount = (a, b) => Boolean(a.author) && a.author.toLowerCase() === (b.author || '').toLowerCase();

/**
 * The ids of the novels whose chapter lists are needed to tell whether a copy has the kept novel's chapters: in each
 * group, the kept novel and the other copies with chapters from the same account (another account's novel is another
 * work, whatever its title).
 */
export function chapterListsNeeded(groups) {
  const ids = new Set();
  for (const [kept, ...copies] of groups) {
    if (!kept.chapters) continue;
    for (const copy of copies) {
      if (copy.chapters > 0 && sameAccount(kept, copy)) ids.add(kept.id).add(copy.id);
    }
  }
  return [...ids];
}

/**
 * The copy's chapters matched one to one with the kept novel's by their title keys ({ copy chapter id: kept chapter
 * id }), or null when one of them has no match. chapterLists: Map of novel id -> [{ id, title }].
 */
function matchChapters(copyChapters, keptChapters) {
  const free = keptChapters.map((c) => ({ id: String(c.id).toLowerCase(), key: chapterTitleKey(c.title) }));
  const matched = {};
  for (const chapter of copyChapters) {
    const key = chapterTitleKey(chapter.title);
    const index = key ? free.findIndex((c) => c.key === key) : -1;
    if (index < 0) return null;
    matched[String(chapter.id).toLowerCase()] = free[index].id;
    free.splice(index, 1);
  }
  return matched;
}

/**
 * What happens to each copy that isn't kept: { [copy id]: { keep: kept id, same, chapters? } }.
 * - same (canonical to the kept novel, its chapters to the kept chapters): the same account, and every published chapter
 *   of the copy is a chapter of the kept novel by title;
 * - not same but near-empty (NEAR_EMPTY_CHAPTERS or fewer published chapters, and fewer than the kept one): noindex only;
 * - otherwise (another work that shares a title), and copies with no chapter (already noindex): not listed.
 * chapterLists: Map of novel id -> [{ id, title }] for the ids chapterListsNeeded gave; a missing list means "can't
 * tell", which never makes a copy the same.
 */
export function duplicateDecisions(groups, chapterLists) {
  const decisions = {};
  for (const [kept, ...copies] of groups) {
    if (!kept.chapters) continue;
    for (const copy of copies) {
      if (!copy.chapters) continue;
      const keptList = chapterLists.get(kept.id);
      const copyList = chapterLists.get(copy.id);
      const chapters = sameAccount(kept, copy) && keptList && copyList?.length ? matchChapters(copyList, keptList) : null;
      if (chapters) {
        decisions[copy.id] = { keep: kept.id, same: true, chapters };
      } else if (copy.chapters <= NEAR_EMPTY_CHAPTERS && copy.chapters < kept.chapters) {
        decisions[copy.id] = { keep: kept.id, same: false };
      }
    }
  }
  return decisions;
}
