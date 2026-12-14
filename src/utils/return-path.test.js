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
