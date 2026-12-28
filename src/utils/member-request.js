import Cookies from "js-cookie";
import { BASE_URL } from "../constants/base-url.js";
import { TOKEN_KEY } from "../constants/token-key.js";
import { apiErrorWithDetails } from "./api-error.js";

/**
 * Calls the API as the visitor, signed in or not, and resolves to its answer (null for one without a body). `body` is sent
 * as JSON, a FormData as it is; `token` is for one who isn't who is signed in when it is sent. An Error has the API's Arabic message (or `failed`), its `code`, `status` and `details`;
 * one that never got an answer has the code Offline or Unreachable.
 */
export const memberRequest = async (path, { method = "GET", body, failed = "تعذّر التحميل", token = Cookies.get(TOKEN_KEY) } = {}) => {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
      },
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const offline = navigator.onLine === false;
    const error = new Error(offline ? "لا يوجد اتصال بالإنترنت" : "تعذّر الاتصال بالخادم");
    error.code = offline ? "Offline" : "Unreachable";
    throw error;
  }
  if (!response.ok) throw await apiErrorWithDetails(response, failed);
  return response.status === 204 ? null : response.json();
};
