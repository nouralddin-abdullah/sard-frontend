// Unit tests for src/pages/profile/settings/profile-form.js: npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  IMAGE_MAX_BYTES,
  changedProfileFields,
  imageIssue,
  megabytes,
  profileIssues,
  profileValues,
} from "./profile-form.js";

const USER = {
  id: "u1",
  displayName: "ليلى نور",
  userName: "layla-noor",
  userBio: "أكتب الفانتازيا.",
  facebookUrl: null,
  twitterUrl: "https://x.com/layla",
  discordUrl: null,
  hasPassword: true,
};

test("profileValues: the profile's text, empty where it has none", () => {
  assert.deepEqual(profileValues(USER), {
    displayName: "ليلى نور",
    userName: "layla-noor",
    userBio: "أكتب الفانتازيا.",
    facebookUrl: "",
    twitterUrl: "https://x.com/layla",
    discordUrl: "",
  });
  assert.equal(profileValues(null).userName, "");
});

test("changedProfileFields: only what differs; names trimmed; a cleared link is sent empty", () => {
  assert.deepEqual(changedProfileFields(profileValues(USER), USER), {});
  // Spaces around a name are not a change.
  assert.deepEqual(changedProfileFields({ ...profileValues(USER), displayName: "  ليلى نور " }, USER), {});
  assert.deepEqual(
    changedProfileFields({ ...profileValues(USER), userName: " layla_n ", twitterUrl: "", userBio: "أكتب. " }, USER),
    { userName: "layla_n", userBio: "أكتب. ", twitterUrl: "" }
  );
});

test("profileIssues checks only the changed fields", () => {
  assert.deepEqual(profileIssues({}), {});
  assert.deepEqual(profileIssues({ userName: "ab", displayName: "", userBio: "ن".repeat(151) }), {
    userName: "tooShort",
    displayName: "empty",
    userBio: "tooLong",
  });
  assert.deepEqual(
    profileIssues({ facebookUrl: "javascript:alert(1)", twitterUrl: "x.com/layla", discordUrl: "layla:42" }),
    {
      facebookUrl: "invalid",
    }
  );
  assert.deepEqual(profileIssues({ userName: "layla@noor" }), { userName: "atSign" });
});

test("imageIssue: JPEG, PNG or WebP, at most 5 MB", () => {
  assert.equal(imageIssue(null), null);
  assert.equal(imageIssue({ type: "image/png", size: 1000 }), null);
  assert.equal(imageIssue({ type: "image/webp", size: IMAGE_MAX_BYTES }), null);
  assert.equal(imageIssue({ type: "image/gif", size: 1000 }), "type");
  assert.equal(imageIssue({ type: "image/jpeg", size: IMAGE_MAX_BYTES + 1 }), "size");
  assert.equal(megabytes(6.5 * 1024 * 1024), "6.50");
});
