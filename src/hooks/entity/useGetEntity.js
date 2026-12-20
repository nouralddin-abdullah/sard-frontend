import { useQuery } from '@tanstack/react-query';
import Cookies from 'js-cookie';
import { BASE_URL } from '../../constants/base-url';
import { TOKEN_KEY } from '../../constants/token-key';
import { apiError } from '../../utils/api-error';

/**
 * GET /api/novels/{novelId}/entities/{entityId}: one wiki entry, with her token (the answer's isOwner says whether she
 * may edit it). A failure is an Error with the HTTP `status`, the API's `code` and its Arabic message: 404
 * EntityNotFound for an entry that doesn't exist, 400 ValidationFailed for an id that can't be one. Those two are not
 * retried, so the page can say so at once.
 */
export const fetchEntity = async (novelId, entityId) => {
  const accessToken = Cookies.get(TOKEN_KEY);

  const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities/${entityId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
  });

  if (!response.ok) {
    throw await apiError(response, 'تعذّر تحميل المدخل');
  }

  return response.json();
};

const isMissing = (error) => error?.status === 404 || error?.status === 400;

export const useGetEntity = (novelId, entityId) => {
  return useQuery({
    queryKey: ['entity', novelId, entityId],
    queryFn: () => fetchEntity(novelId, entityId),
    enabled: !!novelId && !!entityId,
    retry: (failures, error) => !isMissing(error) && failures < 1,
  });
};
