// The account rules the forms check before sending, so each field can say what to fix (the app's AccountRules,
// sard-app lib/domain/models/account.dart). The backend checks them again and is the authority
// (Sareed-novels-backend: CreateUserCommandValidator, UpdateMeCommandValidator, UserNameRules, PasswordRules).
//
// Each check answers an issue code (null when the value is fine); the forms turn codes into messages (issueMessage).

export const USER_NAME_MIN = 3;
export const USER_NAME_MAX = 20;
export const DISPLAY_NAME_MIN = 3;
export const DISPLAY_NAME_MAX = 20;
export const BIO_MAX = 150;
export const LINK_MAX = 300;

/**
 * Every new password has 8 characters at least. The backend takes 6 at sign-up but 8 for a change, a reset and a
 * first password (PasswordRules), so the site asks for 8 everywhere, as the app does: one rule for every password.
 */
export const PASSWORD_MIN = 8;

/**
 * The symbols a user name may use besides Latin letters and digits, for the rule's explanation; isolated left to right
 * (LRI … PDI), so «. _ - +» doesn't reorder inside the Arabic sentence.
 */
export const USER_NAME_SYMBOLS = "\u2066. _ - +\u2069";

// Identity's allowed user-name characters without "@" (the backend refuses it in user names: a handle never shows an
// address, and sign-in reads anything with "@" as an email).
const USER_NAME_CHARACTERS = /^[A-Za-z0-9._+-]+$/;
// Names that are also routes next to GET /api/User/{userName} (UserNameRules.Reserved), in any letter case.
const RESERVED_USER_NAMES = new Set([
  "blocked",
  "my-profile",
  "username-available",
  "followers-list",
  "following-list",
]);
// A deleted account's user name starts with it (deleted-3f2a…): no live account may take one.
const DELETED_PREFIX = "deleted-";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** empty, spaces, atSign, characters, reservedPrefix, tooShort, tooLong, reserved; in the app's order. */
export const userNameIssue = (value) => {
  const name = String(value ?? "").trim();
  if (!name) return "empty";
  if (/\s/.test(name)) return "spaces";
  if (name.includes("@")) return "atSign";
  if (!USER_NAME_CHARACTERS.test(name)) return "characters";
  if (name.toLowerCase().startsWith(DELETED_PREFIX)) return "reservedPrefix";
  if (name.length < USER_NAME_MIN) return "tooShort";
  if (name.length > USER_NAME_MAX) return "tooLong";
  if (RESERVED_USER_NAMES.has(name.toLowerCase())) return "reserved";
  return null;
};

/** The issues worth saying while she is still typing a user name: the character rule surprises people. */
export const isTypingIssue = (issue) => issue === "spaces" || issue === "atSign" || issue === "characters";

/** empty, tooShort, tooLong. Counted in UTF-16 units, as the backend counts (an Arabic letter is one). */
export const displayNameIssue = (value) => {
  const name = String(value ?? "").trim();
  if (!name) return "empty";
  if (name.length < DISPLAY_NAME_MIN) return "tooShort";
  if (name.length > DISPLAY_NAME_MAX) return "tooLong";
  return null;
};

/** empty, invalid. */
export const emailIssue = (value) => {
  const email = String(value ?? "").trim();
  if (!email) return "empty";
  if (!EMAIL.test(email)) return "invalid";
  return null;
};

/** empty, tooShort: a new password (sign-up, reset, change, a first one). */
export const newPasswordIssue = (value) => {
  const password = String(value ?? "");
  if (!password) return "empty";
  if (password.length < PASSWORD_MIN) return "tooShort";
  return null;
};

/** empty, mismatch: the password typed again. */
export const confirmationIssue = (password, confirmation) => {
  if (!confirmation) return "empty";
  if (password !== confirmation) return "mismatch";
  return null;
};

/** tooLong: the bio is optional, at most 150 characters. */
export const bioIssue = (value) => (String(value ?? "").length > BIO_MAX ? "tooLong" : null);

/**
 * tooLong, invalid: a profile link is optional, at most 300 characters, and a web address when it names a scheme
 * (facebook.com/x and https://… pass; javascript:… doesn't), as UpdateMeCommandValidator.BeWebLink. `web: false` for
 * Discord, which is a name and only has the length rule.
 */
