import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { memberRequest } from "../../utils/member-request";

const PAGE_SIZE = 20;

const reportsKey = ({ status, page }) => ["admin-reports", status, page];

/**
 * A page of the reports (GET /api/admin/reports; `status`: Open, Resolved, Dismissed or All): { items, totalPages,
 * totalItemsCount }. Read afresh each time a page is opened, and never by itself after that, so that nothing moves
 * under the finger. `networkMode: "always"`: without a connection it fails and says so, instead of waiting in silence.
 */
export const useAdminReports = (view) =>
  useQuery({
    queryKey: reportsKey(view),
    queryFn: () => memberRequest(`/api/admin/reports?status=${view.status}&pageNumber=${view.page}&pageSize=${PAGE_SIZE}`),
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
      memberRequest(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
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
