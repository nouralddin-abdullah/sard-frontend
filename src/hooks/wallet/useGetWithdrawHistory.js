import { usePagedRequests } from "./requestHistory";

/**
 * Her withdrawal requests (GET /api/wallet/withdraw), 10 a page; `status` filters them (Pending, Approved, Rejected). A
 * request she cancelled is Rejected with cancelledByOwner true (#27).
 */
export const useGetWithdrawHistory = ({ status = null, enabled = true, pageSize = 10 } = {}) =>
  usePagedRequests({
    key: "withdrawHistory",
    path: "/api/wallet/withdraw",
    status,
    pageSize,
    enabled,
    failure: "تعذّر تحميل طلبات السحب",
  });
