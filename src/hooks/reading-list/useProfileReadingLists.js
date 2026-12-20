import { useInfiniteQuery } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { BASE_URL } from "../../constants/base-url";
import { TOKEN_KEY } from "../../constants/token-key";
import { apiError } from "../../utils/api-error";

// The reading lists a profile shows (its «قوائم القراءة» tab), page by page with «عرض المزيد»: the member's own lists,
// private ones included (GET /api/readinglist/my-lists), the lists she follows (GET /api/readinglist/followed), or
// someone else's public lists (GET /api/readinglist/user/{userName}: an empty page when she blocked them, 404 when they
// blocked her). Each answer is { items: ReadingListPreviewDTO[], totalPages, totalItemsCount, ... }. The keys keep the
// prefixes that creating, editing, deleting, following and blocking refresh ("myReadingLists", "followedReadingLists",
// "userReadingLists"). A failure is an Error with the API's Arabic message and status.

const PAGE_SIZE = 12;

const authHeaders = () => {
  const token = Cookies.get(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getPage = async (path, pageNumber, pageSize) => {
  const params = new URLSearchParams({ pageNumber: String(pageNumber), pageSize: String(pageSize) });
  const response = await fetch(`${BASE_URL}${path}?${params}`, { headers: authHeaders() });
  if (!response.ok) throw await apiError(response, "تعذّر تحميل قوائم القراءة");
  return response.json();
};

const nextPage = (lastPage, allPages) =>
  (lastPage?.items?.length ?? 0) > 0 && allPages.length < (Number(lastPage?.totalPages) || 0) ? allPages.length + 1 : undefined;

const listsQuery = (queryKey, path, enabled, pageSize) => ({
  queryKey,
  queryFn: ({ pageParam }) => getPage(path, pageParam, pageSize),
  initialPageParam: 1,
  getNextPageParam: nextPage,
  enabled,
});

/** Her own lists, public and private. */
export const useMyReadingListsPages = ({ enabled = true, pageSize = PAGE_SIZE } = {}) =>
  useInfiniteQuery(listsQuery(["myReadingLists", "pages", pageSize], "/api/readinglist/my-lists", enabled, pageSize));

/** The lists she follows. */
export const useFollowedReadingListsPages = ({ enabled = true, pageSize = PAGE_SIZE } = {}) =>
  useInfiniteQuery(listsQuery(["followedReadingLists", "pages", pageSize], "/api/readinglist/followed", enabled, pageSize));

/** Someone's public lists. */
export const useUserReadingListsPages = (userName, { enabled = true, pageSize = PAGE_SIZE } = {}) =>
  useInfiniteQuery(
    listsQuery(
      ["userReadingLists", userName, "pages", pageSize],
      `/api/readinglist/user/${encodeURIComponent(userName ?? "")}`,
      Boolean(userName) && enabled,
      pageSize
    )
  );
