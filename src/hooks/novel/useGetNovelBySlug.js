import { BASE_URL } from "../../constants/base-url";
import Cookies from "js-cookie";
import { TOKEN_KEY } from "../../constants/token-key";
import { useQuery } from "@tanstack/react-query";

const getNovel = async (novelSlug) => {
  const accessToken = Cookies.get(TOKEN_KEY);

  try {
    const response = await fetch(`${BASE_URL}/api/novel/${novelSlug}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      // The status tells a missing novel (404/400: maybe a renamed novel's old slug, useOldSlugRedirect) from a failure.
      const error = new Error("Error loading novel");
      error.status = response.status;
      throw error;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const useGetNovelBySlug = (slug) => {
  return useQuery({
    queryKey: ["novel", slug],
    queryFn: () => getNovel(slug),
    retry: (failures, error) => error?.status !== 404 && error?.status !== 400 && failures < 1,
  });
};
