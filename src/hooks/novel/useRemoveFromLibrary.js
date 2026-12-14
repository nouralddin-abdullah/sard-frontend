import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

/**
 * Removes a novel from the member's library (#33): DELETE /api/library/novel/{novelId} deletes her progress entry, so
 * the novel leaves «مكتبتي» and the home's «أكمل القراءة», and its new chapters stop notifying her. 204, also when it
 * wasn't there. Reading the novel again puts it back.
 *
 * Once the server agrees, the row leaves every cached page of the library at once (no refetch flash), and the library
 * and the novel's progress are asked again in the background.
 */
const removeFromLibrary = async (novelId) => {
  const response = await fetch(`${BASE_URL}/api/library/novel/${encodeURIComponent(novelId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${Cookies.get(TOKEN_KEY)}` },
  });
  if (!response.ok) throw await apiError(response, "تعذّرت إزالة الرواية من مكتبتك.");
};

const withoutNovel = (novelId) => (data) => {
  if (!data) return data;
  const drop = (page) =>
    page && Array.isArray(page.items)
      ? {
          ...page,
          items: page.items.filter((item) => item.novelId !== novelId),
          totalItemsCount: Math.max(0, (Number(page.totalItemsCount) || 0) - 1),
        }
      : page;
  // useGetReadingHistoryPages keeps { pages, pageParams }; useGetReadingHistory a single page.
  return Array.isArray(data.pages) ? { ...data, pages: data.pages.map(drop) } : drop(data);
};

export const useRemoveFromLibrary = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ novelId }) => removeFromLibrary(novelId),
    onSuccess: (_, { novelId }) => {
      queryClient.setQueriesData({ queryKey: ["readingHistory"] }, withoutNovel(novelId));
      queryClient.invalidateQueries({ queryKey: ["readingHistory"] });
      queryClient.invalidateQueries({ queryKey: ["novelReadingProgress", novelId] });
    },
  });
};
