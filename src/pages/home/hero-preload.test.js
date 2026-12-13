// Unit tests for src/pages/home/hero-preload.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HERO_COVER_SIZES, HOME_TRENDING_URL } from "./hero-preload.js";

test("index.html asks early for exactly the trending list the home requests", () => {
  const html = readFileSync(new URL("../../../index.html", import.meta.url), "utf8");
  assert.equal(HOME_TRENDING_URL, "https://api-sareed.runasp.net/api/rankings/site-wide/Trending?PageSize=26&PageNumber=1");
  assert.ok(html.includes(`var url = "${HOME_TRENDING_URL}";`), "the inline script's URL matches HOME_TRENDING_URL");
});

test("the preloaded cover is chosen with the hero's own sizes", () => {
  assert.equal(HERO_COVER_SIZES, "(min-width:1024px) 240px, 144px");
});
