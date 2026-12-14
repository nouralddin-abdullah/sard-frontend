import { useInfiniteQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { apiError } from "../../utils/api-error";

const OFFLINE = "حدث خطأ في الاتصال. تحقق من اتصالك بالإنترنت.";

/**
 * GET /api/competition/{competitionId}/novels?sortBy&pageNumber&pageSize: the novels taking part (CompetitionParticipantDto:
 * the novel, its author, joinedAt, competitionViews, totalPoints, currentRank), a PagedResult. `sortBy` is "top" (most
 * points first) or "newest" (latest joined first). Public: no token is sent.
 */
const fetchCompetitionNovels = async (competitionId, { sortBy, pageNumber, pageSize }) => {
  const params = new URLSearchParams({ sortBy, pageNumber: String(pageNumber), pageSize: String(pageSize) });
  let response;
  try {
    response = await fetch(`${BASE_URL}/api/competition/${competitionId}/novels?${params}`);
  } catch {
    throw new Error(OFFLINE);
  }
  if (!response.ok) throw await apiError(response, "تعذّر تحميل المشاركات");
  return response.json();
};

/** The next page's number, or undefined when the last one has been read. */
export const nextEntriesPage = (lastPage, pages) => {
  const totalPages = Number(lastPage?.totalPages) || 0;
  return pages.length < totalPages ? pages.length + 1 : undefined;
};

/**
 * A competition's entries, page by page (`pageSize` each), for «عرض المزيد». One query per order, so switching between
 * the two keeps what each has loaded.
 */
export const useGetCompetitionNovels = (competitionId, { sortBy = "top", pageSize = 20 } = {}) =>
  useInfiniteQuery({
    queryKey: ["competition-novels", competitionId, sortBy, pageSize],
    queryFn: ({ pageParam }) => fetchCompetitionNovels(competitionId, { sortBy, pageNumber: pageParam, pageSize }),
    initialPageParam: 1,
    getNextPageParam: nextEntriesPage,
    enabled: Boolean(competitionId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

export default useGetCompetitionNovels;
