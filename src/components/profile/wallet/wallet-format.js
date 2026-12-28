import { formatNumber } from "../../../ui/format.js";

// The wallet's numbers and states (docs/design/page-inventory.md Phase 3C), the way the app writes them
// (sard-app lib/ui/core/formatting.dart and settings/views/wallet_screen.dart): Western digits, a true minus sign, and
// the backend's prices (Domain/Constants/PointsConstants.cs, Infrastructure/Services/PointCalculationService.cs).

const MINUS = "−";

/** Points as a whole number, as the app's wholePoints: the API sends decimals (1250.0). Not a number is 0. */
export const wholePoints = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) + 0 : 0;
};

/**
 * A balance's number, as the app's balancePoints: «1,250», or «−150» with a true minus sign when a refunded purchase
 * took back points already spent (#12). It reads left to right: inside Arabic text, isolate it (<bdi dir="ltr">).
 */
export const balancePoints = (points) => formatNumber(wholePoints(points));

/** A movement's points with its sign in front, as the app's signedPoints: «+100», «−250», «0». Left to right. */
export const signedPoints = (points) => {
  const value = wholePoints(points);
  if (value > 0) return `+${formatNumber(value)}`;
  if (value < 0) return `${MINUS}${formatNumber(-value)}`;
  return "0";
};

// ---------------------------------------------------------------------------------------------------------------------
// Prices: 10 points = 1 EGP; a top-up adds a 10% fee, a withdrawal takes 10% off; PayPal is quoted in USD at 47 EGP.

export const POINT_TO_EGP = 0.1;
export const RECHARGE_FEE = 0.1;
export const WITHDRAWAL_DEDUCTION = 0.1;
export const USD_TO_EGP = 47;
export const MIN_RECHARGE = 500;
export const MIN_WITHDRAWAL = 1000;
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const PROOF_TYPES = ["image/png", "image/jpeg", "image/jpg", "application/pdf"];

/** The payment methods, by the API's names. */
export const METHODS = ["VodafoneCash", "InstaPay", "PayPal"];

const money = new Intl.NumberFormat("ar", { numberingSystem: "latn", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** An amount of money with two decimals and Western digits: «55.00», «1,234.50». */
export const formatMoney = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? money.format(Math.abs(number) < 0.005 ? 0 : number) : "";
};

/** The currency a method is quoted in: PayPal in US dollars, the others in Egyptian pounds. */
export const currencyOf = (method) => (method === "PayPal" ? "USD" : "EGP");

const inCurrency = (egp, method) => (currencyOf(method) === "USD" ? egp / USD_TO_EGP : egp);

/** What a top-up of `points` costs with `method`: { base, fee, total, currency }, in the method's currency. */
export const rechargeQuote = (points, method) => {
  const base = wholePoints(points) * POINT_TO_EGP;
  const fee = base * RECHARGE_FEE;
  return { base: inCurrency(base, method), fee: inCurrency(fee, method), total: inCurrency(base + fee, method), currency: currencyOf(method) };
};

/** What a withdrawal of `points` pays with `method`: { base, deduction, net, currency }, in the method's currency. */
export const withdrawalQuote = (points, method) => {
  const base = wholePoints(points) * POINT_TO_EGP;
  const deduction = base * WITHDRAWAL_DEDUCTION;
  return {
    base: inCurrency(base, method),
    deduction: inCurrency(deduction, method),
    net: inCurrency(base - deduction, method),
    currency: currencyOf(method),
  };
};

/** Reads a typed amount of points: digits only (Arabic-Indic ones too), else null. */
export const parsePoints = (text) => {
  const digits = String(text ?? "")
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[,٬\s]/g, "");
  return /^\d{1,9}$/.test(digits) ? Number(digits) : null;
};

