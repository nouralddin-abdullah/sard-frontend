import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Spinner from "../../ui/Spinner";

/** An admins' page until the server has answered for the first time: nothing that says what the page is. */
const AdminWait = () => {
  const { t } = useTranslation();
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsLong(true), 800);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="flex min-h-dvh justify-center pt-24" aria-busy="true">
      {isLong ? <Spinner label={t("ui.loading")} className="h-fit text-on-surface-variant" /> : <span className="sr-only">{t("ui.loading")}</span>}
    </div>
  );
};

export default AdminWait;
