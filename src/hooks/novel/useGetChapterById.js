import { useQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { takeEarly } from "../../utils/early-fetch";
import { chapterUrl, requestError } from "../../utils/chapter-early";

/**
 * GET /api/novel/{novelId}/chapter/{chapterId}: the chapter as the reader shows it, with her token when she is signed in
 * (early access: a subscriber or the author gets the text). The reader's request may have started already
 * (startChapterEarly): that answer is taken instead of asking again. A failure is an Error with the HTTP `status`
 * (404 or 400: no such chapter, which the reader shows as not found, noindex), and is not retried then.
 */
const fetchChapterById = async (novelId, chapterId) => {
  const url = chapterUrl(novelId, chapterId);
  const early = takeEarly(url);
  if (early) return early;
  const token = Cookies.get(TOKEN_KEY);
  const headers = { accept: "*/*" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { headers });
  if (!response.ok) throw requestError("Failed to load chapter", response.status);
  return response.json();
};

const isMissing = (error) => error?.status === 404 || error?.status === 400;

export const useGetChapterById = (novelId, chapterId, options = {}) =>
  useQuery({
    queryKey: ["novel", novelId, "chapter", chapterId],
    queryFn: () => fetchChapterById(novelId, chapterId),
    enabled: Boolean(novelId) && Boolean(chapterId),
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    retry: (failures, error) => !isMissing(error) && failures < 1,
    ...options,
  });
