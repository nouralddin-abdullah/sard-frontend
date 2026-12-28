// Unit tests for the wallet's numbers and states (wallet-format.js): npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  apiStatus,
  balancePoints,
  formatMoney,
  matchesFilter,
  parsePoints,
  proofProblem,
  rechargeProblem,
  rechargeQuote,
  requestFilters,
  requestState,
  shortId,
  signedPoints,
  transactionKind,
  wholePoints,
  withdrawalProblem,
  withdrawalQuote,
} from "./wallet-format.js";

const MINUS = "−";

test("a balance is written as the app's balancePoints: Western digits, a true minus below zero", () => {
  assert.equal(balancePoints(1250), "1,250");
  assert.equal(balancePoints(1250.9), "1,250");
  assert.equal(balancePoints(0), "0");
  assert.equal(balancePoints(-150), `${MINUS}150`);
  assert.equal(balancePoints(-1250.5), `${MINUS}1,250`);
  // Never «-0», never the hyphen-minus, never Eastern Arabic digits.
  assert.equal(balancePoints(-0.4), "0");
  assert.doesNotMatch(balancePoints(-150), /-/);
  assert.doesNotMatch(balancePoints(123456), /[٠-٩]/);
  // What the API might send instead of a number.
  for (const value of [null, undefined, "", "abc"]) assert.equal(balancePoints(value), "0", String(value));
});

test("a movement's points carry their sign in front: «+100», «−250», «0»", () => {
  assert.equal(signedPoints(100), "+100");
  assert.equal(signedPoints(5000), "+5,000");
  assert.equal(signedPoints(-250), `${MINUS}250`);
  assert.equal(signedPoints(-1500.75), `${MINUS}1,500`);
  assert.equal(signedPoints(0), "0");
  assert.equal(signedPoints(-0.2), "0");
});

test("wholePoints truncates toward zero, as the app does", () => {
  assert.equal(wholePoints(10.9), 10);
  assert.equal(wholePoints(-10.9), -10);
  assert.equal(Object.is(wholePoints(-0.5), -0), false);
});

test("money has two decimals and Western digits", () => {
  assert.equal(formatMoney(55), "55.00");
  assert.equal(formatMoney(1234.5), "1,234.50");
  assert.equal(formatMoney(1.2766), "1.28");
  assert.equal(formatMoney(-0.001), "0.00");
  assert.equal(formatMoney("x"), "");
});

test("a top-up costs 10 points a pound plus 10%, in dollars for PayPal (the backend's prices)", () => {
  assert.deepEqual(rechargeQuote(500, "VodafoneCash"), { base: 50, fee: 5, total: 55, currency: "EGP" });
  assert.deepEqual(rechargeQuote(2000, "InstaPay"), { base: 200, fee: 20, total: 220, currency: "EGP" });
  const paypal = rechargeQuote(4700, "PayPal");
  assert.equal(paypal.currency, "USD");
  assert.ok(Math.abs(paypal.base - 10) < 1e-9);
  assert.ok(Math.abs(paypal.total - 11) < 1e-9);
});

test("a withdrawal pays 10 points a pound less 10%", () => {
  assert.deepEqual(withdrawalQuote(5000, "InstaPay"), { base: 500, deduction: 50, net: 450, currency: "EGP" });
  const paypal = withdrawalQuote(4700, "PayPal");
  assert.equal(paypal.currency, "USD");
  assert.ok(Math.abs(paypal.net - 9) < 1e-9);
});

test("typed amounts: digits only, Arabic-Indic digits and grouping read too", () => {
  assert.equal(parsePoints("1500"), 1500);
  assert.equal(parsePoints(" ١٥٠٠ "), 1500);
  assert.equal(parsePoints("۲۰۰۰"), 2000);
  assert.equal(parsePoints("1,500"), 1500);
  for (const text of ["", "-5", "1.5", "abc", "1e5", null]) assert.equal(parsePoints(text), null, String(text));
});

test("the amount rules: at least 500 to top up; 1000 to withdraw, and no more than what can be withdrawn now", () => {
  assert.equal(rechargeProblem(499), "min");
  assert.equal(rechargeProblem(null), "min");
  assert.equal(rechargeProblem(500), null);
  assert.equal(withdrawalProblem(999, 5000), "min");
  assert.equal(withdrawalProblem(1000, 0), "none");
  assert.equal(withdrawalProblem(1000, -50), "none");
  assert.equal(withdrawalProblem(3000, 2500), "over");
  assert.equal(withdrawalProblem(2500, 2500), null);
});

