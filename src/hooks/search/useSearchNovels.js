import { useInfiniteQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";

/** The page after `lastPage` of a paged API answer, or undefined at the end. */
export const nextPageOf = (lastPage, pages) => {
  const loaded = pages.length;
  return Number(lastPage?.totalPages) > loaded && (lastPage?.items?.length ?? 0) > 0 ? loaded + 1 : undefined;
};

/**
 * GET /api/search/novels, page by page (the search page's «عرض المزيد»). Without a query it is the catalogue of every
 * novel, with the same filters and sorting (/explore 301s here: docs/seo/indexing-decisions.md). A failure throws, so the
 * page says so with a retry instead of showing "no results".
 */
export const useSearchNovels = ({
  query = "",
  genres = [],
  status = "",
  chapterRanges = [],
  sortBy = "Relevance",
  pageSize = 20,
}) => {
  const trimmed = query?.trim() ?? "";
  return useInfiniteQuery({
    queryKey: ["searchNovels", trimmed, genres, status, chapterRanges, sortBy, pageSize],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (trimmed) params.append("query", trimmed);
      genres?.forEach((genre) => params.append("genres", genre));
      if (status) params.append("status", status);
      chapterRanges?.forEach((range) => params.append("chapterRanges", range));
      if (sortBy) params.append("sortBy", sortBy);
      params.append("pageNumber", pageParam);
      params.append("pageSize", pageSize);

      const response = await fetch(`${BASE_URL}/api/search/novels?${params.toString()}`);
      if (!response.ok) {
        throw new Error("Failed to search novels");
      }
      return response.json();
    },
    initialPageParam: 1,
    getNextPageParam: nextPageOf,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
};
