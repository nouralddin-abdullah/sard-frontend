import { useQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

/**
 * GET /api/competition/my-participations (signed in): her novels in every competition (MyCompetitionParticipationDto:
 * the competition, the novel, joinedAt, currentRank, totalPoints, competitionViews). Signed out, or once the session has
 * expired (401), she has none.
 */
const fetchMyParticipations = async () => {
  const accessToken = Cookies.get(TOKEN_KEY);
  if (!accessToken) return [];
  const response = await fetch(`${BASE_URL}/api/competition/my-participations`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (response.status === 401) return [];
  if (!response.ok) throw await apiError(response, "تعذّر تحميل مشاركاتك");
  return response.json();
};

/** Her participations in competitions (only asked for with a token). */
export const useGetMyParticipations = () => {
  const accessToken = Cookies.get(TOKEN_KEY);
  return useQuery({
    queryKey: ["my-participations"],
    queryFn: fetchMyParticipations,
    enabled: Boolean(accessToken),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
};

export default useGetMyParticipations;
