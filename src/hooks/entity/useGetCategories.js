import { useQuery } from '@tanstack/react-query';
import Cookies from 'js-cookie';
import { BASE_URL } from '../../constants/base-url';
import { TOKEN_KEY } from '../../constants/token-key';
import { apiError } from '../../utils/api-error';

/**
 * GET /api/novels/{novelId}/entities/sections: the wiki's sections in the order they were made, each { id, name, icon }
 * (`id` is the section's first row: its "_section_" placeholder when it has one), and `isOwner`, whether she wrote the
 * novel and so may add to its wiki (sent with her token). A novel the API doesn't know answers an empty list.
 */
const fetchSections = async (novelId) => {
  const accessToken = Cookies.get(TOKEN_KEY);

  const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities/sections`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
  });

  if (!response.ok) {
    throw await apiError(response, 'تعذّر تحميل أقسام الموسوعة');
  }

  return response.json();
};

export const useGetSections = (novelId) => {
  return useQuery({
    queryKey: ['sections', novelId],
    queryFn: () => fetchSections(novelId),
    enabled: !!novelId,
  });
};

// Keep backward compatibility alias
export const useGetCategories = useGetSections;
