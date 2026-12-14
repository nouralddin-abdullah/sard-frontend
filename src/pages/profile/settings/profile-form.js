// The settings' profile form (PATCH /api/User/update-me): what she changed, and what of it needs fixing first. Only the
// changed fields are sent (the API leaves the others as they are) and checked, so an account whose old user name
// breaks today's rules can still change its bio.
import { bioIssue, displayNameIssue, linkIssue, userNameIssue } from "../../../components/auth/account-rules.js";

/** The text fields, by the names the API's query string and my-profile use. */
export const PROFILE_FIELDS = ["displayName", "userName", "userBio", "facebookUrl", "twitterUrl", "discordUrl"];

// Names are compared and sent trimmed; the bio and the links as typed (an empty one clears it).
const TRIMMED = new Set(["displayName", "userName"]);

/** The form's starting values: the profile's, "" for what it doesn't have. */
export const profileValues = (user) => Object.fromEntries(PROFILE_FIELDS.map((field) => [field, user?.[field] ?? ""]));

/** The fields whose value differs from the profile's ({ field: value to send }). */
export const changedProfileFields = (values, user) => {
  const changed = {};
  for (const field of PROFILE_FIELDS) {
    const value = TRIMMED.has(field) ? String(values[field] ?? "").trim() : String(values[field] ?? "");
    if (value !== (user?.[field] ?? "")) changed[field] = value;
  }
  return changed;
};

/** Which rule each field is checked by, for its message (account-rules issueMessage). */
export const ISSUE_KIND = {
  displayName: "displayName",
  userName: "userName",
  userBio: "bio",
  facebookUrl: "link",
  twitterUrl: "link",
  discordUrl: "link",
};

/** The problems of the changed fields ({ field: issue code }). */
export const profileIssues = (changed) => {
  const check = {
    displayName: displayNameIssue,
    userName: userNameIssue,
    userBio: bioIssue,
    facebookUrl: (value) => linkIssue(value),
    twitterUrl: (value) => linkIssue(value),
    discordUrl: (value) => linkIssue(value, { web: false }),
  };
  const issues = {};
  for (const [field, value] of Object.entries(changed)) {
    const issue = check[field]?.(value);
    if (issue) issues[field] = issue;
  }
  return issues;
};

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** type (not JPEG, PNG or WebP), size (over 5 MB) or null: the API's ImageValidationUtils, checked before uploading. */
export const imageIssue = (file) => {
  if (!file) return null;
  if (!IMAGE_TYPES.includes(file.type)) return "type";
  if (file.size > IMAGE_MAX_BYTES) return "size";
  return null;
};

/** A file's size in megabytes, for «حجم الصورة 6.20 ميغابايت». */
export const megabytes = (bytes) => (Number(bytes) / (1024 * 1024)).toFixed(2);
