import { useQuery } from "@tanstack/react-query";
import { rankingsUrl, takeEarly } from "../../utils/early-fetch";

const fetchRankings = async (url) => {
  // index.html may have asked already (the home's trending list, before the app's code arrived): use that answer once.
  // If it failed, ask again.
  const early = takeEarly(url);
  if (early) {
    try {
      return await early;
    } catch {
      // fall through to a fresh request
    }
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to fetch rankings");
  }
  return response.json();
};

/**
 * Hook to fetch site-wide rankings
 * @param {string} rankingType - Type of ranking: 'Trending', 'NewArrivals', or 'AllTime'
 * @param {number} pageSize - Number of items per page (default: 10)
 * @param {number} pageNumber - Page number (default: 1)
 */
export const useGetRankings = (rankingType, pageSize = 10, pageNumber = 1) => {
  return useQuery({
    queryKey: ["rankings", rankingType, pageSize, pageNumber],
    queryFn: () => fetchRankings(rankingsUrl(rankingType, pageSize, pageNumber)),
    staleTime: 1000 * 60 * 60, // 1 hour - rankings are recalculated daily
    gcTime: 1000 * 60 * 60 * 2, // Keep in cache for 2 hours
  });
};
