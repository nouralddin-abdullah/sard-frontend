// Unit tests for src/components/auth/account-rules.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PASSWORD_MIN,
  bioIssue,
  confirmationIssue,
  displayNameIssue,
  emailIssue,
  isTypingIssue,
  issueMessage,
  linkIssue,
  newPasswordIssue,
  registerIssues,
  serverFieldErrors,
  userNameIssue,
} from "./account-rules.js";

test("userNameIssue follows the backend's rules, in the app's order", () => {
  assert.equal(userNameIssue(""), "empty");
  assert.equal(userNameIssue("   "), "empty");
  assert.equal(userNameIssue("layla noor"), "spaces");
  assert.equal(userNameIssue("layla@noor"), "atSign");
  assert.equal(userNameIssue("ليلى"), "characters");
  assert.equal(userNameIssue("layla!"), "characters");
  assert.equal(userNameIssue("Deleted-3f2a9c"), "reservedPrefix");
  assert.equal(userNameIssue("ab"), "tooShort");
  assert.equal(userNameIssue("a".repeat(21)), "tooLong");
  assert.equal(userNameIssue("My-Profile"), "reserved");
  assert.equal(userNameIssue("blocked"), "reserved");
  // Letters, digits and . _ - + are fine, and surrounding spaces don't count.
  assert.equal(userNameIssue("layla.noor_2-x+"), null);
  assert.equal(userNameIssue("  abc  "), null);
  assert.equal(userNameIssue("a".repeat(20)), null);
});

test("isTypingIssue: only the character rules are said while typing", () => {
  assert.equal(isTypingIssue("spaces"), true);
  assert.equal(isTypingIssue("atSign"), true);
  assert.equal(isTypingIssue("characters"), true);
  assert.equal(isTypingIssue("tooShort"), false);
  assert.equal(isTypingIssue("empty"), false);
  assert.equal(isTypingIssue(null), false);
});

test("displayNameIssue: 3 to 20 characters, any language", () => {
  assert.equal(displayNameIssue(""), "empty");
  assert.equal(displayNameIssue("لي"), "tooShort");
  assert.equal(displayNameIssue("ليلى"), null);
  assert.equal(displayNameIssue("ل".repeat(20)), null);
  assert.equal(displayNameIssue("ل".repeat(21)), "tooLong");
  assert.equal(displayNameIssue("  ليلى  "), null);
});

test("emailIssue", () => {
  assert.equal(emailIssue(""), "empty");
  assert.equal(emailIssue("layla"), "invalid");
  assert.equal(emailIssue("layla@example"), "invalid");
  assert.equal(emailIssue("lay la@example.com"), "invalid");
  assert.equal(emailIssue(" layla@example.com "), null);
});

test("newPasswordIssue asks for 8 characters, and confirmationIssue for the same again", () => {
  assert.equal(PASSWORD_MIN, 8);
  assert.equal(newPasswordIssue(""), "empty");
  assert.equal(newPasswordIssue("1234567"), "tooShort");
  assert.equal(newPasswordIssue("12345678"), null);
  // Spaces are characters of a password.
  assert.equal(newPasswordIssue("        "), null);
  assert.equal(confirmationIssue("secret123", ""), "empty");
  assert.equal(confirmationIssue("secret123", "secret12"), "mismatch");
  assert.equal(confirmationIssue("secret123", "secret123"), null);
});

test("bioIssue and linkIssue", () => {
  assert.equal(bioIssue(""), null);
  assert.equal(bioIssue("ن".repeat(150)), null);
  assert.equal(bioIssue("ن".repeat(151)), "tooLong");
  assert.equal(linkIssue(""), null);
  assert.equal(linkIssue("facebook.com/layla"), null);
  assert.equal(linkIssue("https://x.com/layla"), null);
  assert.equal(linkIssue("javascript:alert(1)"), "invalid");
  assert.equal(linkIssue("ftp://example.com"), "invalid");
  assert.equal(linkIssue(`https://x.com/${"a".repeat(300)}`), "tooLong");
  // Discord is a name: only its length counts.
  assert.equal(linkIssue("layla:1234", { web: false }), null);
});

test("registerIssues lists only the fields that need fixing", () => {
  assert.deepEqual(
    registerIssues({ displayName: "", userName: "ab", email: "x", password: "123", confirmPassword: "" }),
    { displayName: "empty", userName: "tooShort", email: "invalid", password: "tooShort", confirmPassword: "empty" }
  );
  assert.deepEqual(
    registerIssues({
      displayName: "كاتبة",
      userName: "new_writer",
      email: "writer@example.com",
      password: "secret123",
      confirmPassword: "secret123",
    }),
    {}
  );
});

test("issueMessage names the key and the numbers of each issue", () => {
  const t = (key, values) => `${key} ${JSON.stringify(values)}`;
  assert.equal(
    issueMessage(t, "userName", "tooShort"),
    'account.rules.userNameTooShort {"min":3,"max":20,"symbols":"\u2066. _ - +\u2069"}'
  );
  assert.equal(issueMessage(t, "password", "tooShort"), 'account.rules.passwordTooShort {"min":8}');
  assert.equal(issueMessage(t, "confirmPassword", "mismatch"), "account.rules.confirmMismatch {}");
  assert.equal(issueMessage(t, "bio", "tooLong"), 'account.rules.bioTooLong {"max":150}');
  assert.equal(issueMessage(t, "userName", null), undefined);
  assert.equal(issueMessage(t, "email", "tooLong"), undefined);
  assert.equal(issueMessage(t, "nothing", "empty"), undefined);
});

test("serverFieldErrors puts each refusal under its field, Arabic messages only", () => {
  // A refused sign-up: Identity's problems by code.
  assert.deepEqual(
    serverFieldErrors({
      identityErrors: [
        { code: "DuplicateUserName", description: "اسم المستخدم مستخدم بالفعل" },
        { code: "DuplicateEmail", description: "البريد مستخدم بالفعل" },
        { code: "Unknown", description: "مشكلة أخرى" },
      ],
    }),
    { userName: "اسم المستخدم مستخدم بالفعل", email: "البريد مستخدم بالفعل" }
  );
  // ASP.NET's validation problem by property, in any letter case; English is dropped.
  assert.deepEqual(
    serverFieldErrors({
      validationErrors: { DisplayName: ["يجب أن يكون الاسم المعروض من 3 إلى 20 حرفًا"], UserBio: ["Too long"] },
    }),
    { displayName: "يجب أن يكون الاسم المعروض من 3 إلى 20 حرفًا" }
  );
  // update-me: the code, or an upload's field, with the message.
  assert.deepEqual(serverFieldErrors({ code: "UserNameTaken" }, "اسم المستخدم مستخدم بالفعل، اختر اسمًا آخر"), {
    userName: "اسم المستخدم مستخدم بالفعل، اختر اسمًا آخر",
  });
  assert.deepEqual(serverFieldErrors({ code: "UploadFailed", field: "ProfilePhoto" }, "تعذّر رفع الصورة الشخصية."), {
    profilePhoto: "تعذّر رفع الصورة الشخصية.",
  });
  assert.deepEqual(serverFieldErrors(null, "رسالة"), {});
  assert.deepEqual(serverFieldErrors({ code: "ServerError" }, "حدث خطأ"), {});
});
