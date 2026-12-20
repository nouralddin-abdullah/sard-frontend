import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// PATCH /api/myworks/{workId}/chapters { orderedChapterIds }: every chapter of the novel, drafts too, each once, in the
// new order. 200 with no body; 400 InvalidChapterOrder «يجب أن يضم ترتيب الفصول كل فصل من فصول الرواية مرة واحدة» when
// the ids aren't exactly the novel's chapters (one deleted or added elsewhere meanwhile). The error carries the code,
// the status and the API's Arabic message.
const patchChapterOrder = async ({ workId, orderedChapterIds }) => {
	if (!workId) throw new Error("Missing work identifier");
	if (!Array.isArray(orderedChapterIds)) throw new Error("Missing chapter ordering");

	const accessToken = Cookies.get(TOKEN_KEY);
	const headers = {
		"Content-Type": "application/json",
	};
	if (accessToken) {
		headers.Authorization = `Bearer ${accessToken}`;
	}

	const response = await fetch(`${BASE_URL}/api/myworks/${workId}/chapters`, {
		method: "PATCH",
		headers,
		body: JSON.stringify({ orderedChapterIds }),
	});

	if (!response.ok) {
		throw await apiError(response, "تعذّر حفظ ترتيب الفصول. حاول مرة أخرى.");
	}

	// Handle 204 No Content or any empty response body
	const contentType = response.headers.get("content-type");
	if (response.status === 204 || !contentType || !contentType.includes("application/json")) {
		return { success: true };
	}

	// Check if response has content before parsing
	const text = await response.text();
	if (!text) {
		return { success: true };
	}

	return JSON.parse(text);
};

export const useReorderWorkChapters = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: ["reorder-chapters"],
		mutationFn: patchChapterOrder,
		onSuccess: (_data, variables) => {
			if (variables?.workId) {
				queryClient.invalidateQueries({ queryKey: ["my-works", variables.workId, "chapters"] });
				// Readers' chapter list follows her order, and so do early access's places (the first locked chapter's).
				queryClient.invalidateQueries({ queryKey: ["novel", variables.workId, "chapters"] });
				queryClient.invalidateQueries({ queryKey: ["novel-privilege", variables.workId] });
			}
		},
	});
};
