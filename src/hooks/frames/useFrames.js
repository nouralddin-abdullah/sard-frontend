import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { memberRequest } from "../../utils/member-request";
import { showWorn } from "../user/her-look";

// The members' part of the frames (GET /api/frames, POST /api/frames/{key}/buy, PUT /api/frames/me/worn). Ask for nothing
// here before the app config says there are frames (hooks/app/useAppConfig, useFramesSwitch): off, each answers 404 FramesOff.

// A guest's shop isn't a member's: signing in reads it anew.
const shopKey = () => ["frames", Cookies.get(TOKEN_KEY) ? "member" : "guest"];
const retry = (count, error) => count < 1 && !(error?.status >= 400 && error.status < 500);

/** The shop: { balance, worn (a key), frames }, all there are and what she has of them; balance and worn null for a guest. */
export const useFrameShop = ({ enabled = true } = {}) =>
  useQuery({ queryKey: shopKey(), queryFn: () => memberRequest("/api/frames"), enabled, retry, staleTime: 30_000 });

/**
 * Buys a frame ({ key, price }: the price she saw). That she has it already is an answer that got lost on its way, and as
 * good as bought. After anything else the shop is read again before the failure is said: another price, fewer points, or,
 * where no answer came, whether it is hers after all.
 */
export const useBuyFrame = () => {
  const queryClient = useQueryClient();
  const readAgain = () => queryClient.invalidateQueries({ queryKey: ["frames"] });
  return useMutation({
    mutationFn: async ({ key, price }) => {
      try {
        return await memberRequest(`/api/frames/${encodeURIComponent(key)}/buy`, {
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
    networkMode: "always",
    retry: false,
    onSuccess: ({ balance }, { key }) => {
      queryClient.setQueryData(shopKey(), (shop) =>
        shop && {
          ...shop,
          balance: balance ?? shop.balance,
          frames: shop.frames.map((frame) => (frame.key === key ? { ...frame, owned: true } : frame)),
        }
      );
    },
    onError: readAgain,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["walletBalance"] });
      queryClient.invalidateQueries({ queryKey: ["transactionHistory"] });
    },
  });
};

/** Puts a frame she has round her picture (its key), or takes it off (null). Resolves to { worn }, the frame there is now. */
export const useWearFrame = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key) => memberRequest("/api/frames/me/worn", { method: "PUT", body: { key }, failed: "تعذّر تغيير الإطار، حاول مرة أخرى." }),
    networkMode: "always",
    retry: false,
    onSuccess: ({ worn }) => {
      queryClient.setQueryData(shopKey(), (shop) => shop && { ...shop, worn: worn?.key ?? null });
      showWorn(queryClient, { frame: worn });
    },
    // It isn't hers after all: the shop says what is.
    onError: (error) => error.code === "FrameNotOwned" && queryClient.invalidateQueries({ queryKey: ["frames"] }),
  });
};
