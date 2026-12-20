import { useQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// GET /api/myworks/{id}: one of the author's novels (WorkDTO: title, summary, status, isDraft, genresList, coverImageUrl,
// chapterCount, totalViews, totalAverageScore, wordsCount (#77, null until counted), lastUpdatedAt, createdAt). A
// failure carries the API's status and Arabic message: 404 NovelNotFound, 403 NotOwner (another author's novel).
const fetchWork = async (workId) => {
	if (!workId) throw new Error("Missing work identifier");

	const accessToken = Cookies.get(TOKEN_KEY);
	const headers = {};
	if (accessToken) {
		headers.Authorization = `Bearer ${accessToken}`;
	}

	const response = await fetch(`${BASE_URL}/api/myworks/${workId}`, {
		headers,
	});

	if (!response.ok) {
		throw await apiError(response, "تعذّر تحميل الرواية");
	}

	return response.json();
};

// A novel that isn't there or isn't hers won't come back by asking again.
const retry = (failures, error) => ![400, 401, 403, 404].includes(error?.status) && failures < 2;

export const useGetWorkById = (workId, options = {}) => {
	return useQuery({
		queryKey: ["my-works", workId],
		queryFn: () => fetchWork(workId),
		enabled: Boolean(workId),
		staleTime: 1000 * 30,
		retry,
		...options,
	});
};
