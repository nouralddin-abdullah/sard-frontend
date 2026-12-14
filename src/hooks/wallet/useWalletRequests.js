import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { arabicMessage, readApiError } from "../../utils/api-error";

const OFFLINE = "حدث خطأ في الاتصال. تحقق من اتصالك بالإنترنت.";
const SIGNED_OUT = "انتهت جلستك. سجّل الدخول ثم حاول مرة أخرى.";

/**
 * Sends a wallet request and reads the answer: 200 { success: true, message } (the API's Arabic sentence, which says the
 * amount and that a person reviews it within 12 to 24 hours), or 400 { success: false, code, message } (an Arabic
 * message: BelowMinimumRecharge, InvalidPaymentMethod, PaymentProofRequired, PaymentProofTooLarge,
 * InvalidPaymentProofType, UploadFailed; BelowMinimumWithdrawal, PaymentDetailsRequired,
 * InsufficientWithdrawableBalance). Resolves to { message } (null when the API gave no Arabic one); throws an Error
 * with the message to show, its code and status.
 */
const send = async (path, init, fallback) => {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { accept: "*/*", Authorization: `Bearer ${Cookies.get(TOKEN_KEY)}`, ...init.headers },
    });
  } catch {
    throw new Error(OFFLINE);
  }
  if (response.ok) {
    const body = await response.json().catch(() => null);
    if (body?.success !== false) return { message: arabicMessage(body?.message) };
    const error = new Error(arabicMessage(body?.message) || fallback);
    error.code = typeof body?.code === "string" ? body.code : null;
    error.status = response.status;
    throw error;
  }
  const { code, message } = await readApiError(response);
  const error = new Error(message || (response.status === 401 ? SIGNED_OUT : fallback));
  error.code = code;
  error.status = response.status;
  throw error;
};

/** POST /api/wallet/recharge (multipart): PointsRequested, PaymentMethod (VodafoneCash, InstaPay, PayPal), PaymentProof. */
export const useRequestRecharge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["request-recharge"],
    mutationFn: ({ points, method, proof }) => {
      const body = new FormData();
      body.append("PointsRequested", String(points));
      body.append("PaymentMethod", method);
      body.append("PaymentProof", proof);
      return send("/api/wallet/recharge", { method: "POST", body }, "تعذّر إرسال طلب الشحن. حاول مرة أخرى.");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rechargeHistory"] });
      queryClient.invalidateQueries({ queryKey: ["walletBalance"] });
    },
  });
};

/** POST /api/wallet/withdraw (JSON): pointsRequested, withdrawalMethod, paymentDetails. */
export const useRequestWithdrawal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["request-withdrawal"],
    mutationFn: ({ points, method, details }) =>
      send(
        "/api/wallet/withdraw",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pointsRequested: points, withdrawalMethod: method, paymentDetails: details }),
        },
        "تعذّر إرسال طلب السحب. حاول مرة أخرى."
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["withdrawHistory"] });
      queryClient.invalidateQueries({ queryKey: ["walletBalance"] });
    },
  });
};
