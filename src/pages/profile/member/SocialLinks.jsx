import { Copy, Link as LinkIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import Chip from "../../../ui/Chip";
import { webAddress } from "./profile-state";

/**
 * The member's links, as the app's profile shows them: Facebook and X open in a new tab (only web pages, as the settings
 * check them; an older value that isn't one is left out), Discord is a handle and is copied (Discord has no profile
 * links). Chips, 32 to the eye in a 48 touch target. Nothing when there are none.
 */
const SocialLinks = ({ user }) => {
  const { t } = useTranslation();
  const facebook = webAddress(user?.facebookUrl);
  const twitter = webAddress(user?.twitterUrl);
  const discord = String(user?.discordUrl ?? "").trim();
  if (!facebook && !twitter && !discord) return null;

  const copyDiscord = async () => {
    try {
      await navigator.clipboard.writeText(discord);
      toast.success(t("profile.header.discordCopied"));
    } catch {
      toast.error(t("profile.header.copyFailed"));
    }
  };

  const external = { target: "_blank", rel: "noopener noreferrer nofollow ugc" };
  return (
    <ul aria-label={t("profile.header.links")} className="flex flex-wrap gap-x-2 gap-y-4 py-2">
      {facebook && (
        <li>
          <Chip href={facebook} icon={LinkIcon} {...external}>
            {t("profile.header.facebook")}
          </Chip>
        </li>
      )}
      {twitter && (
        <li>
          <Chip href={twitter} icon={LinkIcon} {...external}>
            {t("profile.header.twitter")}
          </Chip>
        </li>
      )}
      {discord && (
        <li>
          <Chip
            icon={Copy}
            aria-pressed={undefined}
            aria-label={t("profile.header.discordCopy", { handle: discord })}
            title={discord}
            onClick={copyDiscord}
          >
            {t("profile.header.discord")}
          </Chip>
        </li>
      )}
    </ul>
  );
};

export default SocialLinks;
