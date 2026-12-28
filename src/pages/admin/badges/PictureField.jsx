import { useTranslation } from "react-i18next";
import { useUploadBadgePicture } from "../../../hooks/badges/useAdminBadges";
import BadgePicture from "../../../ui/BadgePicture";
import PictureUpload from "../PictureUpload";
import { PICTURE_ACCEPT, pictureProblem } from "./badge-rules";

/** One picture of a level: what it is for, how it looks, and the button that uploads another (PictureUpload). */
const PictureField = ({ label, level, url, ...props }) => {
  const { t } = useTranslation();
  const upload = useUploadBadgePicture();
  const problemOf = (file, size) => {
    const wrong = pictureProblem(file, size);
    if (!wrong) return null;
    const { name, ...values } = wrong;
    return t(`admin.badges.problems.${name}`, values);
  };
  return (
    <PictureUpload
      label={label}
      actionLabel={(action) => t("admin.badges.picture.uploadNamed", { what: label, action, level })}
      picture={<BadgePicture src={url || null} className="w-16" />}
      hasPicture={Boolean(url)}
      accept={PICTURE_ACCEPT}
      upload={upload}
      problemOf={problemOf}
      {...props}
    />
  );
};

export default PictureField;
