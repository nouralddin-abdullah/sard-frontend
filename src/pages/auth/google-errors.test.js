// Unit tests for src/pages/auth/google-errors.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { googleFailureReason } from "./google-errors.js";

test("each code the API's callback sends has an Arabic reason", () => {
  assert.equal(googleFailureReason("access_denied"), "cancelled");
  assert.equal(googleFailureReason("server_error"), "unavailable");
  assert.equal(googleFailureReason("temporarily_unavailable"), "unavailable");
  assert.equal(googleFailureReason("consent_required"), "interaction");
  assert.equal(googleFailureReason("no_code"), "incomplete");
  assert.equal(googleFailureReason("redirect_uri_mismatch"), "setup");
  assert.equal(googleFailureReason("auth_failed"), "failed");
  assert.equal(googleFailureReason("ACCESS_DENIED"), "cancelled");
});

test("an unknown code gets the general reason; none gets none", () => {
  assert.equal(googleFailureReason("something_new"), "failed");
  assert.equal(googleFailureReason("constructor"), "failed");
  assert.equal(googleFailureReason("__proto__"), "failed");
  assert.equal(googleFailureReason(""), null);
  assert.equal(googleFailureReason(null), null);
});
