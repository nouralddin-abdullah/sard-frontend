import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { BASE_URL } from "../../constants/base-url";
import { findRenamedSlug, mayBeRenamed, renamedTarget } from "../../pages/novel/details/novel-page";

// The API's maximum page size for the novel list, and how many pages to read at most (as the SEO worker).
const PAGE_SIZE = 1000;
const MAX_PAGES = 10;

/** Every public novel (GET /api/novel: id, slug, title), page after page. */
const fetchPublicNovels = async () => {
  const page = async (number) => {
    const response = await fetch(`${BASE_URL}/api/novel?pageNumber=${number}&pageSize=${PAGE_SIZE}`);
    if (!response.ok) throw new Error("Failed to load the novel list");
    return response.json();
  };
  const first = await page(1);
  const pages = Math.min(Number(first?.totalPages) || 1, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, index) => page(index + 2)));
  return [first, ...rest].flatMap((result) => result?.items ?? []);
};

/**
 * A renamed novel's old address, for people (docs/seo/spa-followups.md §5a). When GET /api/novel/{slug} found nothing
 * (`missing`) and the slug starts with the id's five hex characters, look the prefix up in the novel list; exactly one
 * other slug: replace the address with the novel's current page (the same chapter on the chapter route, the same
 * `subpage` on a novel's sub-page such as "supporters"; the query kept).
 * The SEO worker gives crawlers a 301 by the same rule; it doesn't redirect people because its list can be an hour old.
 *
 * Returns `checking`: true while the look-up runs or the redirect is under way (show a placeholder, not the not-found
 * view); false once the answer is that there is no such novel (or the list failed: the not-found view as before).
 */
export const useOldSlugRedirect = ({ slug, missing, chapterId, subpage }) => {
  const navigate = useNavigate();
  const { search } = useLocation();
  const enabled = Boolean(missing) && mayBeRenamed(slug);
  const list = useQuery({
    queryKey: ["novel-list", "all"],
    queryFn: fetchPublicNovels,
    enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
  const target = enabled && list.data ? findRenamedSlug(list.data, slug) : null;

  useEffect(() => {
    if (target) navigate(renamedTarget(target, { chapterId, subpage, search }), { replace: true });
  }, [target, chapterId, subpage, search, navigate]);

  return { checking: enabled && (list.isPending || Boolean(target)) };
};
