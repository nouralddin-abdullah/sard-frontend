// The links between novel pages («روايات أخرى نشرها …» and «روايات مشابهة»), planned once for every novel when the
// worker builds its novel list (novelCatalog) and kept with it in the edge cache, so a page render only looks its links
// up (Workers Free allows 10 ms of CPU per request). Plain functions, no Workers APIs: the tests import this module.
//
// A page links:
// - every other novel with chapters that the same account published, in the list's order, up to AUTHOR_NOVEL_LINKS (an
//   account with more gets its AUTHOR_NOVEL_LINKS in an order seeded by the page, so the rest aren't always left out);
// - SIMILAR_NOVEL_LINKS novels that share its genres, the main genre first, in an order seeded by the pair of novels,
//   so the links spread over the whole genre and stay put between renders;
// - then the fill: a novel that the usual links leave with fewer than MIN_NOVEL_INBOUND links from other novels' pages
//   is added to the «روايات مشابهة» of pages of its genres (its main genre first), at most EXTRA_SIMILAR_LINKS more on
//   any page, the least-linked novels choosing first.
// Only novels with published chapters and a title are linked, never a near-duplicate copy (near-duplicates.js).
//
// Cost: one pass over the linkable novels per page (top-k picks, no sorting of whole lists, an integer key per pair from
// each novel's hash), so the plan grows with the square of the novels but stays a few milliseconds at four times
// today's list (cloudflare-worker/tests/cpu-budget.mjs).

export const AUTHOR_NOVEL_LINKS = 24;
export const SIMILAR_NOVEL_LINKS = 6;
export const MIN_NOVEL_INBOUND = 3;
export const EXTRA_SIMILAR_LINKS = 2;

/** 32-bit FNV-1a of a string. */
export function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** A pseudo-random 32-bit key for the pair (page, candidate), from their hashes (murmur3's finalizer). */
function pairKey(page, candidate) {
  let h = (page ^ Math.imul(candidate, 0x9e3779b1)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** The k items with the smallest keys, smallest first: [{ key, item }]. One pass, k small. */
function smallest(k, entries) {
  const best = [];
  if (k <= 0) return best;
  for (const entry of entries) {
    if (best.length === k && entry.key >= best[k - 1].key) continue;
    let at = best.length;
    while (at > 0 && best[at - 1].key > entry.key) at--;
    best.splice(at, 0, entry);
    if (best.length > k) best.pop();
  }
  return best;
}

/** Indices of the novels a page may link: published chapters, a title, not a near-duplicate copy. */
function linkableIndices(novels, duplicates) {
  const out = [];
  novels.forEach((n, i) => {
    if (n.chapters > 0 && String(n.title || '').trim() && !duplicates?.[n.id]) out.push(i);
  });
  return out;
}

/**
 * A page's usual links as indices into novels: { byAuthor, similar }. page: { id, hash, author, genres } (genres: slugs,
 * main first); linkable: linkableIndices; hashes: fnv1a of each novel's id; byAccount: linkable indices per account.
 */
function usualLinks(novels, linkable, hashes, byAccount, page) {
  const account = String(page.author || '').toLowerCase();
  const mine = account ? (byAccount.get(account) || []).filter((i) => novels[i].id !== page.id) : [];
  let byAuthor = mine;
  if (mine.length > AUTHOR_NOVEL_LINKS) {
    const keep = new Set(smallest(AUTHOR_NOVEL_LINKS, mine.map((i) => ({ key: pairKey(page.hash, hashes[i]), item: i }))).map((e) => e.item));
    byAuthor = mine.filter((i) => keep.has(i));
  }
  const taken = new Set(mine);
  const [main] = page.genres;
  const sameMain = [];
  const sameOther = [];
  for (const i of linkable) {
    const n = novels[i];
    if (n.id === page.id || taken.has(i)) continue;
    if (main && n.genres.includes(main)) sameMain.push({ key: pairKey(page.hash, hashes[i]), item: i });
    else if (n.genres.some((g) => page.genres.includes(g))) sameOther.push({ key: pairKey(page.hash, hashes[i]), item: i });
  }
  const first = smallest(SIMILAR_NOVEL_LINKS, sameMain);
  const rest = smallest(SIMILAR_NOVEL_LINKS - first.length, sameOther);
  return { byAuthor, similar: [...first, ...rest].map((e) => e.item) };
}

/** Linkable indices per account (lower-cased user name), in the list's order. */
function accounts(novels, linkable) {
  const byAccount = new Map();
  for (const i of linkable) {
    const account = String(novels[i].author || '').toLowerCase();
    if (!account) continue;
    if (!byAccount.has(account)) byAccount.set(account, []);
    byAccount.get(account).push(i);
  }
  return byAccount;
}

/**
 * Every linkable novel's links, planned together (the fill needs them all): an array aligned with novels, [byAuthor,
 * similar] as indices into novels for a linkable novel, null for the others. novels: the catalog's list ({ id, title,
 * author, genres, chapters }); duplicates: near-duplicate decisions by novel id.
 */
export function linkPlan(novels, duplicates) {
  const linkable = linkableIndices(novels, duplicates);
  const hashes = novels.map((n) => fnv1a(n.id));
  const byAccount = accounts(novels, linkable);
  const plan = novels.map(() => null);
  for (const i of linkable) {
    const n = novels[i];
    plan[i] = usualLinks(novels, linkable, hashes, byAccount, { id: n.id, hash: hashes[i], author: n.author, genres: n.genres });
  }

  // Who links each novel, from the usual links.
  const inbound = new Map(linkable.map((i) => [i, new Set()]));
  for (const i of linkable) {
    for (const target of [...plan[i].byAuthor, ...plan[i].similar]) inbound.get(target).add(i);
  }
  const added = new Map();
  const needy = linkable
    .filter((i) => inbound.get(i).size < MIN_NOVEL_INBOUND && novels[i].genres.length)
    .sort((a, b) => inbound.get(a).size - inbound.get(b).size || (novels[a].id < novels[b].id ? -1 : 1));
  for (const target of needy) {
    const linked = inbound.get(target);
    const { genres } = novels[target];
    const donors = [];
    for (const i of linkable) {
      const count = added.get(i) || 0;
      if (i === target || linked.has(i) || count >= EXTRA_SIMILAR_LINKS) continue;
      if (!novels[i].genres.some((g) => genres.includes(g))) continue;
      // Fewest additions first, then the target's main genre, then the seeded order.
      const key = count * 2 ** 33 + (novels[i].genres.includes(genres[0]) ? 0 : 2 ** 32) + pairKey(hashes[target], hashes[i]);
      donors.push({ key, item: i });
    }
    for (const { item: donor } of smallest(MIN_NOVEL_INBOUND - linked.size, donors)) {
      plan[donor].similar.push(target);
      added.set(donor, (added.get(donor) || 0) + 1);
      linked.add(donor);
    }
  }
  return plan.map((links) => (links ? [links.byAuthor, links.similar] : null));
}

/**
 * The usual links of one page that isn't in the plan (a novel without chapters yet, a near-duplicate copy, or one newer
 * than the cached list), as indices into novels: { byAuthor, similar }. page: { id, author, genres }.
 */
export function pageLinks(novels, duplicates, page) {
  const linkable = linkableIndices(novels, duplicates);
  const hashes = novels.map((n) => fnv1a(n.id));
  const id = String(page.id).toLowerCase();
  return usualLinks(novels, linkable, hashes, accounts(novels, linkable), { ...page, id, hash: fnv1a(id) });
}