export const linkIssue = (value, { web = true } = {}) => {
  const link = String(value ?? "");
  if (link.length > LINK_MAX) return "tooLong";
  if (!web || !link.trim() || !link.includes(":")) return null;
  try {
    const url = new URL(link.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? null : "invalid";
  } catch {
    return "invalid";
  }
};

// What each issue says (account.rules.* in src/locale/ar/translation.json), with the numbers it names.
const MESSAGES = {
  userName: {
    keys: {
      empty: "userNameEmpty",
      spaces: "userNameSpaces",
      atSign: "userNameAtSign",
      characters: "userNameCharacters",
      reservedPrefix: "userNameReservedPrefix",
      tooShort: "userNameTooShort",
      tooLong: "userNameTooLong",
      reserved: "userNameReserved",
    },
    values: { min: USER_NAME_MIN, max: USER_NAME_MAX, symbols: USER_NAME_SYMBOLS },
  },
  displayName: {
    keys: { empty: "displayNameEmpty", tooShort: "displayNameTooShort", tooLong: "displayNameTooLong" },
    values: { min: DISPLAY_NAME_MIN, max: DISPLAY_NAME_MAX },
  },
  email: { keys: { empty: "emailEmpty", invalid: "emailInvalid" }, values: {} },
  password: { keys: { empty: "passwordEmpty", tooShort: "passwordTooShort" }, values: { min: PASSWORD_MIN } },
  confirmPassword: { keys: { empty: "confirmEmpty", mismatch: "confirmMismatch" }, values: {} },
  currentPassword: { keys: { empty: "currentPasswordEmpty" }, values: {} },
  bio: { keys: { tooLong: "bioTooLong" }, values: { max: BIO_MAX } },
  link: { keys: { tooLong: "linkTooLong", invalid: "linkInvalid" }, values: { max: LINK_MAX } },
};

/** The message for an issue of a kind of field (userName, displayName, email, password…), or undefined for none. */
export const issueMessage = (t, kind, issue) => {
  const entry = MESSAGES[kind];
  const key = issue && entry?.keys[issue];
  return key ? t(`account.rules.${key}`, entry.values) : undefined;
};

/** The form-field keys of the sign-up form, in its order. */
export const REGISTER_FIELDS = ["displayName", "userName", "email", "password", "confirmPassword"];

/** Every issue of the sign-up form ({ field: code }), only the fields that have one. */
export const registerIssues = (values) => {
  const issues = {
    displayName: displayNameIssue(values.displayName),
    userName: userNameIssue(values.userName),
    email: emailIssue(values.email),
    password: newPasswordIssue(values.password),
    confirmPassword: confirmationIssue(values.password, values.confirmPassword),
  };
  return Object.fromEntries(Object.entries(issues).filter(([, issue]) => issue));
};

// Identity's codes for a refused sign-up or rename (CreateUserResponse.errors, UpdateMeResult.code), by the field they
// are about.
const CODE_FIELDS = {
  DuplicateUserName: "userName",
  InvalidUserName: "userName",
  UserNameTaken: "userName",
  ReservedUserName: "userName",
  DuplicateEmail: "email",
  InvalidEmail: "email",
  PasswordTooShort: "password",
  PasswordRequiresDigit: "password",
  PasswordRequiresLower: "password",
  PasswordRequiresUpper: "password",
  PasswordRequiresNonAlphanumeric: "password",
  PasswordRequiresUniqueChars: "password",
};

// ASP.NET's validation problem names the command's properties (UserName, DisplayName…).
const PROPERTY_FIELDS = {
  username: "userName",
  displayname: "displayName",
  email: "email",
  password: "password",
  newpassword: "password",
  userbio: "userBio",
  facebookurl: "facebookUrl",
  twitterurl: "twitterUrl",
  discordurl: "discordUrl",
  profilephoto: "profilePhoto",
  profilebanner: "profileBanner",
};

const arabic = (text) => typeof text === "string" && /[\u0600-\u06FF]/.test(text) && text;

/**
 * The server's refusal, field by field ({ field: message }), from what the API error carries (utils/api-error
 * readApiFields): Identity's problems by code, ASP.NET's validation problem by property, and `field` (UploadFailed) with
 * the message. Only Arabic messages count; a field the form doesn't know is left out (the banner says it).
 */
export const serverFieldErrors = (details, message) => {
  const fields = {};
  const put = (field, text) => {
    if (field && arabic(text) && !fields[field]) fields[field] = text;
  };
  if (!details) return fields;
  for (const problem of details.identityErrors ?? []) put(CODE_FIELDS[problem.code], problem.description);
  for (const [property, texts] of Object.entries(details.validationErrors ?? {})) {
    put(PROPERTY_FIELDS[property.toLowerCase()], [].concat(texts).find(arabic));
  }
  if (details.field) put(PROPERTY_FIELDS[String(details.field).toLowerCase()], message);
  if (details.code && CODE_FIELDS[details.code]) put(CODE_FIELDS[details.code], message);
  return fields;
};
