// Unit tests for src/utils/return-path.js: npm run test:unit (node --test, no dependency).
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { peekReturnPath, rememberReturnPath, takeReturnPath } from "./return-path.js";

const memoryStorage = () => {
  const items = new Map();
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
};

beforeEach(() => {
  globalThis.sessionStorage = memoryStorage();
});
afterEach(() => {
  delete globalThis.sessionStorage;
});

test("a remembered page is peeked as often as needed, then taken once", () => {
  rememberReturnPath("/settings");
  assert.equal(peekReturnPath(), "/settings");
  assert.equal(peekReturnPath(), "/settings");
  assert.equal(takeReturnPath(), "/settings");
  assert.equal(takeReturnPath(), null);
  assert.equal(peekReturnPath(), null);
});

test("only the listed pages are remembered", () => {
  rememberReturnPath("https://evil.example/");
  assert.equal(takeReturnPath(), null);
  rememberReturnPath("/delete-account");
  assert.equal(takeReturnPath(), "/delete-account");
});

test("the competition page and the studio are remembered for a guest asked to sign in there (Phase 6B)", () => {
  rememberReturnPath("/contests/im-special");
  assert.equal(takeReturnPath(), "/contests/im-special");
  rememberReturnPath("/dashboard/works");
  assert.equal(takeReturnPath(), "/dashboard/works");
  rememberReturnPath("/contests/judging-criteria");
  assert.equal(takeReturnPath(), null);
});

test("after 15 minutes it is forgotten", () => {
  globalThis.sessionStorage.setItem(
    "sard-return-path",
    JSON.stringify({ path: "/library", at: Date.now() - 16 * 60 * 1000 })
  );
  assert.equal(peekReturnPath(), null);
  assert.equal(takeReturnPath(), null);
});

test("without storage nothing throws", () => {
  globalThis.sessionStorage = {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("SecurityError");
    },
    removeItem: () => {
      throw new Error("SecurityError");
    },
  };
  assert.doesNotThrow(() => rememberReturnPath("/settings"));
  assert.equal(peekReturnPath(), null);
  assert.equal(takeReturnPath(), null);
});

test("a novel's page in the studio is remembered, nothing else under /dashboard", () => {
  rememberReturnPath("/dashboard/works/5a000000-0000-4000-8000-000000000001/edit");
  assert.equal(takeReturnPath(), "/dashboard/works/5a000000-0000-4000-8000-000000000001/edit");
  rememberReturnPath("/dashboard/works/5a000000-0000-4000-8000-000000000001/edit/../../evil");
  assert.equal(takeReturnPath(), null);
  rememberReturnPath("/dashboard/works/not-an-id/edit");
  assert.equal(takeReturnPath(), null);
});
