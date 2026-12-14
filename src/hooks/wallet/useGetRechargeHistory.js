import { usePagedRequests } from "./requestHistory";

/** Her website top-up requests (GET /api/wallet/recharge), 10 a page; `status` filters them (Pending, Approved, Rejected). */
export const useGetRechargeHistory = ({ status = null, enabled = true, pageSize = 10 } = {}) =>
  usePagedRequests({
    key: "rechargeHistory",
    path: "/api/wallet/recharge",
    status,
    pageSize,
    enabled,
    failure: "تعذّر تحميل طلبات الشحن",
  });
