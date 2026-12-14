/* global Buffer */
// Unit tests for src/utils/recent-sign-in.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { RECENT_SIGN_IN_SECONDS, signedInRecently, tokenIssuedAt } from "./recent-sign-in.js";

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
