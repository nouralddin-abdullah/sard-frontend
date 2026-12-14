// A novel's details form (create /novel/create, edit /dashboard/works/:workId/edit): its values, its rules and what is
// sent. The rules are the API's (backend Application/Novels/NovelRules.cs, checked alike on create and edit since #76):
// a title of 4 to 40 characters, a summary of 4 to 2000, one to four genres, each once; a status of Ongoing or
// Completed (UpdateNovelCommandValidator); a cover on create (CreateNovelCommandValidator). Plain functions, no React:
// unit-tested in novel-form.test.js.

export const TITLE_MIN = 4;
export const TITLE_MAX = 40;
export const SUMMARY_MIN = 4;
export const SUMMARY_MAX = 2000;
export const GENRES_MAX = 4;

/** The statuses an author can choose (the API refuses any other on an edit). */
export const NOVEL_STATUSES = ["Ongoing", "Completed"];

/** A new novel's form: empty. The API makes every new novel «Ongoing». */
export const emptyValues = () => ({ title: "", summary: "", genreIds: [], status: "Ongoing" });

/**
 * The form filled in from a work (`GET /api/myworks/{id}`): its title, summary, genre ids (genresList) and status as it
 * is, also one the form doesn't offer (an old «Hiatus»), which is then sent only if she picks another.
 */
export const valuesOf = (work) => ({
  title: work?.title ?? "",
  summary: work?.summary ?? "",
  genreIds: (work?.genresList ?? []).map((genre) => Number(genre?.id)).filter(Number.isFinite),
  status: typeof work?.status === "string" ? work.status : "",
});

/** Whether two genre lists hold the same genres (the API keeps them as a set). */
export const sameGenres = (a = [], b = []) => {
  if (a.length !== b.length) return false;
  const left = [...a].sort((x, y) => x - y);
  const right = [...b].sort((x, y) => x - y);
  return left.every((id, index) => id === right[index]);
};

/** Whether the details differ from the saved ones (spaces around the title and summary are not a change). */
export const detailsChanged = (values, saved) =>
  values.title.trim() !== saved.title.trim() ||
  values.summary.trim() !== saved.summary.trim() ||
  values.status !== saved.status ||
  !sameGenres(values.genreIds, saved.genreIds);

/** Picks or drops a genre; a fifth one is not added (the chips say why). */
export const toggleGenre = (ids, id) => {
  if (ids.includes(id)) return ids.filter((item) => item !== id);
  if (ids.length >= GENRES_MAX) return ids;
  return [...ids, id];
};

const lengthIssue = (text, min, max) => {
  const value = text.trim();
  if (!value) return "required";
  if (value.length < min) return "short";
  if (value.length > max) return "long";
  return null;
};

/**
 * What stops the form from being sent, by field: title and summary ("required", "short", "long"), genres ("required",
 * "tooMany"), cover ("required", when `coverRequired` and there is none). Empty when it can be sent. Lengths count what
 * is sent: the text without the spaces around it.
 */
export const novelIssues = (values, { coverRequired = false, hasCover = false } = {}) => {
  const issues = {};
  const title = lengthIssue(values.title, TITLE_MIN, TITLE_MAX);
  if (title) issues.title = title;
  const summary = lengthIssue(values.summary, SUMMARY_MIN, SUMMARY_MAX);
  if (summary) issues.summary = summary;
  if (values.genreIds.length === 0) issues.genres = "required";
  else if (values.genreIds.length > GENRES_MAX) issues.genres = "tooMany";
  if (coverRequired && !hasCover) issues.cover = "required";
  return issues;
};

/** The ids of a form's fields (NovelForm), so a failed submit can focus the first one to fix. */
export const fieldIds = (prefix) => ({
  cover: `${prefix}-cover`,
  title: `${prefix}-title`,
  summary: `${prefix}-summary`,
  genres: `${prefix}-genres`,
  status: `${prefix}-status`,
});

/** The fields in the order the form shows them: the first with an issue gets the focus. */
export const FIELD_ORDER = ["cover", "title", "summary", "genres", "status"];

/**
 * The body of `PATCH /api/myworks/{id}`: the title and summary without the spaces around them, the genres, and the
 * status only when it is one an author can set (a novel still «Hiatus» keeps it until she picks another).
 */
export const updatePayload = (values) => {
  const payload = { title: values.title.trim(), summary: values.summary.trim(), genreIds: [...values.genreIds] };
  if (NOVEL_STATUSES.includes(values.status)) payload.status = values.status;
  return payload;
};

/**
 * The text fields of `POST /api/myworks` (multipart, with the cover file as CoverImageUrl): Title, Summary and
 * GenreIds[i], as the web has always sent them. isDraft is left out: a novel made on the web is public at once (#76).
 */
export const createFields = (values) => [
  ["Title", values.title.trim()],
  ["Summary", values.summary.trim()],
  ...values.genreIds.map((id, index) => [`GenreIds[${index}]`, String(id)]),
];

// The API's validation problem names fields as the command does (Title, Summary, GenreIds, CoverImageUrl, CoverUrl,
// Status, sometimes with a "$." or a different case); each maps to the form's field.
const SERVER_FIELDS = {
  title: "title",
  summary: "summary",
  genreids: "genres",
  coverimageurl: "cover",
  coverurl: "cover",
  status: "status",
};

/** The API's refusals by form field ({ title: "…" }), from a validation problem's `errors`; the first message each. */
export const serverFieldErrors = (validationErrors) => {
  const fields = {};
  if (!validationErrors || typeof validationErrors !== "object") return fields;
  for (const [key, messages] of Object.entries(validationErrors)) {
    const field = SERVER_FIELDS[key.replace(/^\$\./, "").replace(/\[\d+\]$/, "").toLowerCase()];
    const message = (Array.isArray(messages) ? messages : [messages]).find((item) => typeof item === "string");
    if (field && message && !fields[field]) fields[field] = message;
  }
  return fields;
};
