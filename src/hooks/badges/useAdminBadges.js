import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { memberRequest } from "../../utils/member-request";

// The admins' part of the badges (/api/admin/badges…), which works while badges are off too, for preparing them. Every
// change goes to the server's audit log. `networkMode: "always"`: without a connection an action fails and says so,
// instead of waiting for it and then running on its own.

const PAGE_SIZE = 20;
const RULES = ["admin-badges"];
const pathOf = (key, what = "") => `/api/admin/badges/${encodeURIComponent(key)}${what}`;

const reading = {
  networkMode: "always",
  retry: (count, error) => count < 1 && !(error.status < 500) && error.code !== "Offline",
  staleTime: 0,
  refetchOnReconnect: (query) => query.state.status === "error",
};

/** Every badge as it is stored, on or off: { enabled, readingIsKept, counters: [{ key, fromReading }], badges }. */
export const useBadgeRules = () =>
  useQuery({ queryKey: RULES, queryFn: () => memberRequest("/api/admin/badges"), enabled: Boolean(Cookies.get(TOKEN_KEY)), ...reading });

/** Who has a badge ({ key, level, taken, page }): { items, totalPages, totalItemsCount }, the latest first. */
export const useBadgeHolders = ({ key, level, taken, page }) =>
  useQuery({
    queryKey: [...RULES, "members", key, level, taken, page],
    queryFn: () => {
      const query = new URLSearchParams({ pageNumber: String(page), pageSize: String(PAGE_SIZE) });
      if (level) query.set("level", String(level));
      if (taken) query.set("taken", "true");
      return memberRequest(`${pathOf(key, "/members")}?${query}`);
    },
    placeholderData: keepPreviousData,
    ...reading,
  });

const useChange = (mutationFn) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    networkMode: "always",
    retry: false,
    // The numbers of who has what change with it.
    onSettled: () => queryClient.invalidateQueries({ queryKey: RULES }),
  });
};

/**
 * Reads the badges again, past what the page has, and resolves to { rules, badge }: the one with this key as it is now, or
 * null. The server takes a badge whole, so whoever changes one asks first what somebody else did to it since.
 */
export const useReadBadge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (key) => {
      const rules = await memberRequest("/api/admin/badges", { failed: "تعذّر الوصول إلى الشارة، حاول مرة أخرى." });
      queryClient.setQueryData(RULES, rules);
      return { rules, badge: rules.badges.find((one) => one.key === key) ?? null };
    },
    networkMode: "always",
    retry: false,
  });
};

/** Saves a badge, whole: a new one, or (`isNew` false) the one with the key as it shall be (read again first: useReadBadge). */
export const useSaveBadge = () =>
  useChange(({ badge, isNew }) =>
    memberRequest(isNew ? "/api/admin/badges" : pathOf(badge.key), {
      method: isNew ? "POST" : "PUT",
      body: badge,
      failed: "تعذّر حفظ الشارة، حاول مرة أخرى.",
    })
  );

/**
 * Whose a user name is, for naming them in the question: their display name, or null when it can't be told (nobody has it,
 * or they blocked this admin). Giving goes by the user name whatever this says.
 */
export const displayNameOf = async (userName) => {
  try {
    return (await memberRequest(`/api/User/${encodeURIComponent(userName)}`)).displayName?.trim() || null;
  } catch {
    return null;
  }
};

/** Gives a badge to members by user name, up to a level: { given, already, notFound }, the names of each. */
export const useGiveBadge = () =>
  useChange(({ key, userNames, level, note }) =>
    memberRequest(pathOf(key, "/give"), { method: "POST", body: { userNames, level, ...(note ? { note } : {}) }, failed: "تعذّر منح الشارة، حاول مرة أخرى." })
  );

/** Takes it back, from a level up: { taken, hadNot, notFound }. */
export const useTakeBadge = () =>
  useChange(({ key, userNames, level, note }) =>
    memberRequest(pathOf(key, "/take"), { method: "POST", body: { userNames, level, ...(note ? { note } : {}) }, failed: "تعذّر سحب الشارة، حاول مرة أخرى." })
  );

/** Stores a picture and resolves to { url, side, bytes }: the address goes into a level. */
export const useUploadBadgePicture = () =>
  useMutation({
    mutationFn: (file) => {
      const form = new FormData();
      form.append("image", file);
      return memberRequest("/api/admin/badges/pictures", { method: "POST", body: form, failed: "تعذّر رفع الصورة، حاول مرة أخرى." });
    },
    networkMode: "always",
    retry: false,
  });
