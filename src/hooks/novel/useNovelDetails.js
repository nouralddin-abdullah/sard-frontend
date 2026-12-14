import { useQuery } from '@tanstack/react-query';
import { takeEarly } from '../../utils/early-fetch';
import { novelError, novelUrl } from '../../utils/novel-early';

/**
 * GET /api/novel/{slug}. The novel page's request may have started already (startNovelEarly, from the route): that
 * answer is taken instead of asking again. A failure is an Error with the HTTP `status`; a 404 or 400 (no novel by that
 * slug) is not retried, so the page can look the slug up as a renamed novel's at once.
 */
const fetchNovelDetails = async (novelSlug) => {
  const url = novelUrl(novelSlug);
  const early = takeEarly(url);
  if (early) return early;
  const response = await fetch(url);

  if (!response.ok) {
    throw novelError(response.status);
  }

  return response.json();
};

const isMissing = (error) => error?.status === 404 || error?.status === 400;

export const useNovelDetails = (novelSlug) => {
  return useQuery({
    queryKey: ['novel', novelSlug],
    queryFn: () => fetchNovelDetails(novelSlug),
    enabled: !!novelSlug,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failures, error) => !isMissing(error) && failures < 1,
  });
};
