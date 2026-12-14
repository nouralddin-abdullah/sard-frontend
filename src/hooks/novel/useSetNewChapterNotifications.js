import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

/**
 * Turns one library novel's new-chapter notifications on or off (#33): PATCH /api/library/novel/{novelId} with
 * { notifyNewChapters }. 204, also when it already was; 404 NotInLibrary «هذه الرواية ليست في مكتبتك.» when the novel
 * isn't in her library. The error carries the API's Arabic message (else none: the caller says what failed) and its code.
 *
 * The switch flips at once in every cached copy (the library's pages, the home's «أكمل القراءة», the novel's progress)
 * and flips back if the server refuses, as the app's switch does. The requests go one after another (one mutation
 * scope), so a second flip while the first is on its way is sent after it and her last choice wins.
 */
const setNotifications = async ({ novelId, notify }) => {
  const response = await fetch(`${BASE_URL}/api/library/novel/${encodeURIComponent(novelId)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${Cookies.get(TOKEN_KEY)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ notifyNewChapters: notify }),
  });
  if (!response.ok) throw await apiError(response, "");
};

const withNotify = (novelId, notify) => (data) => {
  if (!data) return data;
  const page = (part) =>
    part && Array.isArray(part.items)
      ? {
          ...part,
          items: part.items.map((item) => (item.novelId === novelId ? { ...item, notifyNewChapters: notify } : item)),
        }
      : part;
  // useGetReadingHistoryPages keeps { pages, pageParams }; useGetReadingHistory a single page.
  return Array.isArray(data.pages) ? { ...data, pages: data.pages.map(page) } : page(data);
};

const withProgress = (notify) => (data) =>
  data?.progress ? { ...data, progress: { ...data.progress, notifyNewChapters: notify } } : data;

/**
 * mutate({ novelId, notify, previous, report }): `previous` is what the switch showed, for putting it back on a refusal;
 * `report(error)` is called when the server has answered (error null when it agreed), for every flip, even when the
 * component that made it has re-rendered or a flip of another novel came after it (mutate's own callbacks only run for
 * the last call).
 */
export const useSetNewChapterNotifications = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setNotifications,
    scope: { id: "library-new-chapter-notifications" },
    onMutate: async ({ novelId, notify, previous }) => {
      await queryClient.cancelQueries({ queryKey: ["readingHistory"] });
      queryClient.setQueriesData({ queryKey: ["readingHistory"] }, withNotify(novelId, notify));
      queryClient.setQueriesData({ queryKey: ["novelReadingProgress", novelId] }, withProgress(notify));
      return { previous };
    },
    // Only this novel's switch goes back (to what it showed before this flip); anything else changed meanwhile stays.
    onError: (_error, { novelId }, context) => {
      if (typeof context?.previous !== "boolean") return;
      queryClient.setQueriesData({ queryKey: ["readingHistory"] }, withNotify(novelId, context.previous));
      queryClient.setQueriesData({ queryKey: ["novelReadingProgress", novelId] }, withProgress(context.previous));
    },
    onSettled: (_data, error, { novelId, report }) => {
      report?.(error ?? null);
      // A refusal may mean the novel left her library meanwhile (NotInLibrary): ask again for the truth.
      if (error) {
        queryClient.invalidateQueries({ queryKey: ["readingHistory"] });
        queryClient.invalidateQueries({ queryKey: ["novelReadingProgress", novelId] });
      }
    },
  });
};
