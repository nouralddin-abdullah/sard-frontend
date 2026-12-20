import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiErrorWithDetails } from "../../utils/api-error";

// PATCH /api/myworks/{id} { title, summary, status, genreIds }: a field left out stays as it is; one sent follows
// creating's rules and messages (#76). 200 { success, message }. A refusal is 400: the validation problem (errors by
// field) or { success: false, code, message } (InvalidGenres); 403 NotOwner, 404 NovelNotFound. The error carries the
// code, the status, the fields' messages (details.validationErrors) and the API's Arabic message.
const patchWork = async ({ workId, payload }) => {
	if (!workId) throw new Error("Missing work identifier");
	if (!payload) throw new Error("Missing update payload");

	const accessToken = Cookies.get(TOKEN_KEY);
	const headers = {
		"Content-Type": "application/json",
	};
	if (accessToken) {
		headers.Authorization = `Bearer ${accessToken}`;
	}

	const response = await fetch(`${BASE_URL}/api/myworks/${workId}`, {
		method: "PATCH",
		headers,
		body: JSON.stringify(payload),
	});

	if (!response.ok) {
		throw await apiErrorWithDetails(response, "تعذّر حفظ التعديلات. حاول مرة أخرى.");
	}

	return response.json().catch(() => ({}));
};

export const useUpdateWork = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: ["update-work"],
		mutationFn: patchWork,
		onSuccess: (_data, variables) => {
			if (variables?.workId) {
				queryClient.invalidateQueries({ queryKey: ["my-works", variables.workId] });
			}
			// Her list and the novel page show the title, the summary and the genres too.
			queryClient.invalidateQueries({ queryKey: ["my-works"] });
			queryClient.invalidateQueries({ queryKey: ["novel"] });
		},
	});
};
