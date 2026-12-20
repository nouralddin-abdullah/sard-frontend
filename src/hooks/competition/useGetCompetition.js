import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { apiError } from "../../utils/api-error";

const OFFLINE = "حدث خطأ في الاتصال. تحقق من اتصالك بالإنترنت.";

/**
 * GET /api/competition/{idOrSlug}: the competition page (CompetitionDetailDto). Its `status` is the one in effect now
 * (the backend's README «Competitions: the status follows the schedule», #42). A failure throws an Error with the API's
 * Arabic message when it gave one, its `status` (404 CompetitionNotFound: the page says the competition doesn't exist)
 * and `code`.
 */
const fetchCompetition = async (idOrSlug) => {
  let response;
  try {
    response = await fetch(`${BASE_URL}/api/competition/${encodeURIComponent(idOrSlug)}`);
  } catch {
    throw new Error(OFFLINE);
  }
  if (!response.ok) throw await apiError(response, "تعذّر تحميل المسابقة");
  return response.json();
};

/** One competition by id or slug. */
export const useGetCompetition = (idOrSlug, options = {}) =>
  useQuery({
    queryKey: ["competition", idOrSlug],
    queryFn: () => fetchCompetition(idOrSlug),
    enabled: Boolean(idOrSlug),
    staleTime: 1000 * 60 * 30, // 30 minutes
    // Once on failure, as the app's default; a competition that doesn't exist won't appear on a second try.
    retry: (count, error) => error?.status !== 404 && count < 1,
    ...options,
  });

export default useGetCompetition;
