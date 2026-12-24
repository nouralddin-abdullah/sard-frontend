import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  actionsFor,
  afterAction,
  daysTyped,
  isDeletedUser,
  isListStale,
  kindKey,
  placeKey,
  placeOf,
  reasonKey,
  refusalOf,
  saidParts,
  viewHref,
  viewOf,
  wordsOf,
} from "./report-model.js";

const target = (type, extra = {}) => ({
  type,
  id: "11111111-0000-4000-8000-000000000001",
  isDeleted: false,
  excerpt: "نص",
  currentExcerpt: "نص",
  link: null,
  owner: { userId: "u-1", userName: "mona", displayName: "منى" },
  ...extra,
});
const report = (type, extra = {}, targetExtra = {}) => ({
  id: "r-1",
  status: "Open",
  action: null,
  resolvedAt: null,
  openReportsOnTarget: 1,
  target: target(type, targetExtra),
  ...extra,
});

test("the address gives the view; anything else is the first page of the open ones", () => {
  const view = (query) => viewOf(new URLSearchParams(query));
  assert.deepEqual(view(""), { status: "open", page: 1 });
  assert.deepEqual(view("status=resolved&page=3"), { status: "resolved", page: 3 });
  for (const query of ["status=toString&page=0", "status=Open&page=-2", "page=abc", "page="]) {
    assert.deepEqual(view(query), { status: "open", page: 1 }, query);
  }
  assert.equal(viewHref("/admin/reports", { status: "open", page: 1 }), "/admin/reports");
  assert.equal(viewHref("/admin/reports", { status: "open", page: 2 }), "/admin/reports?page=2");
  assert.equal(viewHref("/admin/reports", { status: "all", page: 3 }), "/admin/reports?status=all&page=3");
});

test("a text that is as it was is shown once; one that changed or went says so", () => {
  assert.deepEqual(wordsOf(target("Comment")), { text: "نص", now: null, isGone: false, isCut: false });
  assert.deepEqual(wordsOf(target("Comment", { currentExcerpt: "غيره" })), { text: "نص", now: "غيره", isGone: false, isCut: false });
  assert.deepEqual(wordsOf(target("Review", { excerpt: null, currentExcerpt: null })), { text: "", now: null, isGone: false, isCut: false });
  assert.deepEqual(wordsOf(target("Post", { isDeleted: true, currentExcerpt: null })), { text: "نص", now: null, isGone: true, isCut: false });
});

test("a list kept with its description and given back with its name is the same list", () => {
  assert.equal(wordsOf(target("ReadingList", { excerpt: "ليالي: روايات قصيرة", currentExcerpt: "ليالي" })).now, null);
  assert.equal(wordsOf(target("ReadingList", { excerpt: "ليالي: روايات قصيرة", currentExcerpt: "نهارات" })).now, "نهارات");
});

test("a member's words that the API cut say so", () => {
  const cut = `${"س".repeat(499)}…`;
  assert.equal(wordsOf(target("Comment", { excerpt: cut, currentExcerpt: cut })).isCut, true);
  assert.equal(wordsOf(target("Comment", { excerpt: "وبعدين…", currentExcerpt: "وبعدين…" })).isCut, false);
});

test("what Sardawi said is shown whole as long as it is there, though the report keeps it shortened", () => {
  const asked = "س".repeat(300);
  const told = "ك".repeat(8000);
  const whole = `${asked}\n${told}`;
  const kept = `${asked.slice(0, 149)}…\n${told.slice(0, 3848)}…`;
  assert.deepEqual(wordsOf(target("SardawiAnswer", { excerpt: kept, currentExcerpt: whole })), { text: whole, now: null, isGone: false, isCut: false });
  assert.deepEqual(wordsOf(target("SardawiAnswer", { excerpt: kept, currentExcerpt: null, isDeleted: true })), { text: kept, now: null, isGone: true, isCut: true });
  assert.equal(wordsOf(target("SardawiAnswer", { excerpt: "سؤال\nجواب", currentExcerpt: "سؤال\nجواب آخر" })).now, "سؤال\nجواب آخر");
});

