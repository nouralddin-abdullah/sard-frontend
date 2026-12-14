import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useToggleFollow } from "../../hooks/user/useToggleFollow";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import Button from "../../ui/Button";
import AuthRequiredModal from "./AuthRequiredModal";

/**
 * Follow a member (docs/design/page-inventory.md §2, Phase 2A): a Button toggle, primary «تابع» while not following and
 * tonal «متابع» once following (the app's follow button inverts the same way). Optimistic: it turns at once and turns
 * back, with the API's reason in a toast, if the request is refused. A guest is asked to sign in first. `compact` is the
 * 40-tall size for rows (search results, follower lists); the props are the old component's, so its callers are
 * unchanged.
 */
const FollowToggle = ({ isFollowing, userId, compact = false, className }) => {
  const { t } = useTranslation();
  const [following, setFollowing] = useState(Boolean(isFollowing));
  const [lastProp, setLastProp] = useState(isFollowing);
  const [authOpen, setAuthOpen] = useState(false);
  const { data: currentUser } = useGetLoggedInUser();
  const { mutateAsync: toggleFollow, isPending } = useToggleFollow();

  // A new value from the server (a refetch after the toggle, another page of results) wins over the local one.
  if (isFollowing !== lastProp) {
    setLastProp(isFollowing);
    if (isFollowing !== undefined && isFollowing !== null) setFollowing(Boolean(isFollowing));
  }

  const onClick = async () => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    const before = following;
    setFollowing(!before);
    try {
      // The API is told the state before the change (follow when not following, unfollow when following).
      await toggleFollow({ isFollowed: before, userId });
    } catch (error) {
      console.warn("Follow: the change was refused or failed", error);
      // The API's Arabic reason (you can't follow this member...), or the hook's own.
      toast.error(error?.message || t("common.followFailed"));
      setFollowing(before);
    }
  };

  return (
    <>
      <Button
        variant={following ? "tonal" : "primary"}
        size={compact ? "compact" : "default"}
        icon={following ? Check : Plus}
        loading={isPending}
        onClick={onClick}
        className={className}
      >
        {following ? t("common.followed") : t("common.follow")}
      </Button>
      <AuthRequiredModal isOpen={authOpen} onClose={() => setAuthOpen(false)} action={t("common.followAuth")} />
    </>
  );
};

export default FollowToggle;
