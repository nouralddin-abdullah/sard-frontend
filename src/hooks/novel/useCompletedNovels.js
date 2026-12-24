import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { COMPLETED_NOVELS_PATH } from "../../content/completed-page";

/** The complete novels of /completed (COMPLETED_NOVELS_PATH, the SEO worker's request). Public: no token is sent. */
export const useCompletedNovels = () =>
  useQuery({
    queryKey: ["completed-novels"],
    queryFn: async () => {
      const response = await fetch(`${BASE_URL}${COMPLETED_NOVELS_PATH}`);
      if (!response.ok) throw new Error("Failed to load the complete novels");
      const data = await response.json();
      return data?.items ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
