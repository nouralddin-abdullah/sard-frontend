import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";

// One page holds every novel of an account (the busiest had 6 on 2026-12-14).
const PAGE_SIZE = 50;

/**
 * An account's published novels (GET /api/myworks/user/{authorId}, newest first), for the novel page's «روايات أخرى
 * نشرها …». Public: no token is sent.
 */
export const useAuthorNovels = (authorId) =>
  useQuery({
    queryKey: ["author-novels", authorId],
    queryFn: async () => {
      const response = await fetch(`${BASE_URL}/api/myworks/user/${authorId}?pageNumber=1&pageSize=${PAGE_SIZE}`);
      if (!response.ok) throw new Error("Failed to load the author's novels");
      const data = await response.json();
      return data?.items ?? [];
    },
    enabled: Boolean(authorId),
    staleTime: 10 * 60 * 1000,
  });
