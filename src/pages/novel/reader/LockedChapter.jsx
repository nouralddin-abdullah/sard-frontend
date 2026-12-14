import { Hourglass, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";

const unlockTime = (iso) => {
  try {
    return new Intl.DateTimeFormat("ar", {
      numberingSystem: "latn",
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
};

/**
 * A chapter in early access that this reader hasn't unlocked (#94; the app's locked page): the lock circle, «هذا الفصل
 * مقفل», the API's message, when it opens to everyone (a fact, when the author set one), and the way in: «اشترك الآن»
 * for a member (the subscription sheet), «سجّل الدخول للاشتراك» for a guest (sign in first). Without early access
 * details from the API there is no button, as before.
 */
const LockedChapter = ({ chapter, privilege, member, onSubscribe }) => {
  const { t } = useTranslation();
  const when = chapter.unlocksAt ? unlockTime(chapter.unlocksAt) : "";
  return (
    <section aria-labelledby="locked-title" className="mt-4 flex flex-col items-center rounded-card bg-surface-container px-4 py-8 text-center lg:px-8">
      <span className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={Lock} size={28} className="text-on-surface-variant" />
      </span>
      <h2 id="locked-title" className="mt-4 text-title-md text-on-surface">
        {t("reader.locked.title")}
      </h2>
      <p className="mt-2 max-w-md text-body-md text-on-surface-variant">{chapter.lockMessage || t("reader.locked.message")}</p>
      {when && (
        <p className="mt-3 inline-flex items-center gap-2 text-body-md text-on-surface">
          <Icon icon={Hourglass} size={16} />
          {t("reader.locked.until", { when })}
        </p>
      )}
      {privilege && (
        <Button onClick={onSubscribe} className="mt-6 w-full max-w-xs">
          {member ? t("reader.locked.subscribe") : t("reader.locked.signIn")}
        </Button>
      )}
    </section>
  );
};

export default LockedChapter;
