import { arabicMessage } from "../utils/api-error";

/** The Arabic message an API error carries (axios' response body or an Error's message), or null. English is none. */
export const errorMessage = (error) =>
  arabicMessage(error?.response?.data?.message) || arabicMessage(error?.message) || null;

/** Whether the failure looks like a lost connection (the browser says it is offline, or no response came back). */
export const isOffline = (error) =>
  (typeof navigator !== "undefined" && navigator.onLine === false) ||
  (Boolean(error) && error.code === "ERR_NETWORK" && !error.response);
