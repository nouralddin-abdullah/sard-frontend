import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

const PAGE_SIZE = 20;

/** Calls the API as the signed-in visitor. An Error with its code and status; Offline or Unreachable without an answer. */
const call = async (path, { method = "GET", body } = {}) => {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${Cookies.get(TOKEN_KEY)}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const offline = navigator.onLine === false;
    const error = new Error(offline ? "لا يوجد اتصال بالإنترنت" : "تعذّر الاتصال بالخادم");
    error.code = offline ? "Offline" : "Unreachable";
    throw error;
  }
  if (!response.ok) throw await apiError(response, "تعذّر التحميل");
  return response.json();
};

const reportsKey = ({ status, page }) => ["admin-reports", status, page];

/**
 * A page of the reports (GET /api/admin/reports; `status`: Open, Resolved, Dismissed or All): { items, totalPages,
 * totalItemsCount }. Read afresh each time a page is opened, and never by itself after that, so that nothing moves
 * under the finger. `networkMode: "always"`: without a connection it fails and says so, instead of waiting in silence.
 */
export const useAdminReports = (view) =>
  useQuery({
    queryKey: reportsKey(view),
    queryFn: () => call(`/api/admin/reports?status=${view.status}&pageNumber=${view.page}&pageSize=${PAGE_SIZE}`),
    enabled: Boolean(Cookies.get(TOKEN_KEY)),
    networkMode: "always",
    retry: (count, error) => count < 1 && !(error.status < 500) && error.code !== "Offline",
    staleTime: 0,
    gcTime: 0,
    refetchOnReconnect: (query) => query.state.status === "error",
  });

/**
 * Acts on a report (PATCH /api/admin/reports/{id}); `days` only for a suspension with an end. Resolves to what it did.
 * `networkMode: "always"`: an action never waits for the connection to come back and then runs on its own.
 */
export const useResolveReport = () =>
  useMutation({
    mutationFn: ({ reportId, action, days }) =>
      call(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
        method: "PATCH",
        body: { action, ...(days ? { suspensionDays: days } : {}) },
      }),
    networkMode: "always",
    retry: false,
  });

/** Changes the page of reports on screen in place, once an action has changed it on the server. */
export const useUpdateReports = (view) => {
  const queryClient = useQueryClient();
  return async (change) => {
    const queryKey = reportsKey(view);
    await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData(queryKey, (page) => (page ? change(page) : page));
  };
};
