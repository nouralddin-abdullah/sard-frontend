import { useQuery } from '@tanstack/react-query';
import Cookies from 'js-cookie';
import { BASE_URL } from '../../constants/base-url';
import { TOKEN_KEY } from '../../constants/token-key';
import { apiError } from '../../utils/api-error';

/**
 * GET /api/novel/by-id/{novelId}: the novel page's DTO by id (the wiki's addresses carry the id, not the slug), with her
 * token, so a draft's author gets her own draft. Deleted, unknown and other people's drafts answer 404 NovelNotFound.
 * A failure is an Error with the HTTP `status` and the API's Arabic message; a 404 or 400 (no such novel, or not an id)
 * is not retried, so the page can say so at once. Like the novel page, the server counts this as the visitor's view of
 * the novel for the day (one per visitor per day; never for the author or a crawler).
 */
const fetchNovelById = async (novelId) => {
  const token = Cookies.get(TOKEN_KEY);
  const response = await fetch(`${BASE_URL}/api/novel/by-id/${encodeURIComponent(novelId)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) throw await apiError(response, 'تعذّر تحميل الرواية');
  return response.json();
};

const isMissing = (error) => error?.status === 404 || error?.status === 400;

export const useNovelById = (novelId) =>
  useQuery({
    queryKey: ['novel-by-id', novelId],
    queryFn: () => fetchNovelById(novelId),
    enabled: !!novelId,
    staleTime: 5 * 60 * 1000,
    retry: (failures, error) => !isMissing(error) && failures < 1,
  });
