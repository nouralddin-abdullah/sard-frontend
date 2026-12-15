import { fetchEntity } from "../../../hooks/entity/useGetEntity";

/**
 * The entry as the API has it now, read again (never a cached copy that a failed refetch left as it was): for a check
 * that decides a write, such as which way round a relationship's labels landed, or which article a save just added.
 * It throws when the entry can't be read; the cache takes the fresh copy, so the page follows it. `since` (a
 * Date.now() from before the write): a copy the write's own refetch brought after that time is fresh enough, so the
 * entry isn't read twice; a refetch that failed left the copy older, and the entry is read again.
 */
export const readEntry = (queryClient, novelId, entityId, { since } = {}) => {
  const queryKey = ["entity", novelId, entityId];
  const state = queryClient.getQueryState(queryKey);
  if (
    since !== undefined &&
    state?.status === "success" &&
    state.fetchStatus === "idle" &&
    state.dataUpdatedAt > since &&
    !(state.errorUpdatedAt > state.dataUpdatedAt)
  ) {
    return Promise.resolve(state.data);
  }
  return queryClient.fetchQuery({
    queryKey,
    queryFn: () => fetchEntity(novelId, entityId),
    staleTime: 0,
    retry: 1,
  });
};

/**
 * Where the focus goes after a row is deleted (C10): the next row's control, else the previous one's
 * (`data-row-focus` on the rows' main controls), else `fallback()` (the section's add button). `target` is a ref to
 * { next, previous, gone }, set when the delete is asked for; until `gone` (a cancelled or failed delete) the focus goes
 * back to the row's «⋮» as usual (null). For ConfirmDialog's `returnFocusTo`.
 */
export const focusAfterDelete = (target, fallback) => () => {
  const current = target.current;
  if (!current?.gone) return null;
  const row = (id) => (id ? document.querySelector(`[data-row-focus="${CSS.escape(String(id))}"]`) : null);
  return row(current.next) ?? row(current.previous) ?? fallback?.() ?? null;
};

/** The neighbours of a row in a list of ids, for focusAfterDelete. */
export const neighboursOf = (ids, id) => {
  const index = ids.indexOf(id);
  return { next: index >= 0 ? ids[index + 1] : undefined, previous: index > 0 ? ids[index - 1] : undefined, gone: false };
};
