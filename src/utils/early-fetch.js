import { BASE_URL } from "../constants/base-url.js";

// Requests that index.html starts while the app's code is still downloading (an inline script fills
// window.__sardEarly with { url: Promise<json> }), so the first screen's data is not held up behind the app's
// JavaScript. The home asks for its rankings (the trending one feeds its featured novel, the page's LCP); the novel page's
// route asks for its novel the same way (startNovelEarly, novel-early.js).

/** A site-wide ranking, the way useGetRankings asks for it. */
export const rankingsUrl = (rankingType, pageSize = 10, pageNumber = 1) =>
  `${BASE_URL}/api/rankings/site-wide/${rankingType}?${new URLSearchParams({
    PageSize: String(pageSize),
    PageNumber: String(pageNumber),
  })}`;

const early = () => (typeof window === "undefined" ? undefined : window.__sardEarly);

// An answer nobody took (the page found the data in its cache) must not stand in for a later request, which comes after
// a change the page made (a review, a gift) and wants the API's new state (Phase 1B review, M1). So whoever starts a
// request can say until when its answer may be handed over: window.__sardEarlyUntil[url], a Date.now() time, set when
// the answer arrives (startNovelEarly: ten seconds after). A request still on its way, or one without that time (the
// home's, taken by its first render), is handed over whenever asked.
const until = () => (typeof window === "undefined" ? undefined : window.__sardEarlyUntil);

const expired = (url, now) => {
  const time = until()?.[url];
  return typeof time === "number" && now > time;
};

/** The early request for `url`, still kept for whoever takes it, or null (also when its answer has expired). */
export const peekEarly = (url, now = Date.now()) => (expired(url, now) ? null : (early()?.[url] ?? null));

/**
 * The early request for `url`, handed over once (a later fetch asks the API again), or null. An expired answer is
 * dropped instead, and the caller asks the API.
 */
export const takeEarly = (url, now = Date.now()) => {
  const requests = early();
  const request = requests?.[url] ?? null;
  const stale = expired(url, now);
  if (request) delete requests[url];
  const times = until();
  if (times) delete times[url];
  return stale ? null : request;
};
