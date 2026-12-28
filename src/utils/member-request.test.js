import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { memberRequest } from "./member-request.js";

const { fetch } = globalThis;
afterEach(() => {
  globalThis.fetch = fetch;
});

/** Answers the next request, and gives what was asked. */
const answer = (status, body) => {
  const asked = {};
  globalThis.fetch = async (url, options) => {
    Object.assign(asked, { url, ...options });
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  };
  return asked;
};

test("a body is sent as JSON, a form as it is, and an answer without a body is null", async () => {
  let asked = answer(200, { worn: null });
  assert.deepEqual(await memberRequest("/api/badges/me/worn", { method: "PUT", body: { key: null } }), { worn: null });
  assert.deepEqual([asked.method, asked.body, asked.headers["Content-Type"]], ["PUT", '{"key":null}', "application/json"]);
  assert.match(asked.url, /\/api\/badges\/me\/worn$/);

  const form = new FormData();
  asked = answer(204);
  assert.equal(await memberRequest("/api/x", { method: "POST", body: form }), null);
  assert.equal(asked.body, form);
  assert.equal(asked.headers["Content-Type"], undefined);
});

test("a refusal has the API's words, code, status and what is wrong with which field", async () => {
  answer(400, { code: "ValidationFailed", message: "اسم الشارة مطلوب", errors: { Name: ["اسم الشارة مطلوب"] } });
  await assert.rejects(memberRequest("/api/x"), (error) => {
    assert.deepEqual([error.message, error.code, error.status], ["اسم الشارة مطلوب", "ValidationFailed", 400]);
    assert.deepEqual(error.details.validationErrors, { Name: ["اسم الشارة مطلوب"] });
    return true;
  });
  answer(500, { message: "Server error" });
  await assert.rejects(memberRequest("/api/x", { failed: "تعذّر الحفظ" }), { message: "تعذّر الحفظ", status: 500 });
});

test("no answer at all is told from a refusal", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(memberRequest("/api/x"), { code: "Unreachable", message: "تعذّر الاتصال بالخادم" });
});
