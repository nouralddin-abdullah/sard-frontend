import { useQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// GET /api/myworks/{workId}/chapters/{chapterId}: the author's chapter as the editor loads it (ChapterSingleAuthorDTO:
// title, status, paragraphs in chapter format v1 with their comment counts, revision and updatedAt (#75), publishAt and
// wordsCount (#77)). A failure carries the API's status and Arabic message: 404 ChapterNotFound or NovelNotFound, 403
// NotOwner.
const fetchChapter = async (workId, chapterId) => {
  const accessToken = Cookies.get(TOKEN_KEY);

  let response;
  try {
    response = await fetch(`${BASE_URL}/api/myworks/${workId}/chapters/${chapterId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  } catch {
    throw new Error("حدث خطأ في الاتصال. تحقق من اتصالك بالإنترنت.");
  }

  if (!response.ok) {
    throw await apiError(response, "تعذّر تحميل الفصل");
  }

  return response.json();
};

// A chapter that isn't there or isn't hers won't come back by asking again.
const retry = (failures, error) => ![400, 401, 403, 404].includes(error?.status) && failures < 2;

export const useGetChapterById = (workId, chapterId, options = {}) => {
  return useQuery({
    queryKey: ["my-works", workId, "chapters", chapterId],
    queryFn: () => fetchChapter(workId, chapterId),
    enabled: Boolean(workId) && Boolean(chapterId),
    staleTime: 1000 * 30,
    retry,
    ...options,
  });
};
