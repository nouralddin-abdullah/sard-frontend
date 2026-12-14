// Unit tests for apiErrorWithDetails (src/utils/api-error.js): npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { apiErrorWithDetails } from "./api-error.js";

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

test("a refused sign-up: the result's code and message, and Identity's problems", async () => {
  const error = await apiErrorWithDetails(
    json(400, {
      result: {
        success: false,
        code: "DuplicateUserName",
        message: "اسم المستخدم مستخدم بالفعل. البريد مستخدم بالفعل.",
      },
      accessToken: null,
      code: "DuplicateUserName",
      message: "اسم المستخدم مستخدم بالفعل. البريد مستخدم بالفعل.",
      errors: [
        { code: "DuplicateUserName", description: "اسم المستخدم مستخدم بالفعل" },
        { code: "DuplicateEmail", description: "البريد مستخدم بالفعل" },
      ],
    }),
    "تعذّر إنشاء الحساب"
  );
  assert.equal(error.message, "اسم المستخدم مستخدم بالفعل. البريد مستخدم بالفعل.");
  assert.equal(error.code, "DuplicateUserName");
  assert.equal(error.status, 400);
  assert.equal(error.details.identityErrors.length, 2);
  assert.equal(error.details.validationErrors, null);
});

test("ASP.NET's validation problem: the first Arabic message, the errors by property", async () => {
  const error = await apiErrorWithDetails(
    json(400, {
      title: "One or more validation errors occurred.",
      errors: { DisplayName: ["يجب أن يكون الاسم المعروض من 3 إلى 20 حرفًا"] },
    }),
    "تعذّر تحديث الملف الشخصي"
  );
  assert.equal(error.message, "يجب أن يكون الاسم المعروض من 3 إلى 20 حرفًا");
  assert.equal(error.code, null);
  assert.deepEqual(error.details.validationErrors, { DisplayName: ["يجب أن يكون الاسم المعروض من 3 إلى 20 حرفًا"] });
});

test("update-me's upload refusal keeps its field; English and plain text fall back", async () => {
  const upload = await apiErrorWithDetails(
    json(400, {
      success: false,
      code: "UploadFailed",
      field: "ProfileBanner",
      message: "تعذّر رفع صورة الغلاف. حاول مرة أخرى.",
    }),
    "x"
  );
  assert.equal(upload.details.field, "ProfileBanner");
  assert.equal(upload.message, "تعذّر رفع صورة الغلاف. حاول مرة أخرى.");

  const english = await apiErrorWithDetails(json(500, { code: "ServerError", message: "Server error" }), "تعذّر الحفظ");
  assert.equal(english.message, "تعذّر الحفظ");
  assert.equal(english.code, "ServerError");

  const text = await apiErrorWithDetails(new Response("Too many requests", { status: 429 }), "محاولات كثيرة");
  assert.equal(text.message, "محاولات كثيرة");
  assert.equal(text.status, 429);
  assert.deepEqual(text.details, { code: null, identityErrors: [], validationErrors: null, field: null });
});
