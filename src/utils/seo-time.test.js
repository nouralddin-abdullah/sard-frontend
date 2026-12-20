// toIso reads the API's own time format without a Date (the worker's sitemap formats about 2,000 times per build on a
// 10 ms CPU budget). Its result must stay exactly what Date gives, including the cases Date rolls over or rejects.
import test from "node:test";
import assert from "node:assert/strict";
import { toIso } from "./seo.js";

const viaDate = (value) => {
  if (!value) return undefined;
  const s = String(value);
  const date = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

test("toIso gives what Date gives on the API's times and on the edge cases", () => {
  const cases = [
    "2026-12-11T19:54:06.1345187", "2025-12-02T04:25:32.519581Z", "2026-12-01T00:00:00", "2026-12-20T10:45:48.9999999",
    "2026-12-11T19:54:06.1", "2026-12-11T19:54:06+02:00", "2026-12-11T19:54:06z", "2026-12-11",
    "2026-02-30T00:00:00", "2024-02-29T23:59:59", "2023-02-29T00:00:00", "2100-02-29T00:00:00", "2000-02-29T00:00:00",
    "2026-12-11T24:00:00", "2026-12-11T19:60:00", "2026-13-01T00:00:00", "0999-01-01T00:00:00", "bad", "", null, undefined, 0,
  ];
  for (const value of cases) assert.equal(toIso(value), viaDate(value), JSON.stringify(value));
});

test("toIso gives what Date gives on 50,000 random API-like times", () => {
  let seed = 9;
  const next = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const pad = (n, width) => String(n).padStart(width, "0");
  for (let i = 0; i < 50000; i += 1) {
    const fraction = next(3) ? `.${next(10 ** (1 + next(7)))}` : "";
    const value = `${1990 + next(60)}-${pad(1 + next(12), 2)}-${pad(1 + next(31), 2)}T${pad(next(25), 2)}:${pad(next(61), 2)}:${pad(next(61), 2)}${fraction}${next(4) ? "" : "Z"}`;
    assert.equal(toIso(value), viaDate(value), value);
  }
});
