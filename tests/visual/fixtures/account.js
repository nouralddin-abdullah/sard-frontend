/* global Buffer */
import { ME } from "./api.js";

// Phase 4, the account pages (tests/visual/auth-settings.spec.js): sign-in, sign-up, the password emails and links, the
// settings and account deletion, shaped as the backend answers them (Sareed-novels-backend, read-only: IdentityController,
// UserController, ErrorHandlingMiddleware, IdentityErrors, and the README's #53 and «Account deletion» sections). Every
// write and every auth call is answered here and recorded in state.writes; nothing reaches the API. `refuse` names the
// refusals a test wants; `fail` the GETs that answer 503; `delay` holds the writes back (the loading states).

export const API = "https://api-sareed.runasp.net";

/**
 * A JWT whose sign-in was `secondsAgo` ago (its iat), for the 10-minute rules; unsigned, as nothing checks it here.
 * `claims` go into it too, such as a role.
 */
export const tokenIssued = (secondsAgo, claims = {}) => {
  const part = (object) => Buffer.from(JSON.stringify(object)).toString("base64url");
  const iat = Math.floor(Date.now() / 1000) - secondsAgo;
  return `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: ME.id, iat, ...claims })}.visual`;
};

/** A real 1×1 PNG (a picture the browser can open), for the profile's picture pickers. */
export const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

/** 23 blocked members, most recent first (two pages of 20). */
export const BLOCKED = Array.from({ length: 23 }, (_, index) => ({
  userId: `b1000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  userName: index === 1 ? "a-very-long-user-name" : `reader${index + 1}`,
  displayName: index === 1 ? "قارئ باسم طويل جدًا لا يتسع له السطر الواحد في الهاتف" : `قارئ ${index + 1}`,
  profilePhoto: index % 3 === 0 ? `https://images.test/avatar-${index + 1}.jpg` : null,
  blockedAt: new Date(Date.now() - (index + 1) * 86400e3).toISOString(),
}));

export const MESSAGES = {
  invalidCredentials: "البريد أو اسم المستخدم أو كلمة المرور غير صحيحة",
  suspended: "تم إيقاف حسابك مؤقتًا حتى 2026/12/30 لمخالفته قواعد سرد.",
  locked: "توقف تسجيل الدخول مؤقتًا بعد محاولات خاطئة متكررة. حاول بعد 5 دقائق، أو أعد تعيين كلمة المرور.",
  userNameTaken: "اسم المستخدم 'new_writer' مستخدم بالفعل.",
  emailTaken: "البريد الإلكتروني 'writer@example.com' مستخدم بالفعل.",
  serverError: "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل.",
  tooManyRequests: "طلبات كثيرة خلال وقت قصير. حاول مرة أخرى بعد بضع دقائق.",
  invalidToken: "رمز غير صالح.",
  updateMeTaken: "اسم المستخدم مستخدم بالفعل، اختر اسمًا آخر",
  uploadFailed: "تعذّر رفع الصورة الشخصية. حاول مرة أخرى.",
  passwordMismatch: "كلمة المرور غير صحيحة.",
  reauthRequired: "لتعيين كلمة مرور لحسابك سجّل الدخول بحساب Google مرة أخرى، ثم عيّنها خلال 10 دقائق",
  passwordAlreadySet: "لحسابك كلمة مرور بالفعل، غيّرها من «تغيير كلمة المرور».",
  deleteWrongPassword: "كلمة المرور غير صحيحة",
  deleteReauth: "سجّل الدخول بحساب Google مرة أخرى، ثم احذف حسابك خلال 10 دقائق",
};

