// What the reports page works out from the API's answers (GET and PATCH /api/admin/reports), without React.
//
// A report: { id, reason, details, status: Open | Resolved | Dismissed, createdAt, reporter, target, openReportsOnTarget,
// action: Dismiss | RemoveContent | SuspendUser | AccountDeleted | null, resolvedAt }. Its target: { type, id, isDeleted,
// excerpt (what it said when it was reported), currentExcerpt (what it says now; null once gone), link, owner }.
// A kind or an action this page doesn't know (a newer server) still lists, under general words.

// `removable`: the API deletes it by a report. `said`: what Sardawi said, which nobody owns.
const KINDS = {
  Comment: { removable: true },
  Review: { removable: true },
  Post: { removable: true },
  User: {},
  Novel: { removable: true },
  ReadingList: { removable: true },
  GiftMessage: { removable: true },
  SardawiAnswer: { removable: true, said: true },
  SardawiFind: { removable: true, said: true },
};

const kindOf = (type) => (Object.hasOwn(KINDS, type) ? KINDS[type] : null);

/** The kind's name in the strings (reports.kinds.*): "other" for one this page doesn't know. */
export const kindKey = (type) => (kindOf(type) ? type : "other");

export const isSaid = (type) => Boolean(kindOf(type)?.said);

// In the words readers choose from when they report (hooks/moderation/useCreateReport; the test compares the two): its own
// copy, so that this page takes nothing out of a reader's page into a file of its own.
const REASONS = ["Spam", "Harassment", "Sexual", "Violence", "HateSpeech", "Spoiler", "Other"];

/** The reason's name in the strings (reports.reasons.*): "Other" for one this page doesn't know. */
export const reasonKey = (reason) => (REASONS.includes(reason) ? reason : "Other");

/** The most days a suspension can last (the API's). */
export const MAX_DAYS = 3650;

// The filters: ?status= in this page's address, and the API's name.
const STATUSES = { open: "Open", resolved: "Resolved", dismissed: "Dismissed", all: "All" };
export const FILTERS = Object.keys(STATUSES);
export const apiStatus = (filter) => STATUSES[filter];

/** The view an address asks for: ?status= and ?page=, anything else being the open reports' first page. */
export const viewOf = (params) => {
  const status = params.get("status");
  const page = Math.trunc(Number(params.get("page")));
  return { status: Object.hasOwn(STATUSES, status) ? status : "open", page: page >= 1 ? Math.min(page, 100_000) : 1 };
};

/** The address of a view, without what goes without saying (the open ones, the first page). */
export const viewHref = (pathname, { status, page = 1 }) => {
  const params = new URLSearchParams();
  if (status !== "open") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
};

// ─── What it said ───

const CUT = "…";
// How much of it the API gives: longer is cut there and ends with «…».
const MEMBER_LENGTH = 500;
const SAID_LENGTH = 4000;

/** Whether `kept` is `whole`, or its beginning cut with «…». */
const isStartOf = (kept, whole) => kept === whole || (kept.endsWith(CUT) && whole.startsWith(kept.slice(0, -CUT.length)));

/** What Sardawi was asked (one line) and what he said to it (all the rest). */
const splitSaid = (text) => {
  const end = text.indexOf("\n");
  return end === -1 ? { asked: text, told: "" } : { asked: text.slice(0, end).trim(), told: text.slice(end + 1).trim() };
};

/**
 * The novels he suggested: a line each, «title: why». A line without a title goes on with the reason before it. A title
 * may have «: » of its own («الموج: الجزء الأول»), and so may a reason: where there is more than one, nothing tells where
 * the title ends, so it is left whole as the reason, and the title is null.
 */
const novelsOf = (told) => {
  const novels = [];
  for (const line of told.split("\n")) {
    const colon = `${line} `.indexOf(": ");
    if (colon !== `${line} `.lastIndexOf(": ")) novels.push({ title: null, why: line.trim() });
    else if (colon !== -1) novels.push({ title: line.slice(0, colon).trim(), why: line.slice(colon + 1).trim() });
    else if (novels.length > 0) novels.at(-1).why += `\n${line}`;
    else if (line.trim()) novels.push({ title: "", why: line.trim() });
  }
  return novels;
};

/** What Sardawi said, in its parts: { asked, told } of an answer, { asked, novels } of what he suggested. */
export const saidParts = (type, text) => {
  const { asked, told } = splitSaid(text);
  return type === "SardawiFind" ? { asked, novels: novelsOf(told) } : { asked, told };
};

/** Whether the text now is the one that was reported, as far as what is kept of it tells. */
const isSame = (type, kept, now) => {
  if (kept === now) return true;
  // A list is kept with its description, and comes back with its name only.
  if (type === "ReadingList") return now !== "" && kept.startsWith(`${now}: `);
  if (!isSaid(type)) return false;
  const [then, whole] = [splitSaid(kept), splitSaid(now)];
  return isStartOf(then.asked, whole.asked) && isStartOf(then.told, whole.told);
};

// One character less: the API doesn't cut an emoji in half.
const isCut = (type, text) => text.endsWith(CUT) && text.length >= (isSaid(type) ? SAID_LENGTH : MEMBER_LENGTH) - 1;

/**
 * What to show of a target: `text`, as it was reported; `now`, what it says now when that is something else; `isGone`;
 * and `isCut`, when `text` is only a beginning. What Sardawi said is kept shortened when it is long, and comes back
 * whole as long as it is there: then the whole of it is the text.
 */
