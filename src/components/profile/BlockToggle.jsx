import { useState } from "react";
import { Ban, EllipsisVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import ConfirmDialog from "../../ui/ConfirmDialog";
import IconButton from "../../ui/IconButton";
import Menu from "../../ui/Menu";
import MenuItem from "../../ui/MenuItem";
import useBlockActions from "./useBlockActions";

/**
 * Blocking another member from their profile (docs/design/page-inventory.md Phase 3B: BlockToggle through a menu, as
 * the app's profile «⋮»): a «خيارات الحساب» menu with «حظر {name}» or «إلغاء حظر {name}». Blocking asks first: it ends
 * the follows between the two, hides the blocked member's comments, reviews and posts from the blocker, and keeps them
 * from following, answering or notifying the blocker, or opening the blocker's profile. While blocked, «إلغاء الحظر»
 * also sits next to the menu, where the follow button was (the API refuses following until the block is lifted).
 * Same props as before.
 */
const BlockToggle = ({ userId, displayName, isBlocked }) => {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const { apply, pending } = useBlockActions(userId);

  const block = async () => {
    if (await apply(true)) setConfirming(false);
  };

  return (
    <>
      {isBlocked && (
        <Button variant="tonal" size="compact" icon={Ban} loading={pending} onClick={() => apply(false)}>
          {t("profile.block.unblock")}
        </Button>
      )}
      <Menu
        label={t("profile.block.menu")}
        trigger={(props) => <IconButton icon={EllipsisVertical} label={t("profile.block.menu")} {...props} />}
      >
        {isBlocked ? (
          <MenuItem icon={Ban} onSelect={() => apply(false)}>
            {t("profile.block.unblockName", { name: displayName })}
          </MenuItem>
        ) : (
          <MenuItem icon={Ban} destructive onSelect={() => setConfirming(true)}>
            {t("profile.block.block", { name: displayName })}
          </MenuItem>
        )}
      </Menu>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={block}
        destructive
        loading={pending}
        title={t("profile.block.title", { name: displayName })}
        message={t("profile.block.message")}
        confirmLabel={t("profile.block.confirm")}
      />
    </>
  );
};

export default BlockToggle;
