// Whether someone in this browser confirmed being 13 or older and agreeing to the terms and the community guidelines
// (the app's TermsConsentStore). The Google buttons that may create an account (sign-in, sign-up, a failed sign-in's
// retry) ask before Google until it is set; an email sign-up sets it. Signing out and deleting the account forget it,
// so the next person on a shared computer is asked again. A browser that refuses storage asks every time.

const KEY = "sard-terms-consent";

/** Whether the confirmation is on record in this browser. */
export const hasTermsConsent = () => {
  try {
    return globalThis.localStorage?.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

/** She checked «عمري 13 عامًا أو أكثر، وأوافق على شروط الاستخدام وإرشادات المجتمع» and went on. */
export const acceptTermsConsent = () => {
  try {
    globalThis.localStorage?.setItem(KEY, "1");
  } catch {
    // Storage is off: she is asked again next time.
  }
};

/** Forgets it (sign-out, account deleted). */
export const forgetTermsConsent = () => {
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {
    // Nothing stored, then.
  }
};
