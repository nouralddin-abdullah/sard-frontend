/* global Buffer */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isAdminToken } from "./token-role.js";

const ROLE = "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";
const token = (claims) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;

test("an admin's token says so, by either name of the claim, among other roles or alone", () => {
  assert.equal(isAdminToken(token({ [ROLE]: "Admin", DisplayName: "سلمى" })), true);
  assert.equal(isAdminToken(token({ [ROLE]: ["Author", "Admin"] })), true);
  assert.equal(isAdminToken(token({ role: "Admin" })), true);
});

test("a member's doesn't, nor one that can't be read, nor none", () => {
  for (const one of [token({}), token({ [ROLE]: "Author" }), token({ DisplayName: "Admin" }), token(null), "test-token", "a.b.c", "", null, undefined]) {
    assert.equal(isAdminToken(one), false, String(one));
  }
});