test("an answer is its question and all that follows; suggestions are the wish, then each novel with its reason", () => {
  assert.deepEqual(saidParts("SardawiAnswer", "ليه؟\nلأنه: خاف.\n\nثم رجع."), { asked: "ليه؟", told: "لأنه: خاف.\n\nثم رجع." });
  assert.deepEqual(saidParts("SardawiFind", "عايزة بحر\nبيت التل: فيها بحر أزرق.\nوميناء.\n: بلا اسم.\nالمرسى:"), {
    asked: "عايزة بحر",
    novels: [
      { title: "بيت التل", why: "فيها بحر أزرق.\nوميناء." },
      { title: "", why: "بلا اسم." },
      { title: "المرسى", why: "" },
    ],
  });
  // A second «: » may be the title's or the reason's: it isn't cut, rather than in the wrong place.
  assert.deepEqual(saidParts("SardawiFind", "عايزة بحر\nالموج: الجزء الأول: فيها بحر.\nوميناء."), {
    asked: "عايزة بحر",
    novels: [{ title: null, why: "الموج: الجزء الأول: فيها بحر.\nوميناء." }],
  });
  assert.deepEqual(saidParts("SardawiFind", "عايزة بحر"), { asked: "عايزة بحر", novels: [] });
});

test("only what the server allows for the kind is offered", () => {
  for (const type of ["Comment", "Review", "Post", "Novel", "ReadingList", "GiftMessage"]) {
    assert.deepEqual(actionsFor(report(type), "me"), ["Dismiss", "RemoveContent", "SuspendUser"], type);
  }
  assert.deepEqual(actionsFor(report("User"), "me"), ["Dismiss", "SuspendUser"]);
  for (const type of ["SardawiAnswer", "SardawiFind"]) {
    assert.deepEqual(actionsFor(report(type, {}, { owner: null }), "me"), ["Dismiss", "RemoveContent"], type);
  }
  assert.deepEqual(actionsFor(report("Sticker", {}, { owner: null }), "me"), ["Dismiss"]);
  assert.equal(kindKey("Sticker"), "other");
  assert.equal(kindKey("toString"), "other");
});

test("the reasons are in the words readers choose from", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const chosen = [...read("../../../hooks/moderation/useCreateReport.js").matchAll(/value: "(\w+)", label: "([^"]+)"/g)];
  const { reasons } = JSON.parse(read("../../../locale/ar/reports.json")).reports;
  assert.ok(chosen.length >= 7, "the reasons were read");
  assert.deepEqual(reasons, Object.fromEntries(chosen.map(([, value, label]) => [value, label])));
  for (const value of Object.keys(reasons)) assert.equal(reasonKey(value), value);
  assert.equal(reasonKey("Nonsense"), "Other");
});

test("nothing is offered that has nothing left to do, nor the admin's own account", () => {
  assert.deepEqual(actionsFor(report("Comment", {}, { isDeleted: true }), "me"), ["Dismiss", "SuspendUser"]);
  assert.deepEqual(actionsFor(report("Comment"), "U-1"), ["Dismiss", "RemoveContent"]);
  const owner = { userId: "u-1", userName: "mona", displayName: "منى", isSuspended: true };
  assert.deepEqual(actionsFor(report("User", {}, { owner: { ...owner, suspendedPermanently: true } }), "me"), ["Dismiss"]);
  assert.deepEqual(actionsFor(report("User", {}, { owner: { ...owner, suspendedUntil: "2027-01-01T00:00:00Z" } }), "me"), ["Dismiss", "SuspendUser"]);
  assert.deepEqual(actionsFor(report("Comment", {}, { owner: { userId: "u-2", userName: "deleted-3f2a9c1b7d4e" } }), "me"), ["Dismiss", "RemoveContent"]);
  assert.equal(isDeletedUser({ userName: "deleted-3f2a9c1b7d4e" }), true);
  assert.equal(isDeletedUser(null), false);
  // A closed one: what is left to do of it.
  assert.deepEqual(actionsFor(report("Comment", { status: "Resolved", action: "RemoveContent" }, { isDeleted: true }), "me"), ["SuspendUser"]);
});

