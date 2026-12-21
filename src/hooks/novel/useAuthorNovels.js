import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { authorWorksPath } from "../../utils/seo";

/**
 * An account's published novels (authorWorksPath: GET /api/myworks/user/{authorId}, newest first, one page holds them
 * all), for the novel page's «روايات أخرى نشرها …» and the novels its «روايات مشابهة» leaves out (the SEO worker's chapter
 * page sends the same request). Public: no token is sent.
 */
export const useAuthorNovels = (authorId) =>
  useQuery({
    queryKey: ["author-novels", authorId],
    queryFn: async () => {
      const response = await fetch(`${BASE_URL}${authorWorksPath(authorId)}`);
      if (!response.ok) throw new Error("Failed to load the author's novels");
      const data = await response.json();
      return data?.items ?? [];
    },
    enabled: Boolean(authorId),
    staleTime: 10 * 60 * 1000,
  });
