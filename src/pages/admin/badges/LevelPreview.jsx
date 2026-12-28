import { useTranslation } from "react-i18next";
import BadgePicture from "../../../ui/BadgePicture";

/** A level's pictures as members will see them: large, before and after it is earned, and small beside a name; on dark and on light. */
const LevelPreview = ({ image, smallImage }) => {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {["dark", "light"].map((theme) => (
        <figure key={theme} data-theme={theme} className="m-0 flex min-w-0 flex-col gap-3 rounded-input bg-surface p-3 text-on-surface">
          <figcaption className="text-label-md text-on-surface-variant">
            {t(theme === "dark" ? "admin.badges.picture.previewDark" : "admin.badges.picture.previewLight")}
          </figcaption>
          <div className="flex flex-wrap items-start gap-4">
            {[true, false].map((earned) => (
              <span key={String(earned)} className="flex w-20 flex-col items-center gap-1 text-center text-body-sm text-on-surface-variant">
                <BadgePicture src={image || null} earned={earned} className="w-full" />
                {t(earned ? "admin.badges.picture.previewEarned" : "admin.badges.picture.previewNot")}
              </span>
            ))}
          </div>
          <p className="flex items-center gap-1.5 text-title-sm">
            {t("admin.badges.picture.previewName")}
            {smallImage && <img src={smallImage} alt="" width={20} height={20} className="size-5 object-contain" />}
          </p>
        </figure>
      ))}
    </div>
  );
};

export default LevelPreview;
