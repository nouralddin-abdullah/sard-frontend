/** Why a frame wasn't bought or put on: the server's words but for what it can't say itself. */
export const failureWords = (t, error) => {
  if (error.status === 401) return t("frames.signedOut");
  if (error.code === "FramePriceChanged") return t("frames.buying.priceChanged");
  return error.message;
};

/** The same of a purchase, which nobody knows the end of where no answer came. */
export const purchaseWords = (t, error) => {
  const isAnswered = error.status < 500 || error.code === "Offline" || error.code === "AccountChanged";
  return isAnswered ? failureWords(t, error) : t("frames.buying.unsure");
};
