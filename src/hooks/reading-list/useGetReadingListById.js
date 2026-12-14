import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import Cookies from "js-cookie";

export const useGetReadingListById = (readingListId) => {
  return useQuery({
    queryKey: ["readingList", readingListId],
    queryFn: async () => {
      const token = Cookies.get(TOKEN_KEY);
      const config = token 
        ? { headers: { Authorization: `Bearer ${token}` } }
        : {};
      
      const { data } = await axios.get(
        `${BASE_URL}/api/readinglist/${readingListId}`,
        config
      );
      return data;
    },
    enabled: Boolean(readingListId),
    staleTime: 1000 * 60 * 5,
    // 404: no such list, or its owner blocked the viewer; 403: a private list of someone else's (ReadingListPrivate);
    // 400: an id that can't be one. Retrying won't change those.
    retry: (failureCount, error) => ![400, 403, 404].includes(error?.response?.status) && failureCount < 3,
  });
};
