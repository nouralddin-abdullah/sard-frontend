import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiErrorWithDetails } from "../../utils/api-error";

/**
 * One write to a novel's wiki (/api/novels/{novelId}/entities/…) with her token: `json` (an object sent as JSON) or
 * `form` (a FormData, multipart). Resolves with the API's JSON answer (null for an empty one: 204, or a reorder's 200).
 * A refusal is an Error with the API's Arabic message (else `fallback`), its `code` and HTTP `status`, and `details`
 * (validationErrors: { Field: [messages] } for a refused form, apiErrorWithDetails). A lost connection rejects with
 * the browser's own TypeError, which the pages word themselves.
 */
export const entityRequest = async (method, path, { json, form, fallback } = {}) => {
  const token = Cookies.get(TOKEN_KEY);
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const response = await fetch(`${BASE_URL}${path}`, { method, headers, body });
  if (!response.ok) throw await apiErrorWithDetails(response, fallback);
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
};

/** The wiki's base path for a novel. */
export const wikiApi = (novelId) => `/api/novels/${novelId}/entities`;
