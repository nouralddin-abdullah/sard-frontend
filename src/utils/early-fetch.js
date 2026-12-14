import { BASE_URL } from "../constants/base-url.js";

// Requests that index.html starts while the app's code is still downloading (an inline script fills
// window.__sardEarly with { url: Promise<json> }), so the first screen's data is not held up behind the app's
// JavaScript. Today only the home asks for one: the trending ranking that feeds its featured novel (the page's LCP).

/** A site-wide ranking, the way useGetRankings asks for it. */
export const rankingsUrl = (rankingType, pageSize = 10, pageNumber = 1) =>
  `${BASE_URL}/api/rankings/site-wide/${rankingType}?${new URLSearchParams({
    PageSize: String(pageSize),
    PageNumber: String(pageNumber),
  })}`;

const early = () => (typeof window === "undefined" ? undefined : window.__sardEarly);

/** The early request for `url`, still kept for whoever takes it, or null. */
export const peekEarly = (url) => early()?.[url] ?? null;

/** The early request for `url`, handed over once (a later fetch asks the API again), or null. */
export const takeEarly = (url) => {
  const requests = early();
  const request = requests?.[url] ?? null;
  if (request) delete requests[url];
  return request;
};
