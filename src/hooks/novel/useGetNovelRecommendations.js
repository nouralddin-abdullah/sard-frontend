import { useQuery } from '@tanstack/react-query';
import { BASE_URL } from '../../constants/base-url';
import { recommendationsPath } from '../../utils/seo';

const fetchNovelRecommendations = async (novelId, count = 5) => {
  // recommendationsPath: the request the SEO worker's chapter page sends too (with RECOMMENDATIONS).
  const response = await fetch(`${BASE_URL}${recommendationsPath(novelId, count)}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch novel recommendations');
  }

  return response.json();
};

export const useGetNovelRecommendations = (novelId, count = 5, enabled = true) => {
  return useQuery({
    queryKey: ['novelRecommendations', novelId, count],
    queryFn: () => fetchNovelRecommendations(novelId, count),
    enabled: !!novelId && enabled,
    staleTime: 60 * 60 * 1000, // 1 hour cache
    gcTime: 60 * 60 * 1000, // Keep in cache for 1 hour (formerly cacheTime)
  });
};
