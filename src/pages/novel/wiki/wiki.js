import { normalizeArabic } from "../../../utils/arabic-text.js";
import { hasRealWikiName } from "../../../utils/wiki-pages.js";
import { novelPath } from "../details/novel-page.js";

// The wiki pages' decisions that don't need React (docs/design/page-inventory.md Phase 2B), kept here so they are
// unit-tested (wiki.test.js): addresses, the breadcrumb trail, sections and what may be edited in one, and what an
// entry shows (its description's paragraphs, attributes, gallery, relationships, articles). The SEO worker
// (cloudflare-worker/seo-worker.js) renders the same pages for crawlers with the same filters.

/** The wiki of a novel (its id in lower case, as the API sends ids and the worker writes them). */
export const wikiPath = (novelId) => `/novel/${String(novelId ?? "").toLowerCase()}/wikipedia`;

/** One entry of the wiki. */
export const entryPath = (novelId, entityId) => `${wikiPath(novelId)}/${String(entityId ?? "").toLowerCase()}`;

/** The entry's editor (Phase 5C). */
export const entryEditPath = (novelId, entityId) => `${entryPath(novelId, entityId)}/edit`;

/** Ids from the API and from the address compare case-insensitively (GUIDs). */
export const sameId = (a, b) => a != null && b != null && String(a).toLowerCase() === String(b).toLowerCase();

const novelRef = (value) =>
  value && typeof value === "object" && value.id && typeof value.slug === "string" && value.slug && String(value.title ?? "").trim()
    ? { id: value.id, slug: value.slug, title: String(value.title).trim() }
    : null;

/**
 * The wiki's novel as the API's answer gives it (backend #98: `novel: { id, slug, title }` on GET …/entities/sections
 * and on GET …/entities/{entityId}; null when there is no such novel for this reader: none, deleted, or someone else's
 * draft). `present` tells an answer that says so (the field is there, maybe null) from an older API's (no field).
 */
export const responseNovel = (data) => {
  const present = Boolean(data) && typeof data === "object" && Object.prototype.hasOwnProperty.call(data, "novel");
  return { present, novel: present ? novelRef(data.novel) : null };
};

/**
 * A novel the app already holds, by its id, from the query cache's [key, data] pairs: the novel page's and the reader's
 * ["novel", slug] (the novel itself) and the public list ["novel-list", …] (its items). Never a request.
 */
export const cachedNovel = (entries, novelId) => {
  for (const [key, data] of Array.isArray(entries) ? entries : []) {
    const candidates = Array.isArray(data) ? (key?.[0] === "novel-list" ? data : []) : key?.length === 2 ? [data] : [];
    const found = candidates.find((item) => sameId(item?.id, novelId) && novelRef(item));
    if (found) return novelRef(found);
  }
  return null;
};

/** Whether two section names are the same to a reader: case, tashkeel, tatweel and alef/teh marbuta/yeh forms aside. */
export const sameSectionName = (a, b) => normalizeArabic(a) !== "" && normalizeArabic(a) === normalizeArabic(b);

/**
 * The trail above the h1, as the worker's BreadcrumbList: سرد › {novel} › موسوعة الرواية (› {entry}). The novel's item
 * needs the novel (title and slug); without it (the novel couldn't be loaded) the trail skips it. The wiki is a link
 * on an entry's page and the current page on the wiki's own.
 */
export const wikiBreadcrumbs = ({ novel, novelId, entry, home = "سرد", wiki = "موسوعة الرواية" }) => [
  { label: home, href: "/" },
  ...(novel?.slug && String(novel.title ?? "").trim() ? [{ label: novel.title.trim(), href: novelPath(novel.slug) }] : []),
  entry ? { label: wiki, href: wikiPath(novelId) } : { label: wiki },
  ...(entry ? [{ label: entry }] : []),
];

/** A section's name: the API sends { id, name, icon }; an older one sent the bare name. */
export const sectionName = (section) => (section && typeof section === "object" ? section.name : section) ?? null;

// Icons for sections from before icons were stored, by their usual names (the old page's mapping).
const LEGACY_SECTION_ICONS = {
  الشخصيات: "users",
  شخصيات: "users",
  characters: "users",
  الأماكن: "map-pin",
  أماكن: "map-pin",
  places: "map-pin",
  الأشياء: "shield",
  أشياء: "shield",
  items: "shield",
  الفصائل: "flag",
  فصائل: "flag",
  factions: "flag",
};

/** The id of a section's icon (src/constants/category-icons.js): its own, else one by its usual name, else null. */
export const sectionIconId = (section) => {
  if (section && typeof section === "object" && section.icon) return String(section.icon).toLowerCase();
  const name = String(sectionName(section) ?? "").trim();
  return LEGACY_SECTION_ICONS[name] ?? LEGACY_SECTION_ICONS[name.toLowerCase()] ?? null;
};