test("a payment proof: PNG, JPEG or PDF up to 5 MB, as the API takes it", () => {
  assert.equal(proofProblem({ type: "image/png", size: 1000 }), null);
  assert.equal(proofProblem({ type: "application/pdf", size: 5 * 1024 * 1024 }), null);
  assert.equal(proofProblem({ type: "image/webp", size: 1000 }), "type");
  assert.equal(proofProblem({ type: "image/png", size: 0 }), "empty");
  assert.equal(proofProblem({ type: "", size: 0 }), "empty");
  assert.equal(proofProblem({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 }), "size");
  assert.equal(proofProblem(null), "type");
});

test("withdrawal states as the backend sends them: pending, approved, rejected, and cancelled by her (#27)", () => {
  assert.equal(requestState({ status: "Pending", cancelledByOwner: false }), "pending");
  assert.equal(requestState({ status: "Approved" }), "approved");
  assert.equal(requestState({ status: "Rejected", rejectionReason: "بيانات خاطئة" }), "rejected");
  assert.equal(requestState({ status: "Rejected", rejectionReason: "ألغاه صاحب الطلب", cancelledByOwner: true }), "cancelled");
  assert.equal(requestState({ status: "pending" }), "pending");
  assert.equal(requestState({ status: "OnHold" }), "unknown");
  assert.equal(requestState(null), "unknown");
});

test("the history's filters: «مرفوض» and «ملغى» both ask for Rejected, and are told apart by cancelledByOwner", () => {
  assert.deepEqual(requestFilters("withdraw"), ["all", "Pending", "Approved", "Rejected", "Cancelled"]);
  assert.deepEqual(requestFilters("recharge"), ["all", "Pending", "Approved", "Rejected"]);
  assert.equal(apiStatus(null), null);
  assert.equal(apiStatus("all"), null);
  assert.equal(apiStatus("Pending"), "Pending");
  assert.equal(apiStatus("Rejected"), "Rejected");
  assert.equal(apiStatus("Cancelled"), "Rejected");
  const refused = { status: "Rejected", rejectionReason: "بيانات خاطئة", cancelledByOwner: false };
  const cancelled = { status: "Rejected", rejectionReason: "ألغاه صاحب الطلب", cancelledByOwner: true };
  assert.equal(matchesFilter(refused, "Rejected"), true);
  assert.equal(matchesFilter(cancelled, "Rejected"), false);
  assert.equal(matchesFilter(cancelled, "Cancelled"), true);
  assert.equal(matchesFilter(refused, "Cancelled"), false);
  assert.equal(matchesFilter(cancelled, null), true);
  assert.equal(matchesFilter({ status: "Pending" }, "Pending"), true);
});

test("a request's short reference is the id's first block", () => {
  // design-ok: «#a1b2c3d4» is a request's reference, not a colour.
  assert.equal(shortId("a1b2c3d4-1111-4111-8111-111111111111"), "#a1b2c3d4");
  assert.equal(shortId(null), "");
});

test("what a movement was, from the API's type (the app's TransactionKind), old names included", () => {
  assert.equal(transactionKind("RechargeApproved", 500), "pointsAdded");
  assert.equal(transactionKind("Recharge", 500), "pointsAdded");
  assert.equal(transactionKind("PlayPurchase", 500), "playPurchase");
  assert.equal(transactionKind("PlayRefund", -500), "playRefund");
  assert.equal(transactionKind("GiftSent", -50), "giftSent");
  assert.equal(transactionKind("giftreceived", 50), "giftReceived");
  assert.equal(transactionKind("PrivilegeSubscription", -300), "earlyAccess");
  assert.equal(transactionKind("PrivilegeRevenue", 300), "earlyAccessRevenue");
  assert.equal(transactionKind("WithdrawalApproved", -1000), "withdrawal");
  assert.equal(transactionKind("FramePurchase", -600), "framePurchase");
  assert.equal(transactionKind("Withdrawal", -1000), "withdrawal");
  assert.equal(transactionKind("Refund", 100), "refund");
  assert.equal(transactionKind("BalanceForfeited", -40), "balanceForfeited");
  assert.equal(transactionKind("EarningReversed", -500), "earningReversed");
  assert.equal(transactionKind("EarningReversed", 500), "earningReturned");
  assert.equal(transactionKind("Something", 1), "other");
  assert.equal(transactionKind(undefined, 1), "other");
});