/** What a run serves and what it saw. */
export const accountState = (overrides = {}) => ({
  me: { ...ME, profileBanner: null, reviewsVisibility: "Everyone", commentsVisibility: "Everyone" },
  blocked: BLOCKED.map((user) => ({ ...user })),
  wallet: { currentBalance: 1250 },
  token: "visual-token",
  refuse: new Set(),
  fail: new Set(),
  delay: 0,
  writes: [],
  ...overrides,
});

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** The text fields of a multipart body (a file field's name only). */
export const multipartFields = (body) =>
  Object.fromEntries(
    [...String(body ?? "").matchAll(/name="([^"]+)"(?:; filename="([^"]*)")?\r\n(?:[^\r]*\r\n)*?\r\n([^\r]*)\r\n/g)].map(
      (m) => [m[1], m[2] !== undefined ? `file:${m[2]}` : m[3]]
    )
  );

/** Serves the account endpoints from `state` (page.route over the visual harness); returns the state. */
export const accountApi = async (page, state = accountState()) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const signedIn = Boolean(request.headers().authorization?.replace(/^Bearer\s*/, "").trim());
    const write = (label) => state.writes.push(label);
    const hold = () => (state.delay ? new Promise((resolve) => setTimeout(resolve, state.delay)) : null);
    const refuse = (name) => state.refuse.has(name);
    let m;

    if (method === "POST" && path === "/api/identity/Login") {
      const body = request.postDataJSON();
      write(`POST ${path} ${body.loginCardinality}`);
      await hold();
      if (refuse("locked")) return json(route, { code: "TooManySignInAttempts", message: MESSAGES.locked }, 429);
      if (refuse("suspended")) {
        return json(
          route,
          { code: "AccountSuspended", message: MESSAGES.suspended, suspendedUntil: "2026-12-30T00:00:00Z", permanent: false },
          403
        );
      }
      if (refuse("login")) return json(route, { code: "InvalidCredentials", message: MESSAGES.invalidCredentials }, 403);
      return json(route, { accessToken: state.token, expiresFor: "2027-02-12T00:00:00Z", passwordReset: false, isNewAccount: false });
    }

    if (method === "POST" && path === "/api/identity/Register") {
      const fields = multipartFields(request.postData());
      write(`POST ${path} ${JSON.stringify(fields)}`);
      await hold();
      if (refuse("registerTaken")) {
        const message = `${MESSAGES.userNameTaken} ${MESSAGES.emailTaken}`;
        return json(
          route,
          {
            result: { success: false, code: "DuplicateUserName", message },
            accessToken: null,
            code: "DuplicateUserName",
            message,
            errors: [
              { code: "DuplicateUserName", description: MESSAGES.userNameTaken },
              { code: "DuplicateEmail", description: MESSAGES.emailTaken },
            ],
          },
          400
        );
      }
      if (refuse("register")) return json(route, { code: "ServerError", message: MESSAGES.serverError }, 500);
      return json(route, { result: { success: true }, accessToken: state.token, expiresAt: "2027-02-12T00:00:00Z" });
    }

    if (method === "POST" && path === "/api/identity/forget-password") {
      write(`POST ${path} ${request.postDataJSON().email}`);
      await hold();
      if (refuse("forgot")) return json(route, { code: "TooManyRequests", message: MESSAGES.tooManyRequests }, 429);
      return json(route, { success: true, message: "إن كان هناك حساب يستخدم هذا البريد فستصله رسالة فيها رابط لتعيين كلمة مرور جديدة." });
    }

    if (method === "POST" && path === "/api/identity/reset-password") {
      const body = request.postDataJSON();
      write(`POST ${path} ${body.userId} ${body.token} ${body.newPassword.length}`);
      await hold();
      if (refuse("resetExpired")) {
        return json(
          route,
          { code: "InvalidToken", message: MESSAGES.invalidToken, succeeded: false, errors: [{ code: "InvalidToken", description: MESSAGES.invalidToken }] },
          400
        );
      }
      if (refuse("reset")) return json(route, { code: "ServerError", message: MESSAGES.serverError }, 500);
      return json(route, { succeeded: true, errors: [] });
    }

    if (method === "GET" && path === "/api/User/my-profile") {
      // An expired or revoked token: the API's 401 has no body (the JWT challenge).
      if (!signedIn || state.fail.has("meExpired")) return route.fulfill({ status: 401, body: "" });
      if (state.fail.has("me")) return json(route, { code: "ServerError", message: MESSAGES.serverError }, 500);
      return json(route, state.me);
    }

    if (method === "PATCH" && path === "/api/User/update-me") {
      const query = Object.fromEntries(url.searchParams.entries());
      const files = multipartFields(request.postData());
      write(`PATCH ${path} ${JSON.stringify({ ...query, ...files })}`);
      await hold();
      if (refuse("updateMeTaken")) return json(route, { success: false, code: "UserNameTaken", message: MESSAGES.updateMeTaken }, 400);
      if (refuse("uploadFailed")) {
        return json(route, { success: false, code: "UploadFailed", field: "ProfilePhoto", message: MESSAGES.uploadFailed }, 400);
      }
      for (const [key, value] of Object.entries(query)) state.me[key] = value === "" ? null : value;
      return json(route, { success: true, message: "تم تحديث الملف الشخصي", profile: state.me });
    }

    if (method === "PATCH" && path === "/api/User/update-password") {
      write(`PATCH ${path}`);
      await hold();
      if (refuse("passwordMismatch")) {
        return json(
          route,
          { code: "PasswordMismatch", message: MESSAGES.passwordMismatch, succeeded: false, errors: [{ code: "PasswordMismatch", description: MESSAGES.passwordMismatch }] },
          400
        );
      }
      if (refuse("password")) return json(route, { code: "ServerError", message: MESSAGES.serverError }, 500);
      return json(route, { succeeded: true, errors: [] });
    }

    if (method === "POST" && path === "/api/User/set-password") {
      write(`POST ${path} ${JSON.stringify(Object.keys(request.postDataJSON()))}`);
      await hold();
      if (refuse("setPasswordExpired")) return route.fulfill({ status: 401, body: "" });
      if (refuse("setPasswordReauth")) return json(route, { code: "ReauthenticationRequired", message: MESSAGES.reauthRequired }, 403);
      if (refuse("setPasswordAlreadySet")) {
        state.me = { ...state.me, hasPassword: true };
        return json(route, { code: "PasswordAlreadySet", message: MESSAGES.passwordAlreadySet }, 400);
      }
      state.me = { ...state.me, hasPassword: true };
      return route.fulfill({ status: 204 });
    }

    if (method === "GET" && path === "/api/User/blocked") {
      if (state.fail.has("blocked")) return json(route, {}, 503);
      const number = Math.max(1, Number(url.searchParams.get("pageNumber")) || 1);
      const size = Math.max(1, Number(url.searchParams.get("pageSize")) || 20);
      const items = state.blocked.slice((number - 1) * size, number * size);
      return json(route, {
        items,
        totalPages: Math.ceil(state.blocked.length / size),
        totalItemsCount: state.blocked.length,
        itemsFrom: (number - 1) * size + 1,
        itemsTo: (number - 1) * size + items.length,
      });
    }

    if (method === "DELETE" && (m = path.match(/^\/api\/User\/block\/([^/]+)$/))) {
      write(`DELETE ${path}`);
      await hold();
      if (refuse("unblock")) return json(route, { code: "ServerError", message: MESSAGES.serverError }, 500);
      state.blocked = state.blocked.filter((user) => user.userId !== m[1]);
      return json(route, { success: true, message: "تم إلغاء الحظر" });
    }

    if (method === "DELETE" && path === "/api/User/me") {
      write(`DELETE ${path} ${request.postData() ?? ""}`);
      await hold();
      if (refuse("deleteExpired")) return route.fulfill({ status: 401, body: "" });
      if (refuse("deleteWrongPassword")) return json(route, { code: "ReauthenticationFailed", message: MESSAGES.deleteWrongPassword }, 403);
      if (refuse("deleteReauth")) return json(route, { code: "ReauthenticationRequired", message: MESSAGES.deleteReauth }, 403);
      return route.fulfill({ status: 204 });
    }

    if (method === "GET" && path === "/api/wallet") return json(route, state.wallet);

    return route.fallback();
  });
  return state;
};