export const wordsOf = ({ type, excerpt, currentExcerpt, isDeleted }) => {
  const kept = (excerpt ?? "").trim();
  if (isDeleted) return { text: kept, now: null, isGone: true, isCut: isCut(type, kept) };
  const now = (currentExcerpt ?? "").trim();
  if (!isSame(type, kept, now)) return { text: kept, now, isGone: false, isCut: isCut(type, kept) };
  return isSaid(type) ? { text: now, now: null, isGone: false, isCut: false } : { text: kept, now: null, isGone: false, isCut: isCut(type, kept) };
};

// ─── Whose it is, and where ───

/** A deleted account keeps a row under a name only the server gives. */
export const isDeletedUser = (user) => Boolean(user?.userName?.startsWith("deleted-"));

/** A path of this site, or null: nothing else is linked. */
export const placeOf = (link) => (typeof link === "string" && /^\/(?![/\\])/.test(link) ? link : null);

/** What the link leads to, by its path: the strings' name for it (reports.places.*). */
export const placeKey = (link) => {
  if (/^\/novel\/[^/]+\/chapter\//.test(link)) return "chapter";
  if (/^\/novel\//.test(link)) return "novel";
  if (/^\/profile\//.test(link)) return "profile";
  if (/^\/reading-list\//.test(link)) return "list";
  return "other";
};

const sameId = (a, b) => Boolean(a) && Boolean(b) && String(a).toLowerCase() === String(b).toLowerCase();

const sameTarget = (a, b) => a.type === b.type && sameId(a.id, b.id);

// ─── What can be done ───

/** The id of a card's last part, its buttons or how it was closed: focus goes there when an action takes the buttons away. */
export const footerId = (report) => `report-${report.id}`;

/** The id of what holds the list: focus goes there when the whole card is gone, and the page stays where it was. */
export const LIST_ID = "reports-list";

export const isOpen = (report) => report.status === "Open";

/**
 * The actions to offer, in order. Dismissing is for an open report. Removing and suspending stay possible on a closed
 * one (the API allows it), so that a comment can go and its writer be suspended too; not when there is nothing left to
 * remove, nor anybody to suspend: Sardawi, a deleted account, one suspended for good, or the admin's own (`myId`).
 */
export const actionsFor = (report, myId) => {
  const { target } = report;
  const owner = target.owner;
  const actions = [];
  if (isOpen(report)) actions.push("Dismiss");
  if (kindOf(target.type)?.removable && !target.isDeleted) actions.push("RemoveContent");
  if (owner && !isSaid(target.type) && !isDeletedUser(owner) && !owner.suspendedPermanently && !sameId(owner.userId, myId)) {
    actions.push("SuspendUser");
  }
  return actions;
};

/** The days typed in the field (Western or Arabic digits), or null when they are no length the API takes. */
export const daysTyped = (text) => {
  const digits = text.trim().replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  const days = /^\d{1,5}$/.test(digits) ? Number(digits) : 0;
  return days >= 1 && days <= MAX_DAYS ? days : null;
};

/**
 * The page of reports after an action the server took (`result`: what PATCH answered): every open report on the same
 * thing is closed, what was removed is gone, and whoever was suspended is, on each of their reports. In the open list
 * the total goes down by what was closed.
 */
export const afterAction = (page, { report, action, result, filter, now }) => {
  const items = page.items.map((item) => {
    const isOnIt = sameTarget(item.target, report.target);
    let next = item;
    if (isOnIt) {
      next = { ...next, openReportsOnTarget: 0 };
      if (isOpen(item)) {
        next = { ...next, status: action === "Dismiss" ? "Dismissed" : "Resolved", action, resolvedAt: now };
      }
      if (action === "RemoveContent") {
        next = { ...next, target: { ...next.target, isDeleted: true, currentExcerpt: null, link: null } };
      }
    }
    if (action === "SuspendUser" && sameId(next.target.owner?.userId, result.suspendedUserId)) {
      const owner = {
        ...next.target.owner,
        isSuspended: true,
        suspendedUntil: result.suspendedUntil ?? null,
        suspendedPermanently: Boolean(result.suspendedPermanently),
      };
      next = { ...next, target: { ...next.target, owner } };
    }
    return next;
  });
  const closed = filter === "open" ? Number(result.resolvedReports) || 0 : 0;
  return { ...page, items, totalItemsCount: Math.max(0, page.totalItemsCount - closed) };
};

// ─── When the server refuses ───

/**
 * Why an action failed: the strings' name for it (reports.refused.*), or null when the server's own words do. `error`
 * has the API's `code` and `status`; one that never got an answer has the code Offline or Unreachable.
 */
export const refusalOf = (error, action) => {
  const { code, status } = error ?? {};
  if (code === "Offline") return "offline";
  if (code === "ReportNotFound") return "reportGone";
  if (code === "UserNotFound") return "userGone";
  if (code === "CannotSuspendSelf") return "self";
  if (code === "InvalidAction") return action === "SuspendUser" ? "cantSuspend" : action === "RemoveContent" ? "cantRemove" : "other";
  if (status === 401) return "signedOut";
  if (status === 403) return "notAllowed";
  if (status === 429) return "tooMany";
  if (!status || status >= 500) return "unsure";
  // The server's words are for people, unless they name something of the API's («SuspendUser»).
  return error.message && !/[A-Za-z]/.test(error.message) ? null : "other";
};

/** The failures after which the list may not be as it is shown. */
export const isListStale = (refusal) => ["reportGone", "userGone", "signedOut", "notAllowed", "unsure", "other"].includes(refusal);
