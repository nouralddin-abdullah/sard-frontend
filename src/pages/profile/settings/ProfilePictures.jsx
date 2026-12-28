import { useEffect, useId, useRef, useState } from "react";
import { Camera, CircleAlert, CircleUserRound, ImagePlus, Image as ImageIcon } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { useFramesSwitch } from "../../../hooks/app/useAppConfig";
import Avatar from "../../../ui/Avatar";
import Button from "../../../ui/Button";
import Icon from "../../../ui/Icon";
import { canDecodeImage } from "./decode-image";
import { IMAGE_TYPES, imageIssue, megabytes } from "./profile-form";

/** A chosen file as an object URL for its preview, released when the file changes or the form goes. */
const usePreview = (file) => {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return undefined;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
};

/**
 * The profile's pictures in the settings: the banner (3:1, 4:1 from 640) with the avatar (96) over its edge, as the
 * profile page shows them, and a button for each that opens the file picker. A new picture shows at once and is sent
 * with «حفظ التعديلات»; one that isn't JPEG, PNG or WebP, is over 5 MB, or can't be opened (damaged) is refused here
 * with the reason under the buttons (`errors`: the server's reason for an upload it refused). A third leads to the frames'
 * shop, while there is one.
 */
const ProfilePictures = ({ user, name, photo, banner, onPhoto, onBanner, errors = {} }) => {
  const { t } = useTranslation();
  const frames = useFramesSwitch();
  const photoInput = useRef(null);
  const bannerInput = useRef(null);
  const messageId = useId();
  const [refused, setRefused] = useState({});
  const photoPreview = usePreview(photo);
  const bannerPreview = usePreview(banner);
  const photoSrc = photoPreview ?? user.profilePhoto ?? null;
  const [brokenBanner, setBrokenBanner] = useState(null);
  const bannerChoice = bannerPreview ?? user.profileBanner ?? null;
  // A banner that can't load shows as none (the empty banner's icon), as the profile page does.
  const bannerSrc = bannerChoice && bannerChoice !== brokenBanner ? bannerChoice : null;

  const pick = (kind, onPick) => async (event) => {
    const file = event.target.files?.[0];
    // The same file can be picked again after a refusal.
    event.target.value = "";
    if (!file) return;
    const issue = imageIssue(file) ?? ((await canDecodeImage(file)) ? null : "unreadable");
    const reason = {
      type: t("account.settings.profile.imageType"),
      size: t("account.settings.profile.imageSize", { size: megabytes(file.size) }),
      unreadable: t("account.settings.profile.imageUnreadable"),
    }[issue];
    setRefused((current) => ({ ...current, [kind]: reason ?? null }));
    if (!issue) onPick(file);
  };

  const messages = [refused.photo ?? errors.profilePhoto, refused.banner ?? errors.profileBanner].filter(Boolean);

  return (
    <div className="flex flex-col">
      <div className="relative aspect-[3/1] overflow-hidden rounded-card bg-surface-container-high image-frame sm:aspect-[4/1]">
        {bannerSrc ? (
          <img src={bannerSrc} alt="" onError={() => setBrokenBanner(bannerSrc)} className="size-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center">
            <Icon icon={ImageIcon} size={28} className="text-on-surface-variant" />
          </span>
        )}
      </div>
      <div className="-mt-10 flex items-end gap-4 ps-4">
        <span className="rounded-full bg-surface-container p-1">
          <Avatar src={photoSrc} name={name} size={96} decorative frame={user.frame} />
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="outlined"
          size="compact"
          icon={Camera}
          onClick={() => photoInput.current?.click()}
          aria-describedby={messageId}
        >
          {photoSrc ? t("account.settings.profile.changePhoto") : t("account.settings.profile.addPhoto")}
        </Button>
        <Button
          variant="outlined"
          size="compact"
          icon={ImagePlus}
          onClick={() => bannerInput.current?.click()}
          aria-describedby={messageId}
        >
          {bannerSrc ? t("account.settings.profile.changeBanner") : t("account.settings.profile.addBanner")}
        </Button>
        {frames.on && (
          <Button variant="outlined" size="compact" icon={CircleUserRound} href="/frames">
            {t(user.frame ? "frames.change" : "frames.pick")}
          </Button>
        )}
      </div>
      <input
        ref={photoInput}
        id="profile-photo-input"
        type="file"
        accept={IMAGE_TYPES.join(",")}
        hidden
        onChange={pick("photo", onPhoto)}
      />
      <input
        ref={bannerInput}
        id="profile-banner-input"
        type="file"
        accept={IMAGE_TYPES.join(",")}
        hidden
        onChange={pick("banner", onBanner)}
      />
      <div id={messageId} className="mt-2 flex flex-col gap-1 text-body-sm">
        {messages.map((message) => (
          <p key={message} role="alert" className="flex items-start gap-1 text-error">
            <Icon icon={CircleAlert} size={16} className="mt-0.5" />
            <span>{message}</span>
          </p>
        ))}
        {(photo || banner) && <p className="text-on-surface">{t("account.settings.profile.newPicture")}</p>}
        <p className="text-on-surface-variant">
          {t("account.settings.profile.imageHint")}{" "}
          <Trans i18nKey="account.settings.profile.photoHint" components={{ size: <bdi dir="ltr" /> }} />
        </p>
      </div>
    </div>
  );
};

export default ProfilePictures;
