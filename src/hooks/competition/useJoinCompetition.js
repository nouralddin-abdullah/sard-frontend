import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";
import { invalidateAfterJoin } from "./competition-keys";

const OFFLINE = "حدث خطأ في الاتصال. تحقق من اتصالك بالإنترنت.";
const SIGNED_OUT = "انتهت جلستك. سجّل الدخول ثم حاول مرة أخرى.";
const FAILED = "تعذّر الانضمام للمسابقة، حاول مرة أخرى.";

/**
 * POST /api/competition/{competitionId}/join with { novelId } (JoinCompetitionCommandHandler). The API refuses with
 * 403 and an Arabic message, by code: CompetitionClosed (not open now), NotOwner, AlreadyParticipating, NovelTooOld,
 * NotEnoughPublishedChapters, NovelNotPublished; 404 CompetitionNotFound / NovelNotFound. The thrown Error carries that
 * message (or a fallback), its `code` and `status`.
 */
const joinCompetition = async ({ competitionId, novelId }) => {
  const accessToken = Cookies.get(TOKEN_KEY);
  let response;
  try {
    response = await fetch(`${BASE_URL}/api/competition/${competitionId}/join`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ novelId }),
    });
  } catch {
    throw new Error(OFFLINE);
  }
  if (!response.ok) throw await apiError(response, response.status === 401 ? SIGNED_OUT : FAILED);
  return response.json();
};

/** Joins a competition with one of her novels. */
export const useJoinCompetition = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: joinCompetition,
    // Not awaited: the sheet says she joined at once, and the page behind it refreshes on its own.
    onSuccess: (_data, variables) => {
      invalidateAfterJoin(queryClient, variables.competitionId);
    },
  });
};

export default useJoinCompetition;
