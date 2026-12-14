/* global Buffer */
// Unit tests for src/utils/recent-sign-in.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RECENT_SIGN_IN_SECONDS,
  readSignIn,
  rememberSignIn,
  signedInRecently,
  tokenIssuedAt,
} from "./recent-sign-in.js";

// A JWT with this payload (base64url, no padding); the signature is not read.
const token = (payload) => {
  const part = (object) => Buffer.from(JSON.stringify(object)).toString("base64url");
  return `${part({ alg: "HS256", typ: "JWT" })}.${part(payload)}.signature`;
};

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const seconds = NOW / 1000;

test("tokenIssuedAt reads iat, and null for anything else", () => {
  assert.equal(tokenIssuedAt(token({ iat: seconds, sub: "u1" })), seconds);
  // base64url characters (- and _) and a payload that needs padding.
  assert.equal(tokenIssuedAt(token({ iat: 1765713600, name: "ليلى ~~~ ???" })), 1765713600);
  assert.equal(tokenIssuedAt(token({ sub: "u1" })), null);
  assert.equal(tokenIssuedAt(token({ iat: "soon" })), null);
  assert.equal(tokenIssuedAt("not-a-token"), null);
  assert.equal(tokenIssuedAt(""), null);
  assert.equal(tokenIssuedAt(null), null);
});

test("signedInRecently: under 9 minutes since the sign-in", () => {
  assert.equal(RECENT_SIGN_IN_SECONDS, 540);
  assert.equal(signedInRecently(token({ iat: seconds - 60 }), NOW), true);
  assert.equal(signedInRecently(token({ iat: seconds - 539 }), NOW), true);
  assert.equal(signedInRecently(token({ iat: seconds - 540 }), NOW), false);
  assert.equal(signedInRecently(token({ iat: seconds - 3600 }), NOW), false);
  assert.equal(signedInRecently(token({ sub: "u1" }), NOW), false);
  assert.equal(signedInRecently(null, NOW), false);
  assert.equal(signedInRecently("visual-token", NOW), false);
});

// The device's clock against the server's: a sign-in received at device time `receivedAt` whose token the server
// issued at `iat`.
const MINUTE = 60 * 1000;

test("a clock set 15 minutes fast: a fresh token still counts, measured from when this browser received it", () => {
  const issued = token({ iat: seconds });
  const receivedAt = NOW + 15 * MINUTE; // the device thinks it is 15 minutes later than the server does
  const saved = { iat: seconds, receivedAt };
  // On the token's iat alone it would already look old.
  assert.equal(signedInRecently(issued, receivedAt + 5000, null), false);
  assert.equal(signedInRecently(issued, receivedAt + 5000, saved), true);
  assert.equal(signedInRecently(issued, receivedAt + 8 * MINUTE, saved), true);
  assert.equal(signedInRecently(issued, receivedAt + 9 * MINUTE, saved), false);
});

test("a clock set 15 minutes slow: an old sign-in doesn't count, however early the device thinks it is", () => {
  const issued = token({ iat: seconds });
  const receivedAt = NOW - 15 * MINUTE;
  const saved = { iat: seconds, receivedAt };
  // On the token's iat alone 20 minutes later would still look recent.
  assert.equal(signedInRecently(issued, receivedAt + 20 * MINUTE, null), true);
  assert.equal(signedInRecently(issued, receivedAt + 20 * MINUTE, saved), false);
  assert.equal(signedInRecently(issued, receivedAt + MINUTE, saved), true);
});

test("a note about another token is ignored: the token's own iat decides", () => {
  const issued = token({ iat: seconds - 3600 });
  assert.equal(signedInRecently(issued, NOW, { iat: seconds, receivedAt: NOW - 1000 }), false);
  const fresh = token({ iat: seconds - 60 });
  assert.equal(signedInRecently(fresh, NOW, { iat: seconds - 7200, receivedAt: NOW - 1000 }), true);
});

test("rememberSignIn notes the token's iat and the browser's time; readSignIn reads it back", () => {
  const items = new Map();
  globalThis.localStorage = {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
  try {
    assert.equal(readSignIn(), null);
    rememberSignIn(token({ iat: seconds }), NOW + 15 * MINUTE);
    assert.deepEqual(readSignIn(), { iat: seconds, receivedAt: NOW + 15 * MINUTE });
    assert.equal(signedInRecently(token({ iat: seconds }), NOW + 16 * MINUTE), true);
    // A token without iat notes nothing.
    rememberSignIn("visual-token", NOW);
    assert.deepEqual(readSignIn(), { iat: seconds, receivedAt: NOW + 15 * MINUTE });
    items.set("sard-signed-in-at", "{broken");
    assert.equal(readSignIn(), null);
    globalThis.localStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    };
    assert.doesNotThrow(() => rememberSignIn(token({ iat: seconds }), NOW));
    assert.equal(readSignIn(), null);
  } finally {
    delete globalThis.localStorage;
  }
});
