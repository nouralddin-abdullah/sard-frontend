import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { memberRequest } from "../../utils/member-request";

// The admins' part of the frames (/api/admin/frames…), which works while frames are off too, for preparing them. As the
// badges' (hooks/badges/useAdminBadges): without a connection an action fails and says so, instead of running on its own later.

const PATH = "/api/admin/frames";
const RULES = ["admin-frames"];
const pathOf = (key, what = "") => `${PATH}/${encodeURIComponent(key)}${what}`;

/** Every frame as it is stored, on or off, with how many have it and how many paid: { enabled, frames }. */
export const useFrameRules = () =>
  useQuery({
    queryKey: RULES,
    queryFn: () => memberRequest(PATH),
    enabled: Boolean(Cookies.get(TOKEN_KEY)),
    networkMode: "always",
    retry: (count, error) => count < 1 && !(error.status < 500) && error.code !== "Offline",
    staleTime: 0,
    refetchOnReconnect: (query) => query.state.status === "error",
  });

const useChange = (mutationFn) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    networkMode: "always",
    retry: false,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: RULES });
      // The shop, for an admin who looks at it next.
      queryClient.invalidateQueries({ queryKey: ["frames"] });
    },
  });
};

/**
 * Reads the frames again, past what the page has, and resolves to the one with this key as it is now, or null: the server
 * takes a frame whole, so whoever changes one asks first what somebody else did to it since.
 */
export const useReadFrame = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (key) => {
      const rules = await memberRequest(PATH, { failed: "تعذّر الوصول إلى الإطار، حاول مرة أخرى." });
      queryClient.setQueryData(RULES, rules);
      return rules.frames.find((one) => one.key === key) ?? null;
    },
    networkMode: "always",
    retry: false,
  });
};

/** Saves a frame, whole: a new one, or (`isNew` false) the one with the key as it shall be (read again first: useReadFrame). */
export const useSaveFrame = () =>
  useChange(({ frame, isNew }) =>
    memberRequest(isNew ? PATH : pathOf(frame.key), { method: isNew ? "POST" : "PUT", body: frame, failed: "تعذّر حفظ الإطار، حاول مرة أخرى." })
  );

/** Gives a frame to members by user name: { given, already, notFound }, the names of each. */
export const useGiveFrame = () =>
  useChange(({ key, userNames, note }) =>
    memberRequest(pathOf(key, "/give"), { method: "POST", body: { userNames, ...(note ? { note } : {}) }, failed: "تعذّر منح الإطار، حاول مرة أخرى." })
  );

/** Stores a picture and resolves to { url, side, bytes, moves }: the address goes into a frame. */
export const useUploadFramePicture = () =>
  useMutation({
    mutationFn: (file) => {
      const form = new FormData();
      form.append("image", file);
      return memberRequest(`${PATH}/pictures`, { method: "POST", body: form, failed: "تعذّر رفع الصورة، حاول مرة أخرى." });
    },
    networkMode: "always",
    retry: false,
  });