test("an action closes every open report on the same thing and leaves the rest", () => {
  const other = "22222222-0000-4000-8000-000000000002";
  const page = {
    totalItemsCount: 9,
    totalPages: 1,
    items: [
      report("Comment", { id: "a", openReportsOnTarget: 2 }),
      report("Comment", { id: "b", openReportsOnTarget: 2 }, { id: target("Comment").id.toUpperCase() }),
      report("Review", { id: "c" }),
      report("Comment", { id: "d" }, { id: other }),
    ],
  };
  const shown = page.items[0];
  const removed = afterAction(page, { report: shown, action: "RemoveContent", result: { resolvedReports: 2, contentRemoved: true }, filter: "open", now: "2026-12-24T10:00:00Z" });
  assert.deepEqual(removed.items.map((item) => item.status), ["Resolved", "Resolved", "Open", "Open"]);
  assert.deepEqual(removed.items.map((item) => item.target.isDeleted), [true, true, false, false]);
  assert.deepEqual(removed.items.map((item) => item.openReportsOnTarget), [0, 0, 1, 1]);
  assert.equal(removed.items[0].resolvedAt, "2026-12-24T10:00:00Z");
  assert.equal(removed.totalItemsCount, 7);
  assert.equal(page.items[0].status, "Open", "the page it was made from is as it was");

  const result = { resolvedReports: 2, suspendedUserId: "U-1", suspendedUntil: "2026-12-31T10:00:00Z", suspendedPermanently: false };
  const suspended = afterAction(page, { report: shown, action: "SuspendUser", result, filter: "all", now: "2026-12-24T10:00:00Z" });
  assert.deepEqual(suspended.items.map((item) => item.target.owner.isSuspended), [true, true, true, true]);
  assert.equal(suspended.items[0].target.isDeleted, false);
  assert.equal(suspended.totalItemsCount, 9);

  assert.equal(afterAction(page, { report: shown, action: "Dismiss", result: { resolvedReports: 2 }, filter: "open", now: "" }).items[0].status, "Dismissed");
});

test("a closed report keeps how it was closed when more is done about it", () => {
  const page = { totalItemsCount: 1, items: [report("Comment", { status: "Resolved", action: "RemoveContent", openReportsOnTarget: 0 }, { isDeleted: true })] };
  const next = afterAction(page, { report: page.items[0], action: "SuspendUser", result: { resolvedReports: 0, suspendedUserId: "u-1", suspendedPermanently: true }, filter: "resolved", now: "" });
  assert.equal(next.items[0].action, "RemoveContent");
  assert.equal(next.items[0].target.owner.suspendedPermanently, true);
});

test("days are typed in either digits, from 1 to 3650", () => {
  assert.equal(daysTyped("14"), 14);
  assert.equal(daysTyped(" ١٤ "), 14);
  assert.equal(daysTyped("3650"), 3650);
  for (const text of ["", "0", "3651", "-3", "1.5", "7 أيام", "999999"]) assert.equal(daysTyped(text), null, text);
});

test("only a path of this site is linked", () => {
  assert.equal(placeOf("/novel/x/chapter/y"), "/novel/x/chapter/y");
  for (const link of [null, "", "//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)"]) assert.equal(placeOf(link), null, String(link));
  assert.deepEqual(["/novel/x/chapter/y", "/novel/x", "/profile/m", "/reading-list/1", "/x"].map(placeKey), ["chapter", "novel", "profile", "list", "other"]);
});

test("every refusal has words that help, and the API's own are used only when they are for people", () => {
  assert.equal(refusalOf({ code: "Offline" }, "Dismiss"), "offline");
  assert.equal(refusalOf({ code: "Unreachable" }, "Dismiss"), "unsure");
  assert.equal(refusalOf({ code: "ServerError", status: 500 }, "Dismiss"), "unsure");
  assert.equal(refusalOf({ code: "ReportNotFound", status: 404 }, "Dismiss"), "reportGone");
  assert.equal(refusalOf({ code: "UserNotFound", status: 404 }, "SuspendUser"), "userGone");
  assert.equal(refusalOf({ code: "CannotSuspendSelf", status: 400 }, "SuspendUser"), "self");
  assert.equal(refusalOf({ code: "InvalidAction", status: 400 }, "SuspendUser"), "cantSuspend");
  assert.equal(refusalOf({ code: "InvalidAction", status: 400 }, "RemoveContent"), "cantRemove");
  assert.equal(refusalOf({ status: 401 }, "Dismiss"), "signedOut");
  assert.equal(refusalOf({ status: 403 }, "Dismiss"), "notAllowed");
  assert.equal(refusalOf({ code: "ValidationFailed", status: 400, message: "مدة الإيقاف بين 1 و3650 يوماً" }, "SuspendUser"), null);
  assert.equal(refusalOf({ code: "ValidationFailed", status: 400, message: "الإجراء غير صالح: Dismiss أو RemoveContent" }, "Dismiss"), "other");
  assert.equal(isListStale("unsure"), true);
  assert.equal(isListStale("offline"), false);
});
