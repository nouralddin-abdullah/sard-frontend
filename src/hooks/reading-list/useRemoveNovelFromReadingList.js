import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import Cookies from "js-cookie";

export const useRemoveNovelFromReadingList = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ readingListId, novelId }) => {
      const token = Cookies.get(TOKEN_KEY);
      await axios.delete(
        `${BASE_URL}/api/readinglist/${readingListId}/novels/${novelId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    },
    onSuccess: (_, variables) => {
      // The row goes at once (204 means it is out of the list); the list is asked again for its counts.
      queryClient.setQueryData(["readingList", variables.readingListId], (list) =>
        list?.novels
          ? {
              ...list,
              novels: list.novels.filter((novel) => novel.novelId !== variables.novelId),
              novelsCount: Math.max(0, (Number(list.novelsCount) || 0) - 1),
            }
          : list
      );
      queryClient.invalidateQueries({ queryKey: ["myReadingLists"] });
      queryClient.invalidateQueries({ queryKey: ["readingList", variables.readingListId] });
    },
  });
};
