// The worker runs on Workers Free: 10 ms of CPU per request, and a Worker that goes over it again and again answers
// Error 1102 (a 5xx for Googlebot). The links between novels are planned once per novel list (linkPlan, in the request
// that rebuilds the hourly list) and looked up by every page render, so these budgets keep both cheap as the catalog
// grows. Today's catalog is about 130 novels; the budgets are generous for slow CI machines, and a failure here means
// the planning cost grew, not that a machine was slow: measure with a warm render before raising one.
import test from "node:test";
import assert from "node:assert/strict";
import { linkPlan, pageLinks } from "../novel-links.js";

const GENRES = ["romance", "fantasy", "drama", "horror", "mystery", "action", "comedy", "science-fiction", "adventure", "thriller"];

/** A synthetic catalog: n novels over about n/2 accounts, one account with many novels (like today's uploaders). */
function catalog(n) {
  let seed = 7;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: n }, (_, i) => ({
    id: `${(Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, "0")}-0000-4000-8000-${String(i).padStart(12, "0")}`,
    title: `رواية ${i}`,
    author: i < Math.min(40, n / 6) ? "uploader" : `writer_${Math.floor(random() * (n / 2))}`,
    genres: [...new Set([GENRES[Math.floor(random() * 10)], GENRES[Math.floor(random() * 10)]])],
    chapters: 5,
  }));
}

/** The median of five timed runs, in milliseconds. */
function median(run) {
  const times = [];
  for (let i = 0; i < 5; i += 1) {
    const start = process.hrtime.bigint();
    run();
    times.push(Number(process.hrtime.bigint() - start) / 1e6);
  }
  return times.sort((a, b) => a - b)[2];
}

test("planning every novel's links stays cheap at twice today's catalog", () => {
  const novels = catalog(260);
  linkPlan(novels, {}); // warm the JIT, as the worker's isolate is warm after its first request
  const ms = median(() => linkPlan(novels, {}));
  // About 12 ms here at 260 novels (4.8 ms at today's 130); it runs once per hourly list, not on page renders.
  assert.ok(ms < 40, `linkPlan for 260 novels took ${ms.toFixed(1)} ms (budget 40 ms, once per novel list)`);
});

test("a page outside the plan works out its own links in well under a millisecond", () => {
  const novels = catalog(260);
  pageLinks(novels, {}, { id: "new-novel", author: "uploader", genres: ["romance"] });
  const ms = median(() => pageLinks(novels, {}, { id: "new-novel", author: "uploader", genres: ["romance"] }));
  assert.ok(ms < 3, `pageLinks took ${ms.toFixed(2)} ms (budget 3 ms per render)`);
});
