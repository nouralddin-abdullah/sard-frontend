/* global process */
import { test, expect } from "@playwright/test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { ROUTES, diffLines, guardNetwork, settledHead, sortKeys } from "./seo-meta/harness.js";

// SEO meta regression guard for the web redesign (docs/design/page-inventory.md §5.0 check C6, design system §16).
//
// Every representative route is loaded from a production build with the API mocked (tests/seo-meta/fixtures, served by
// tests/seo-meta/harness.js), and the head react-helmet-async leaves behind is compared with tests/seo-meta/golden.json,
// which was captured from commit 1bdbad0, before the redesign changed any page. These must stay equal: title,
// description, canonical, robots, every og:* and twitter:* tag, the JSON-LD blocks (parsed), the other tags Helmet
// manages (data-rh: keywords, author, article:*), and <html lang dir>. A tag that appears twice where it appeared once
// is a change too. A failure lists each route's differences as "field: golden -> now".
//
// h1: a page that had exactly one h1 must keep it with the same text (C7). The redesign gives every page exactly one h1
// (DS §16: home and profile have none today; the help article and /metwekpeida have two), so on pages that had 0 or 2+
// the count is only recorded, as a "h1 count" annotation and a log line, never a failure. Only the page's own h1s
// count: before the redesign the logo «سَرْد» is an h1 inside the home link on most pages; golden.json keeps it apart
// (h1.logo) and nothing checks it, since the new header has no h1.
//
// Nothing reaches production: API calls are answered from the fixtures, and an API call without one (or a data request
// to any other host) fails the test: add it to API_ROUTES in harness.js. Images get a 1x1 PNG; any other outside
// request is aborted and annotated.
//
// Changing meta on purpose? Update the golden file deliberately and review its diff:
//   UPDATE_SEO_GOLDEN=1 npx playwright test tests/seo-meta.build.spec.js --project=chromium-build --trace off
// (add --grep <route name> to refresh some routes only; a full run also drops routes no longer listed; set
// SEO_GOLDEN_SOURCE="<what was built>" to record it in the file). Runs against a production build (playwright.config.js:
// the dev server drops react-helmet-async's tags).

const GOLDEN_FILE = new URL("./seo-meta/golden.json", import.meta.url);
const UPDATE = process.env.UPDATE_SEO_GOLDEN === "1";
const golden = existsSync(GOLDEN_FILE) ? JSON.parse(readFileSync(GOLDEN_FILE, "utf8")) : {};

/** The fields that must not change. */
const ASSERTED = ["title", "description", "canonical", "robots", "og", "twitter", "jsonLd", "otherHelmetTags", "html"];
const pick = (head) => Object.fromEntries(ASSERTED.map((field) => [field, head[field] ?? null]));

const captured = {};
let updateFailed = false;

// Updating collects every route in one worker and writes the file once, after the last route.
test.describe.configure({ mode: UPDATE ? "serial" : "parallel" });
// Dates in the tags (article:published_time, datePublished) must not depend on the machine's time zone.
test.use({ timezoneId: "UTC" });

test.afterEach(async () => {
  if (test.info().status !== test.info().expectedStatus) updateFailed = true;
});

test.afterAll(async () => {
  if (!UPDATE) return;
  if (updateFailed) {
    console.log("UPDATE_SEO_GOLDEN: a route failed, tests/seo-meta/golden.json was not written.");
    return;
  }
  const complete = ROUTES.every((route) => captured[route.name]);
  const { _about: _previousAbout, _capturedFrom: previousSource, ...previous } = golden;
  const routes = complete ? captured : { ...previous, ...captured };
  const source = process.env.SEO_GOLDEN_SOURCE || "the working tree";
  const about =
    "Head tags of each route in tests/seo-meta/harness.js as react-helmet-async leaves them, with the API mocked by " +
    "tests/seo-meta/fixtures. Compared by tests/seo-meta.build.spec.js; rewritten only by UPDATE_SEO_GOLDEN=1.";
  const capturedFrom =
    complete || !previousSource ? source : `${previousSource}; then ${Object.keys(captured).join(", ")} from ${source}`;
  writeFileSync(GOLDEN_FILE, `${JSON.stringify({ _about: about, _capturedFrom: capturedFrom, ...sortKeys(routes) }, null, 2)}\n`);
  console.log(`UPDATE_SEO_GOLDEN: wrote ${Object.keys(captured).length} route(s) to tests/seo-meta/golden.json.`);
});

for (const route of ROUTES) {
  test(`${route.name}: ${decodeURI(route.path)}`, async ({ page, baseURL }) => {
    const network = await guardNetwork(page, baseURL);
    const response = await page.goto(route.path);
    expect(response?.status(), `${route.path} answers`).toBe(200);
    const head = await settledHead(page);

    expect(network.unmocked, `API calls with no fixture on ${route.path}: add them to tests/seo-meta/harness.js`).toEqual([]);
    if (network.blocked.length) {
      test.info().annotations.push({ type: "blocked requests", description: network.blocked.join(", ") });
    }

    if (UPDATE) {
      captured[route.name] = sortKeys({ path: route.path, ...head });
      return;
    }

    const expected = golden[route.name];
    expect(expected, `${route.name} is not in tests/seo-meta/golden.json (UPDATE_SEO_GOLDEN=1 adds it)`).toBeTruthy();
    expect(route.path, `${route.name}'s URL changed since the golden capture (UPDATE_SEO_GOLDEN=1 after review)`).toBe(expected.path);

    const differences = diffLines(pick(expected), pick(head));

    // The page's own h1s; the old logo h1 (inside the home link) is left out (harness.js readHead). Whitespace is
    // ignored: "مساعدة؟نحن" and "مساعدة؟ نحن" are the same heading.
    const before = expected.h1.page;
    const now = head.h1.page;
    const words = (texts) => texts.map((text) => text.replace(/\s+/g, "")).join("\n");
    if (before.length === 1 && words(now) !== words(before)) {
      differences.push(
        `h1 (the page had exactly one; it must keep exactly one, with this text, check C7):\n` +
          `      golden: ${JSON.stringify(before)}\n      now:    ${JSON.stringify(now)}`
      );
    }
    if (before.length !== 1) {
      const note =
        `${decodeURI(route.path)}: ${before.length} h1 before the redesign ${JSON.stringify(before)}, ` +
        `${now.length} now ${JSON.stringify(now)} (the redesign intends exactly one)`;
      test.info().annotations.push({ type: "h1 count", description: note });
      console.log(`h1 count: ${note}`);
    }
    if (differences.length) {
      throw new Error(
        `SEO meta of ${decodeURI(route.path)} differs from tests/seo-meta/golden.json (${differences.length}):\n` +
          `  ${differences.join("\n  ")}\n` +
          `If the change is deliberate, refresh the golden file with UPDATE_SEO_GOLDEN=1 (see the top of this spec).`
      );
    }
  });
}
