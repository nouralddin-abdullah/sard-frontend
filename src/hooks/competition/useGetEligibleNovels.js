import { useQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

const OFFLINE = "حدث خطأ في الاتصال. تحقق من اتصالك بالإنترنت.";
const SIGNED_OUT = "انتهت جلستك. سجّل الدخول ثم حاول مرة أخرى.";

/**
 * GET /api/competition/{competitionId}/my-eligible-novels (signed in): her published novels that meet the competition's
 * rules (chapters, age), each with `isAlreadyParticipating` (EligibleNovelDto). A failure throws the API's Arabic
 * message when it gave one.
 */
const fetchEligibleNovels = async (competitionId) => {
  const accessToken = Cookies.get(TOKEN_KEY);
  let response;
  try {
    response = await fetch(`${BASE_URL}/api/competition/${competitionId}/my-eligible-novels`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });
  } catch {
    throw new Error(OFFLINE);
  }
  if (!response.ok) {
    throw await apiError(response, response.status === 401 ? SIGNED_OUT : "تعذّر تحميل رواياتك المؤهلة");
  }
  return response.json();
};

/** Her novels that can join the competition. */
export const useGetEligibleNovels = (competitionId, options = {}) =>
  useQuery({
    queryKey: ["eligible-novels", competitionId],
    queryFn: () => fetchEligibleNovels(competitionId),
    enabled: Boolean(competitionId),
    staleTime: 1000 * 60 * 5, // 5 minutes
    ...options,
  });

export default useGetEligibleNovels;
