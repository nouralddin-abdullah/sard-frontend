// The API answers errors as JSON {code, message} (a failed result adds success: false; a refused form keeps ASP.NET's
// {errors: {Field: [messages]}} too), or, from older endpoints, plain text. Clients branch on the stable code. Many
// messages are still English: only an Arabic one is meant for people here, so an English one counts as none. A message
// is Arabic when its first letter is: an English sentence can quote an Arabic name ("...named 'قائمتي'"), while the
// API's Arabic sentences start in Arabic even when they mention Google or JPEG.
export const arabicMessage = (message) => {
  const firstLetter = typeof message === "string" ? message.match(/[A-Za-z\u0600-\u06FF]/) : null;
  return firstLetter && /[\u0600-\u06FF]/.test(firstLetter[0]) ? message : null;
};

// Reads the body into {code, message}; message is null unless the API gave an Arabic one.
export const readApiError = async (response) => {
  let text = "";
  try {
    text = await response.text();
  } catch {
    return { code: null, message: null };
  }

  try {
    const body = JSON.parse(text);
    if (body && typeof body === "object") {
      const validationMessage = body.errors
        ? Object.values(body.errors).flat().find((message) => typeof message === "string")
        : null;
      return {
        code: typeof body.code === "string" ? body.code : null,
        message: arabicMessage(body.message) || arabicMessage(validationMessage),
      };
    }
  } catch {
    // Plain text.
  }
  return { code: null, message: null };
};

// An Error with the API's message (or the fallback) and its code and status, for toasts and branching.
export const apiError = async (response, fallbackMessage) => {
  const { code, message } = await readApiError(response);
  const error = new Error(message || fallbackMessage);
  error.code = code;
  error.status = response.status;
  return error;
};

// Like apiError, for forms that put each problem under its field: `details` keeps Identity's problems (errors: [{code,
// description}], a refused sign-up or password), ASP.NET's validation problem (errors: {Property: [messages]}) and
// `field` (update-me's UploadFailed). A refused sign-up nests its code and message in `result` too.
export const apiErrorWithDetails = async (response, fallbackMessage) => {
  let body = null;
  try {
    body = JSON.parse(await response.text());
  } catch {
    // Plain text, or no body.
  }
  const object = body && typeof body === "object" ? body : {};
  const result = object.result && typeof object.result === "object" ? object.result : {};
  const errors = object.errors;
  const validationErrors = errors && typeof errors === "object" && !Array.isArray(errors) ? errors : null;
  const identityErrors = Array.isArray(errors) ? errors.filter((problem) => problem && typeof problem === "object") : [];
  const firstValidationMessage = validationErrors
    ? Object.values(validationErrors).flat().find((message) => typeof message === "string")
    : null;
  const code = [object.code, result.code].find((value) => typeof value === "string") ?? null;
  const message = arabicMessage(result.message) || arabicMessage(object.message) || arabicMessage(firstValidationMessage);
  const error = new Error(message || fallbackMessage);
  error.code = code;
  error.status = response.status;
  error.details = { code, identityErrors, validationErrors, field: typeof object.field === "string" ? object.field : null };
  return error;
};
