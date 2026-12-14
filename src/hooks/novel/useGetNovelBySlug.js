import Cookies from "js-cookie";
import { useQuery } from "@tanstack/react-query";
import { TOKEN_KEY } from "../../constants/token-key";
import { takeEarly } from "../../utils/early-fetch";
import { readerNovelUrl, requestError } from "../../utils/chapter-early";

/**
 * GET /api/novel/{slug} for the chapter reader, with her token (a draft novel answers its author only). The reader's
 * request may have started already (startChapterEarly, from index.html or the route): that answer is taken instead of
 * asking again. A failure is an Error with the HTTP `status`: 404 or 400 means no novel by that slug (maybe a renamed
 * novel's old slug, useOldSlugRedirect), and is not retried.
 */
const getNovel = async (slug) => {
  const url = readerNovelUrl(slug);
  const early = takeEarly(url);
  if (early) return early;
  const token = Cookies.get(TOKEN_KEY);
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) throw requestError("Error loading novel", response.status);
  return response.json();
};

const isMissing = (error) => error?.status === 404 || error?.status === 400;

export const useGetNovelBySlug = (slug) =>
  useQuery({
    queryKey: ["novel", slug],
    queryFn: () => getNovel(slug),
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
    retry: (failures, error) => !isMissing(error) && failures < 1,
  });
