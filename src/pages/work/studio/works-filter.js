// The studio dashboard's filters (GET /api/myworks pages, filtered here as before): by status as the API gives it
// (Ongoing, Completed, an old Hiatus), «مخفية» for a hidden novel (isDraft, #76: made a draft in the app), and the
// title search, Arabic folded. Plain functions: works-filter.test.js.

import { normalizeArabic } from "../../../utils/arabic-text.js";

/** The statuses the studio names (ui.novel.status.*); any other is shown as nothing rather than guessed. */
export const KNOWN_STATUSES = ["Ongoing", "Completed", "Hiatus"];

/** The novel's status when the site knows it, else null. */
export const workStatus = (work) => (KNOWN_STATUSES.includes(work?.status) ? work.status : null);

/** Whether the novel is hidden from readers (a draft novel, #76). */
export const isHidden = (work) => work?.isDraft === true;

/**
 * The filter chips for these works: «الكل», «مستمرة» and «مكتملة» always (as before), «متوقفة» and «مخفية» only when a
 * work is one (a chip that can only ever show nothing is noise). Values: "all", a status, "hidden".
 */
export const filterOptions = (works) => {
  const options = ["all", "Ongoing", "Completed"];
  if (works.some((work) => work?.status === "Hiatus")) options.push("Hiatus");
  if (works.some(isHidden)) options.push("hidden");
  return options;
};

/** The works that match the chosen chip and the title search. */
export const filterWorks = (works, { filter = "all", search = "" } = {}) => {
  const term = normalizeArabic(search);
  return works.filter((work) => {
    if (filter === "hidden" ? !isHidden(work) : filter !== "all" && work?.status !== filter) return false;
    return !term || normalizeArabic(work?.title).includes(term);
  });
};
