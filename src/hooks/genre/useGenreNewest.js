import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { NEWEST_GENRE_LINKS } from "../../utils/seo";

/**
 * A genre's newest novels for its page's «أحدث روايات …»: GET /api/search/novels?genres={slug}&withChapters=true
 * &sortBy=Newest, the first NEWEST_GENRE_LINKS (novels with a published chapter, newest first by when they were
 * created: the SEO worker's catalog orders its list the same way). Public: no token is sent. A failure throws (the page
 * leaves the shelf out).
 */
export const useGenreNewest = (genreSlug) =>
  useQuery({
    queryKey: ["genre-newest", genreSlug, NEWEST_GENRE_LINKS],
    queryFn: async () => {
      const params = new URLSearchParams({
        genres: genreSlug,
        withChapters: "true",
        sortBy: "Newest",
        pageNumber: "1",
        pageSize: String(NEWEST_GENRE_LINKS),
      });
      const response = await fetch(`${BASE_URL}/api/search/novels?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to load the genre's newest novels");
      const data = await response.json();
      return data?.items ?? [];
    },
    enabled: Boolean(genreSlug),
    staleTime: 5 * 60 * 1000,
  });
