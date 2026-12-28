import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { badgeLabel } from "./name-badge.js";

const { ui } = JSON.parse(readFileSync(new URL("../locale/ar/translation.json", import.meta.url), "utf8"));
const t = (key, values) => ui.badge[key.replace("ui.badge.", "")].replace(/{{(\w+)}}/g, (_, name) => values[name]);

test("a badge beside a name is told by its name and level; the first level isn't said, as it may be the only one", () => {
  assert.equal(badgeLabel(t, { key: "reader", level: 2, name: "القارئ" }), "شارة القارئ، المستوى 2");
  assert.equal(badgeLabel(t, { key: "first-ones", level: 1, name: "من الأوائل" }), "شارة من الأوائل");
  for (const none of [null, undefined, {}]) assert.equal(badgeLabel(t, none), "");
});
