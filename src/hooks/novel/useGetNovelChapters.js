import { useQuery } from "@tanstack/react-query";
import { takeEarly } from "../../utils/early-fetch";
import { chapterListUrl } from "../../utils/chapter-early";

/**
 * GET /api/novel/{novelId}/chapter: the novel's published chapters in the author's order. The chapter reader's request
 * may have started already (startChapterEarly): that answer is taken instead of asking again.
 */
const fetchNovelChapters = async (novelId) => {
  const url = chapterListUrl(novelId);
  const early = takeEarly(url);
  if (early) return early;
  const response = await fetch(url, { headers: { accept: "*/*" } });
  if (!response.ok) throw new Error("Failed to load chapters");
  return response.json();
};

export const useGetNovelChapters = (novelId, options = {}) =>
  useQuery({
    queryKey: ["novel", novelId, "chapters"],
    queryFn: () => fetchNovelChapters(novelId),
    enabled: Boolean(novelId),
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    ...options,
  });
