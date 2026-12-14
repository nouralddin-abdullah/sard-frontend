import { useTranslation } from "react-i18next";

/** «أو» between Google and the form (the app's OrDivider): two hairlines and the word, label-md on-surface-variant. */
const AuthDivider = () => {
  const { t } = useTranslation();
  return (
    <p className="my-6 flex items-center gap-3 text-label-md text-on-surface-variant">
      <span aria-hidden="true" className="h-px flex-1 bg-outline-variant" />
      {t("account.or")}
      <span aria-hidden="true" className="h-px flex-1 bg-outline-variant" />
    </p>
  );
};

export default AuthDivider;
