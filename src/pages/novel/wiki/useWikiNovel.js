import { useQueryClient } from "@tanstack/react-query";
import { cachedNovel, responseNovel } from "./wiki";

/**
 * The wiki's novel ({ id, slug, title }) for the trail and the back link, and whether it is known not to exist, with no
 * request of its own: GET /api/novel/by-id would count a novel view, which feeds rankings and contest standings.
 *   1. The API's answer (the sections, or the entry) when it carries `novel` (backend #98). Null there means no such
 *      novel for this reader (none, deleted, or someone else's draft): `missing`.
 *   2. Else a novel the app already holds (the novel page's or the reader's ["novel", slug], or the public list).
 *   3. Else none: the trail goes without the novel's name. An older API says nothing about a missing novel, so the page
 *      shows what it did before (an unknown novel's wiki is an empty one).
 */
export const useWikiNovel = (novelId, data) => {
  const queryClient = useQueryClient();
  const answer = responseNovel(data);
  if (answer.present) return { novel: answer.novel, missing: answer.novel === null };
  const cached = cachedNovel(
    [...queryClient.getQueriesData({ queryKey: ["novel"] }), ...queryClient.getQueriesData({ queryKey: ["novel-list"] })],
    novelId
  );
  return { novel: cached, missing: false };
};
