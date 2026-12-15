// The default head that /login and /register put back (default-head.js) is index.html's, tag for tag: npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_META, DEFAULT_TITLE } from "./default-head.js";

const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]));

test("the same data-rh meta tags as index.html, in its order", () => {
  const tags = [...html.matchAll(/<meta\s[^>]*data-rh="true"[^>]*>/g)].map((match) => {
    const { "data-rh": _marker, ...rest } = attributes(match[0]);
    return rest;
  });
  assert.ok(tags.length > 10, "index.html's defaults were found");
  assert.deepEqual(DEFAULT_META, tags);
});

test("the same title as index.html", () => {
  assert.equal(html.match(/<title>([^<]*)<\/title>/)[1], DEFAULT_TITLE);
});

test("no canonical and no og:url: the shell is served for every address", () => {
  assert.ok(!/<link[^>]*rel="canonical"/.test(html));
  assert.ok(DEFAULT_META.every((tag) => tag.property !== "og:url" && tag.name !== "canonical"));
});