/** Why `points` can't be withdrawn now ("min", "none", "over"), or null when it can. */
export const withdrawalProblem = (points, withdrawable) => {
  if (points === null || points < MIN_WITHDRAWAL) return "min";
  if (wholePoints(withdrawable) <= 0) return "none";
  if (points > wholePoints(withdrawable)) return "over";
  return null;
};

/** Why `points` can't be topped up ("min"), or null. */
export const rechargeProblem = (points) => (points === null || points < MIN_RECHARGE ? "min" : null);

/**
 * Why a payment proof is refused before uploading ("type", "size", or "empty" for a file with nothing in it), or null:
 * PNG, JPEG or PDF up to 5 MB (as the API).
 */
export const proofProblem = (file) => {
  if (!file) return "type";
  if (file.size === 0) return "empty";
  if (!PROOF_TYPES.includes(String(file.type).toLowerCase())) return "type";
  if (file.size > MAX_PROOF_BYTES) return "size";
  return null;
};

// ---------------------------------------------------------------------------------------------------------------------
// States and kinds.

/**
 * A recharge or withdrawal request's state, from the API's status (Pending, Approved, Rejected, in any letter case) and
 * cancelledByOwner (#27: a request she cancelled is Rejected with «ألغاه صاحب الطلب»): "pending", "approved",
 * "rejected", "cancelled", or "unknown" for a status this page doesn't know (shown neutrally, never as an error).
 */
export const requestState = (request) => {
  if (request?.cancelledByOwner === true) return "cancelled";
  const status = String(request?.status ?? "").toLowerCase();
  return ["pending", "approved", "rejected"].includes(status) ? status : "unknown";
};

/**
 * The history's filters by state: all, Pending, Approved, Rejected, and for withdrawals Cancelled (the ones she
 * cancelled herself). The API knows the first four; a cancel is stored as Rejected with cancelledByOwner (#27), so
 * «مرفوض» and «ملغى» both ask for Rejected and are told apart here.
 */
export const requestFilters = (kind) =>
  kind === "withdraw" ? ["all", "Pending", "Approved", "Rejected", "Cancelled"] : ["all", "Pending", "Approved", "Rejected"];

/** The status the API is asked for under a filter (null for all). */
export const apiStatus = (filter) => (!filter || filter === "all" ? null : filter === "Cancelled" ? "Rejected" : filter);

/** Whether a request the API sent belongs under the filter: «مرفوض» leaves out her own cancels, «ملغى» keeps only them. */
export const matchesFilter = (request, filter) => {
  if (filter === "Rejected") return requestState(request) === "rejected";
  if (filter === "Cancelled") return requestState(request) === "cancelled";
  return true;
};

/** A request's short reference, as the old page showed it: «#a1b2c3d4» (the id's first block). */
export const shortId = (id) => (id ? `#${String(id).split("-")[0]}` : "");

const KINDS = {
  rechargeapproved: "pointsAdded",
  recharge: "pointsAdded",
  playpurchase: "playPurchase",
  playrefund: "playRefund",
  giftsent: "giftSent",
  giftreceived: "giftReceived",
  privilegesubscription: "earlyAccess",
  privilegerevenue: "earlyAccessRevenue",
  withdrawalapproved: "withdrawal",
  withdrawal: "withdrawal",
  refund: "refund",
  balanceforfeited: "balanceForfeited",
  framepurchase: "framePurchase",
};

/**
 * What a movement was (the app's TransactionKind), from the API's type: pointsAdded, playPurchase, playRefund,
 * giftSent, giftReceived, earlyAccess, earlyAccessRevenue, withdrawal, refund, balanceForfeited, framePurchase,
 * earningReversed (an earning taken back, negative) or earningReturned (points given back to the buyer, positive), or other.
 */
export const transactionKind = (type, amount) => {
  const name = String(type ?? "").trim().toLowerCase();
  if (name === "earningreversed") return wholePoints(amount) < 0 ? "earningReversed" : "earningReturned";
  return KINDS[name] ?? "other";
};
