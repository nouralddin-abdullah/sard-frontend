import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { memberRequest } from "../../utils/member-request";

// The members' part of the badges (GET and PUT /api/badges/me…, GET /api/User/{userName}/badges). Ask for nothing here
// before the app config says there are badges (hooks/app/useAppConfig, useBadgesSwitch): off, each answers 404 BadgesOff.

const MINE = ["badges", "me"];
const retry = (count, error) => count < 1 && !(error?.status >= 400 && error.status < 500);

/** Her page: { worn, onProfile, badges }, every badge that is on with its levels and how far she is. */
export const useMyBadges = ({ enabled = true } = {}) =>
  useQuery({ queryKey: MINE, queryFn: () => memberRequest("/api/badges/me"), enabled, retry, staleTime: 30_000 });

/**
 * What she earned and wasn't shown yet: { badges: [{ key, level, … }] }. Read once each time the page is opened, so that
 * the marks stay while she looks, though the server has been told (useMarkBadgesSeen).
 */
export const useNewBadges = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: ["badges", "new"],
    queryFn: () => memberRequest("/api/badges/me/new"),
    enabled,
    retry,
    staleTime: Infinity,
    gcTime: 0,
  });

/** She was shown these ([{ key, level }]). Nothing is said when it fails: they are only new once more. */
export const useMarkBadgesSeen = () =>
  useMutation({
    mutationFn: (badges) => memberRequest("/api/badges/me/seen", { method: "POST", body: { badges } }),
    retry: false,
  });

// Every kept answer that may have her name in it: each comes with the badge she wore when it was read.
const WITH_HER_NAME = [
  "user-data",
  "novel",
  "chapterComments",
  "paragraphComments",
  "postComments",
  "commentReplies",
  "novel-reviews",
  "userPosts",
  "post",
  "top-supporters",
  "recent-gifts",
  "global-leaderboard",
  "searchUsers",
  "followers-list",
  "following-list",
  "readingList",
  "competition",
  "competition-novels",
];

/** Puts a badge she has beside her name (its key), or none (null). Resolves to { worn }, what is there now. */
export const useWearBadge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key) =>
      memberRequest("/api/badges/me/worn", {
        method: "PUT",
        body: { key },
        failed: "تعذّر تغيير الشارة التي بجانب اسمك.",
      }),
    networkMode: "always",
    retry: false,
    onSuccess: ({ worn }) => {
      queryClient.setQueryData(MINE, (mine) => (mine ? { ...mine, worn } : mine));
      queryClient.setQueryData(["me"], (me) => (me ? { ...me, badge: worn } : me));
      // Read again when she next comes to them, not now.
      for (const key of WITH_HER_NAME) queryClient.invalidateQueries({ queryKey: [key], refetchType: "none" });
    },
  });
};

/** Whether others see on her profile what she has earned: at once, and back as it was when the server refuses. */
export const useShowBadgesOnProfile = () => {
  const queryClient = useQueryClient();
  const show = (onProfile) => queryClient.setQueryData(MINE, (mine) => (mine ? { ...mine, onProfile } : mine));
  return useMutation({
    mutationFn: (onProfile) =>
      memberRequest("/api/badges/me/profile", { method: "PUT", body: { onProfile }, failed: "تعذّر حفظ اختيارك، حاول مرة أخرى." }),
    networkMode: "always",
    retry: false,
    onMutate: async (onProfile) => {
      await queryClient.cancelQueries({ queryKey: MINE });
      show(onProfile);
    },
    onSuccess: ({ onProfile }) => show(onProfile),
    onError: (_, onProfile) => show(!onProfile),
  });
};

/** What a member has earned: { worn, badges }, each badge at its highest level. 404 UserNotFound as her profile's. */
export const useMemberBadges = (userName, { enabled = true } = {}) =>
  useQuery({
    queryKey: ["badges", "of", userName?.toLowerCase()],
    queryFn: () => memberRequest(`/api/User/${encodeURIComponent(userName)}/badges`),
    enabled: enabled && Boolean(userName),
    retry,
    staleTime: 60_000,
  });
