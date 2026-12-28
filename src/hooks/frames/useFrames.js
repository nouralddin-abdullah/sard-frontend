import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { memberRequest } from "../../utils/member-request";
import { showWorn } from "../user/her-look";

// The members' part of the frames (GET /api/frames, POST /api/frames/{key}/buy, PUT /api/frames/me/worn). Ask for nothing
// here before the app config says there are frames (hooks/app/useAppConfig, useFramesSwitch): off, each answers 404 FramesOff.
//
// A shop is somebody's: it is kept by the token it was read with, and only bought from and worn from as that member. Another
// tab may have signed somebody else in since (the cookie is one for all): then nothing is sent, and the error's code is
// AccountChanged.

const FRAMES = ["frames"];
const shopKey = (token) => [...FRAMES, token];
const retry = (count, error) => count < 1 && !(error?.status >= 400 && error.status < 500);

/** The token of who is signed in now, or null. */
export const signedInToken = () => Cookies.get(TOKEN_KEY) ?? null;

/** Sends as the member the shop was read as (`token`), or not at all. */
const sendAs = async (token, path, options) => {
  if (signedInToken() !== token) {
    const error = new Error("Another account is signed in now");
    error.code = "AccountChanged";
    throw error;
  }
  return memberRequest(path, { ...options, token });
};

/** The shop: { balance, worn (a key), frames }, all there are and what she has of them; balance and worn null for a guest. */
export const useFrameShop = ({ enabled = true, token = signedInToken() } = {}) =>
  useQuery({ queryKey: shopKey(token), queryFn: () => memberRequest("/api/frames", { token }), enabled, retry, staleTime: 30_000 });

/** What both changes of the shop share: a reading that began before one never lands over what came of it. */
const useShopChange = (token, { mutationFn, inShop, onSuccess, onError, onSettled }) => {
  const queryClient = useQueryClient();
  const dropReadings = () => queryClient.cancelQueries({ queryKey: FRAMES });
  return useMutation({
    mutationFn,
    networkMode: "always",
    retry: false,
    onMutate: dropReadings,
    onSuccess: async (answer, sent) => {
      await dropReadings();
      queryClient.setQueryData(shopKey(token), (shop) => shop && inShop(shop, answer, sent));
      onSuccess?.(answer, sent);
    },
    onError,
    onSettled,
  });
};

/**
 * Buys a frame ({ key, price }: the price she saw). That she has it already is an answer that got lost on its way, and as
 * good as bought. After another refusal the shop is read again before it is said: another price, fewer points, or, where no
 * answer came, whether it is hers after all; not when the session has ended, which would only make it a guest's.
 *
 * `onSuccess`, `onError` and `onSettled` are called whatever has become of the page meanwhile.
 */
export const useBuyFrame = (token, { onSuccess, onError, onSettled } = {}) => {
  const queryClient = useQueryClient();
  const readAgain = () => queryClient.invalidateQueries({ queryKey: FRAMES });
  return useShopChange(token, {
    mutationFn: async ({ key, price }) => {
      try {
        return await sendAs(token, `/api/frames/${encodeURIComponent(key)}/buy`, {
          method: "POST",
          body: { price },
          failed: "تعذّر شراء الإطار، حاول مرة أخرى.",
        });
      } catch (error) {
        if (error.code !== "FrameOwned") throw error;
        await readAgain();
        return { balance: null, owned: true };
      }
    },
    inShop: (shop, { balance }, { key }) => ({
      ...shop,
      balance: balance ?? shop.balance,
      frames: shop.frames.map((frame) => (frame.key === key ? { ...frame, owned: true } : frame)),
    }),
    onSuccess,
    onError: async (error) => {
      if (error.status !== 401 && error.code !== "AccountChanged") await readAgain();
      onError?.(error);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["walletBalance"] });
      queryClient.invalidateQueries({ queryKey: ["transactionHistory"] });
      onSettled?.();
    },
  });
};

/** Puts a frame she has round her picture (its key), or takes it off (null). Resolves to { worn }, the frame there is now. */
export const useWearFrame = (token, { onError } = {}) => {
  const queryClient = useQueryClient();
  return useShopChange(token, {
    mutationFn: (key) => sendAs(token, "/api/frames/me/worn", { method: "PUT", body: { key }, failed: "تعذّر تغيير الإطار، حاول مرة أخرى." }),
    inShop: (shop, { worn }) => ({ ...shop, worn: worn?.key ?? null }),
    onSuccess: ({ worn }) => showWorn(queryClient, { frame: worn }),
    onError: (error) => {
      // It isn't hers after all: the shop says what is.
      if (error.code === "FrameNotOwned") queryClient.invalidateQueries({ queryKey: FRAMES });
      onError?.(error);
    },
  });
};
