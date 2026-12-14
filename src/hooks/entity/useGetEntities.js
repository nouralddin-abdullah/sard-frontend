import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { BASE_URL } from '../../constants/base-url';
import { apiError } from '../../utils/api-error';

/**
 * GET /api/novels/{novelId}/entities?pageNumber&pageSize[&section]: a page of a novel's wiki entries in the order they
 * were written (no "_section_" placeholder rows), shaped { items, totalPages, totalItemsCount, itemsFrom, itemsTo }.
 * The API pages at most 100 entries. A failure is an Error with the HTTP `status` and the API's Arabic message.
 */
export const fetchEntities = async (novelId, { section, pageNumber = 1, pageSize = 20 }) => {
  const params = new URLSearchParams({
    pageNumber: pageNumber.toString(),
    pageSize: pageSize.toString()
  });

  if (section) {
    params.append('section', section);
  }

  const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities?${params}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw await apiError(response, 'تعذّر تحميل مداخل الموسوعة');
  }

  return response.json();
};

export const useGetEntities = (novelId, filters) => {
  return useQuery({
    queryKey: ['entities', novelId, filters],
    queryFn: () => fetchEntities(novelId, filters),
    enabled: !!novelId,
  });
};

/** How many entries the wiki page asks for at a time (as before the redesign: the first 50 of a section). */
export const SECTION_PAGE_SIZE = 50;

/**
 * One section's entries page after page (the wiki page's grid and its «عرض المزيد»). Under ['entities', novelId], so
 * whatever refreshes the wiki's entries refreshes these too. Off until a section is chosen.
 */
export const useGetSectionEntries = (novelId, section) =>
  useInfiniteQuery({
    queryKey: ['entities', novelId, 'section', section],
    queryFn: ({ pageParam }) => fetchEntities(novelId, { section, pageNumber: pageParam, pageSize: SECTION_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (pages.length < (Number(last?.totalPages) || 1) ? pages.length + 1 : undefined),
    enabled: !!novelId && !!section,
  });
