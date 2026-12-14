// The cache keys the competition hooks use, and what a join refreshes. Plain data, so the unit tests read the same
// rule as the hook (src/pages/contests/competition/competition-state.test.js, «a join refreshes only…»).

/**
 * The queries a join changes, by their keys (each one prefix-matched, never every query in the cache): her eligible
 * novels for this competition, the competition itself (its participant count; the page reads it by slug, so every
 * competition detail), its entries in both orders, her participations, and the competitions list (the header menu,
 * Discover).
 */
export const joinedQueryKeys = (competitionId) => [
  ["eligible-novels", competitionId],
  ["competition"],
  ["competition-novels", competitionId],
  ["my-participations"],
  ["competitions"],
];

/** After a join: marks those queries stale (the ones on screen fetch again), with TanStack's { queryKey } filter. */
export const invalidateAfterJoin = (queryClient, competitionId) =>
  Promise.all(joinedQueryKeys(competitionId).map((queryKey) => queryClient.invalidateQueries({ queryKey })));