/** The names of the sections that have one, in the API's order, without repeats. */
export const sectionNames = (sections) => [
  ...new Set((Array.isArray(sections) ? sections : []).map(sectionName).filter((name) => typeof name === "string" && name)),
];

/** The section shown: the one she chose while it exists, else the first (as before the redesign), else none. */
export const shownSection = (names, chosen) => (names.includes(chosen) ? chosen : names[0] ?? null);

/**
 * What the author may change of a section here (the API keeps a section as a "_section_" placeholder row plus its
 * entries, each with its own Section field; PATCH and DELETE act on one row, the section's `id`, its oldest):
 *   - The icon, always: it is sent alone (PATCH applies only the fields sent), and a section's icon is its first row's.
 *   - The name and delete only with a placeholder (`placeholder`: the id is not one of its entries; without one the
 *     section came from an entry moved into it, and its id is that entry's) and while the section is empty (`empty`):
 *     renaming moves the placeholder alone and the entries would stay behind under the old name, and deleting a
 *     section with entries would only remove the placeholder.
 * entries: the section's first page of entries (oldest first; one is enough); total: how many it has. Unknown: null.
 */
export const sectionChanges = (section, entries, total) => {
  if (!section?.id || !Array.isArray(entries) || !Number.isFinite(total)) return null;
  const placeholder = !entries.some((entry) => sameId(entry?.id, section.id));
  const empty = total === 0;
  return { placeholder, empty, icon: true, rename: placeholder && empty, remove: placeholder && empty };
};

/** The description's paragraphs: split at blank lines (as the worker), trimmed, empty ones dropped. */
export const descriptionParagraphs = (text) =>
  String(text ?? "")
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const attributeValues = (value) => {
  if (Array.isArray(value)) return value.flatMap(attributeValues);
  if (value && typeof value === "object") return Object.values(value).flatMap(attributeValues);
  if (value == null || typeof value === "boolean") return [];
  const text = String(value).trim();
  return text ? [text] : [];
};

/**
 * The attributes as rows of a definition list: { label, values, list }. The API stores names with strings, numbers or
 * lists (the editor writes those), and objects are read as their values (as the worker's attributeText). Rows without
 * a name or a value are left out; a list keeps its items apart (`list`).
 */
export const attributeRows = (attributes) =>
  Object.entries(attributes && typeof attributes === "object" && !Array.isArray(attributes) ? attributes : {})
    .map(([key, value]) => ({ label: key.trim(), values: attributeValues(value), list: Array.isArray(value) }))
    .filter((row) => row.label && row.values.length > 0);

const webAddress = (value) => {
  const text = String(value ?? "").trim();
  return /^https?:\/\/[^\s"<>]+$/i.test(text) ? text : null;
};

/** The gallery's pictures with a web address, in the API's order: { id, src, caption }. */
export const galleryImages = (images) =>
  (Array.isArray(images) ? images : [])
    .map((image, index) => ({
      id: image?.id ?? `image-${index}`,
      src: webAddress(image?.imageUrl),
      caption: String(image?.caption ?? "").trim(),
    }))
    .filter((image) => image.src);

/**
 * The relationships as rows: the other entry (id, name, picture) and what that entry is to this one. The API sends each
 * from this entry's side: `label` is what this entry is («أب») and `reverseLabel` what the other one is («ابن»), as the
 * editor's two fields write them; the page has always shown `reverseLabel` under the other's name. Links to an entry
 * that no longer exists (no id, or no real name) are left out, as the worker does.
 */
export const relationshipRows = (relationships) =>
  (Array.isArray(relationships) ? relationships : [])
    .filter((relation) => relation?.targetEntityId && hasRealWikiName(relation.targetEntityName))
    .map((relation) => ({
      id: relation.id ?? relation.targetEntityId,
      entityId: relation.targetEntityId,
      name: relation.targetEntityName.trim(),
      image: webAddress(relation.targetEntityImage),
      label: String(relation.reverseLabel ?? "").trim(),
    }));

/** The articles that have a title or a text, in the author's order. */
export const entryArticles = (articles) =>
  (Array.isArray(articles) ? articles : [])
    .filter((article) => String(article?.title ?? "").trim() || String(article?.content ?? "").trim())
    .map((article, index) => ({ id: article.id ?? `article-${index}`, title: String(article.title ?? "").trim(), content: article.content ?? "" }));

/** The entry's name as its page shows it; a placeholder name (a lone ".") reads «مدخل بلا اسم» (the worker's words). */
export const entryName = (entity, untitled = "مدخل بلا اسم") =>
  hasRealWikiName(entity?.name) ? entity.name.trim() : untitled;
