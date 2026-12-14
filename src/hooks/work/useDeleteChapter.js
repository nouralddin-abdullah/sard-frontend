import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// DELETE /api/novel/{novelId}/chapter/{chapterId}: 204. A refusal carries the API's code, status and Arabic message:
// 404 ChapterNotFound «الفصل غير موجود» (#80; already gone), 403 NotOwner, 400 OperationFailed.
const deleteChapter = async ({ workId, chapterId }) => {
	if (!workId) throw new Error("Missing work identifier");
	if (!chapterId) throw new Error("Missing chapter identifier");

	const accessToken = Cookies.get(TOKEN_KEY);
	const headers = {};
	if (accessToken) {
		headers.Authorization = `Bearer ${accessToken}`;
	}

	const response = await fetch(`${BASE_URL}/api/novel/${workId}/chapter/${chapterId}`, {
		method: "DELETE",
		headers,
	});

	if (!response.ok) {
		throw await apiError(response, "تعذّر حذف الفصل. حاول مرة أخرى.");
	}

	return response.text().then((text) => (text ? JSON.parse(text) : null)).catch(() => null);
};

export const useDeleteChapter = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: ["delete-chapter"],
		mutationFn: deleteChapter,
		onSuccess: (_data, variables) => {
			if (variables?.workId) {
				queryClient.invalidateQueries({ queryKey: ["my-works", variables.workId, "chapters"] });
				// Her novel's counts (chapters, words) and readers' list change with it.
				queryClient.invalidateQueries({ queryKey: ["my-works", variables.workId], exact: true });
				queryClient.invalidateQueries({ queryKey: ["novel", variables.workId, "chapters"] });
				// Early access counts and places the published chapters.
				queryClient.invalidateQueries({ queryKey: ["novel-privilege", variables.workId] });
			}
			if (variables?.workId && variables?.chapterId) {
				queryClient.invalidateQueries({
					queryKey: ["my-works", variables.workId, "chapters", variables.chapterId],
				});
			}
		},
	});
};
