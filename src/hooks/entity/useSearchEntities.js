import { useQuery } from "@tanstack/react-query";
import { BASE_URL } from "../../constants/base-url";
import { apiError } from "../../utils/api-error";

/**
 * GET /api/novels/{novelId}/entities/search?query&section&pageNumber&pageSize: the wiki's entries whose words match,
 * names first (no "_section_" rows). Anonymous: it was sent with a token from the wrong store before. Off until there
 * is something to search for (`enabled`).
 */
const searchEntities = async ({ novelId, query, section, pageNumber = 1, pageSize = 20 }) => {
  const params = new URLSearchParams();
  if (query) params.append("query", query);
  if (section) params.append("section", section);
  params.append("pageNumber", String(pageNumber));
  params.append("pageSize", String(pageSize));
  const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities/search?${params}`);
  if (!response.ok) throw await apiError(response, "تعذّر البحث في الموسوعة");
  return response.json();
};

export const useSearchEntities = (novelId, query, section, pageNumber = 1, pageSize = 20, enabled = true) =>
  useQuery({
    queryKey: ["entities-search", novelId, query, section, pageNumber, pageSize],
    queryFn: () => searchEntities({ novelId, query, section, pageNumber, pageSize }),
    enabled: enabled && !!novelId,
  });
