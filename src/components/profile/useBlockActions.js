import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useSetBlocked } from "../../hooks/user/useBlockUser";
import { errorMessage } from "../../ui/error-message";

/**
 * Blocking and unblocking a member from their profile (POST /api/User/block, DELETE /api/User/block/{userId}; both
 * idempotent): `apply(blocked)` sends it and says how it went in a toast (the API's Arabic reason when refused), and
 * resolves true once done. useSetBlocked refreshes what a block changes (the profile's isBlockedByMe, the follows, the
 * member's posts and lists).
 */
const useBlockActions = (userId) => {
  const { t } = useTranslation();
  const { mutateAsync, isPending } = useSetBlocked();

  const apply = async (blocked) => {
    try {
      await mutateAsync({ userId, blocked });
      toast.success(blocked ? t("profile.block.blocked") : t("profile.block.unblocked"));
      return true;
    } catch (error) {
      toast.error(errorMessage(error) ?? error.message);
      return false;
    }
  };

  return { apply, pending: isPending };
};

export default useBlockActions;
