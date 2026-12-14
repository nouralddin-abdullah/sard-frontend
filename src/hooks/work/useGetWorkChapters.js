import { useQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// GET /api/myworks/{workId}/chapters: every chapter of her novel, drafts too, in her order (ChaptersAuthorDTO: title,
// status, createdAt, publishedAt (#39), viewsCount, totalCommentsCount, wordsCount and publishAt (#77), revision and
// updatedAt (#75), isLocked, unlocksAt, lockedAt and isEarlyAccess (#94, #96) as non-subscribers meet them). A failure
// carries the API's status and Arabic message.
const fetchChapters = async (workId) => {
	if (!workId) throw new Error("Missing work identifier");

	const accessToken = Cookies.get(TOKEN_KEY);
	const headers = {};
	if (accessToken) {
		headers.Authorization = `Bearer ${accessToken}`;
	}

	const response = await fetch(`${BASE_URL}/api/myworks/${workId}/chapters`, {
		headers,
	});

	if (!response.ok) {
		throw await apiError(response, "تعذّر تحميل الفصول");
	}

	return response.json();
};

const retry = (failures, error) => ![400, 401, 403, 404].includes(error?.status) && failures < 2;

export const useGetWorkChapters = (workId, options = {}) => {
	return useQuery({
		queryKey: ["my-works", workId, "chapters"],
		queryFn: () => fetchChapters(workId),
		enabled: Boolean(workId),
		staleTime: 1000 * 30,
		retry,
		...options,
	});
};
