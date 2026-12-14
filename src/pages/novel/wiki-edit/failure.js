import { errorMessage, isOffline } from "../../../ui/error-message";

/**
 * The words for a failed write: the API's own Arabic message (a refusal, a server error), else, when no answer came
 * (fetch's TypeError, or the browser offline), the connection's, else `fallback`.
 */
export const failureText = (t, error, fallback) => {
  const message = errorMessage(error);
  if (message) return message;
  if (isOffline(error) || error instanceof TypeError) return t("wikiEditor.offline");
  return fallback;
};

/** The error with the words a sheet shows (`userMessage`), its code, status and details kept. */
export const withMessage = (error, message) => {
  const wrapped = error instanceof Error ? error : new Error(String(error));
  wrapped.userMessage = message;
  return wrapped;
};
