import { normalizeArabic } from "../../../utils/arabic-text.js";
import { hasRealWikiName, wikiHtmlToText } from "../../../utils/wiki-pages.js";
import { sameId, sameSectionName } from "../wiki/wiki.js";

// The wiki entry editor's decisions that don't need React (docs/design/page-inventory.md Phase 5C), unit-tested in
// entry-edit.test.js. What the API does with what is sent (Sareed-novels-backend, read and checked against a local run):
//
// - PATCH /api/novels/{novelId}/entities/{entityId} (multipart) applies only the fields sent (UpdateEntityCommandHandler
//   :90-94), so a save sends what changed and nothing else. A field sent empty (or only spaces) arrives as null and is
//   ignored (ASP.NET's form binding turns "" into null): a role, short description or description can't be emptied.
//   Backend #98 lets them be emptied; the editor can't tell which API it talks to, so it keeps refusing an emptied
//   field, in words that stay true either way («غير متاح في المحرّر حاليًا»).
// - The entry's section is its own row's Section: sending one moves this entry alone, never the section's other entries.
//   A new section is created as the wiki page creates one (a "_section_{name}" placeholder row), then the entry moves.
// - Limits (UpdateEntityCommandValidator, the database): name 200, section 50, role 100, short description 500,
//   description 5000; an article's title 200 (more is a server error); a relationship's label 100 (the same). A form
//   post sends each line break as "\r\n", which the API counts as two characters (apiLength).
// - AttributesJson replaces the attributes whole: a save merges her changes into the attributes as the API has them now.

export const LIMITS = { name: 200, section: 50, role: 100, shortDescription: 500, description: 5000, articleTitle: 200, label: 100, caption: 500 };

/** The details form's fields and the API's names for them. */
export const DETAIL_FIELDS = [
  ["name", "Name"],
  ["section", "Section"],
  ["role", "Role"],
  ["shortDescription", "ShortDescription"],
  ["description", "Description"],
];

/** The fields the API ignores when sent empty: once written, they can be changed but not emptied. */
const CANNOT_EMPTY = ["role", "shortDescription", "description"];

/** A section's placeholder row's name prefix (Domain/Seo/WikiPages.cs SectionPlaceholderPrefix). */
export const SECTION_PLACEHOLDER = "_section_";

const text = (value) => (value == null ? "" : String(value));

/** The details form's values from the entry as the API sends it. */
export const detailsOf = (entity) => ({
  name: text(entity?.name),
  section: text(entity?.section),
  role: text(entity?.role),
  shortDescription: text(entity?.shortDescription),
  description: text(entity?.description),
});

/**
 * What a field's value is once saved: without the spaces at its ends, its line breaks as a text field gives them ("\n":
 * the API stores what the browser sends, "\r\n", and a field reads it back as "\n", which is no change).
 */
export const cleanValue = (value) => text(value).replace(/\r\n?/g, "\n").trim();

/** A field's length as the API counts it once a form posts it: each line break is "\r\n", two characters. */
export const apiLength = (value) => {
  const clean = cleanValue(value);
  return clean.length + (clean.match(/\n/g)?.length ?? 0);
};

/** The fields whose cleaned value differs from the saved one: { field: value }, the only ones a save sends. */
export const changedDetails = (values, baseline) => {
  const changes = {};
  for (const [field] of DETAIL_FIELDS) {
    if (cleanValue(values[field]) !== cleanValue(baseline[field])) changes[field] = cleanValue(values[field]);
  }
  return changes;
};

/** The multipart fields of a details save: [[apiName, value]], in the form's order. */
export const detailsFields = (changes) =>
  DETAIL_FIELDS.filter(([field]) => field in changes).map(([field, name]) => [name, changes[field]]);

/**
 * The form's values over a fresh copy of the entry: the fields she hasn't touched (as the baseline had them) take the
 * server's value, hers stay as she typed them.
 */
export const rebaseDetails = (values, baseline, server) => {
  const next = {};
  for (const [field] of DETAIL_FIELDS) next[field] = values[field] === baseline[field] ? server[field] : values[field];
  return next;
};

/** The section the entry would move to: an existing one (by its stored name) when the name is one, else a new one. */
export const resolveSection = (name, sectionNames) => {
  const wanted = cleanValue(name);
  const existing = (Array.isArray(sectionNames) ? sectionNames : []).find((other) => sameSectionName(other, wanted));
  return existing ? { name: existing, existing: true } : { name: wanted, existing: false };
};

/**
 * What is wrong with the details before a save, as { field: problem }: a changed name ("required", "invalid": no letter
 * or digit, or the section-row prefix; "tooLong"), a field emptied that the editor doesn't empty ("cannotEmpty"), a value
 * over the limit as the API counts it ("tooLong", apiLength), and a new section ("required", "invalid", "tooLong", "exists": the wiki has it, so it is chosen
 * from the list instead). `newSection` is the typed name when she is moving the entry to a new section, else null.
 */
export const detailsProblems = (values, baseline, { newSection = null, sectionNames = [] } = {}) => {
  const problems = {};
  const name = cleanValue(values.name);
  // Checked once changed: an entry saved with a placeholder name («.», as some are) keeps it while other fields change.
  if (name !== cleanValue(baseline.name)) {
    if (!name) problems.name = "required";
    else if (!hasRealWikiName(name)) problems.name = "invalid";
    else if (apiLength(name) > LIMITS.name) problems.name = "tooLong";
  }
  for (const field of CANNOT_EMPTY) {
    const value = cleanValue(values[field]);
    if (!value && cleanValue(baseline[field])) problems[field] = "cannotEmpty";
    else if (apiLength(value) > LIMITS[field]) problems[field] = "tooLong";
  }
  if (newSection !== null) {
    const section = cleanValue(newSection);
    if (!section) problems.section = "required";
    else if (section.startsWith(SECTION_PLACEHOLDER) || !hasRealWikiName(section)) problems.section = "invalid";
    else if (apiLength(section) > LIMITS.section) problems.section = "tooLong";
    else if (resolveSection(section, sectionNames).existing) problems.section = "exists";
  }
  return problems;
};

const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
const PICTURE_MAX_BYTES = 5 * 1024 * 1024;

/** The types the file pickers offer (the API checks the declared type: JPEG, PNG or WebP). */
export const PICTURE_ACCEPT = "image/jpeg,image/png,image/webp";

/** Why a picked picture can't be sent (ImageValidationUtils: JPEG, PNG or WebP, 5 MB at most), or null. */
export const pictureProblem = (file) => {
  if (!file) return null;
  if (!PICTURE_TYPES.includes(file.type)) return "type";
  if (file.size > PICTURE_MAX_BYTES) return "size";
  return null;
};

// ---------------------------------------------------------------------------------------------------------------------
// Attributes: the API stores one JSON object (name -> a string, a number, or a list of strings). Each row keeps the
// value it came with, so a row she hasn't touched is sent back exactly as it was (a number stays a number).

const BULLET = /^[*\-•·]\s*/;

/** A list attribute's items from its text: a line each, bullets and blank lines dropped. */
export const listItems = (value) =>
  text(value)
    .split(/\r?\n/)
    .map((line) => line.trim().replace(BULLET, "").trim())
    .filter(Boolean);

const isPlain = (value) => value === null || ["string", "number", "boolean"].includes(typeof value);

const flatText = (value) => {
  if (Array.isArray(value)) return value.map(flatText).filter(Boolean).join("، ");
  if (value && typeof value === "object") return Object.values(value).map(flatText).filter(Boolean).join("، ");
  return value == null ? "" : String(value);
};

/**
 * The attributes as editable rows: { id, key (the name as stored; null for a new row), name, kind, text, original,
 * originalText }. kind: "text" (a string or a number), "list" (a list of strings or numbers, a line each) or "other"
 * (anything else the API holds, shown as it is and kept unchanged).
 */
export const attributeRowsOf = (attributes) =>
  Object.entries(attributes && typeof attributes === "object" && !Array.isArray(attributes) ? attributes : {}).map(
    ([key, value], index) => {
      const kind = Array.isArray(value) ? (value.every(isPlain) ? "list" : "other") : isPlain(value) ? "text" : "other";
      const shown = kind === "list" ? value.filter((item) => item !== null && item !== "").map(String).join("\n") : flatText(value);
      return { id: `attr-${index}-${key}`, key, name: key, kind, text: shown, original: value, originalText: shown };
    }
  );

/** A new row from the add sheet. */
export const newAttributeRow = ({ name, kind, text: value }, id) => ({
  id,
  key: null,
  name: cleanValue(name),
  kind,
  text: kind === "list" ? listItems(value).join("\n") : text(value),
  original: undefined,
  originalText: null,
});

/** Whether a row differs from what the API has: a new row, or one whose text she changed. */
export const attributeChanged = (row) => row.key === null || row.text !== row.originalText;

/** The value a row saves as: untouched, exactly as it came; otherwise its text (trimmed) or its list's items. */
export const attributeValue = (row) => {
  if (!attributeChanged(row) || row.kind === "other") return row.original;
  return row.kind === "list" ? listItems(row.text) : cleanValue(row.text);
};

/** Whether the attributes have unsaved changes. */
export const attributesDirty = (rows, removedKeys) => removedKeys.length > 0 || rows.some(attributeChanged);

/**
 * What a save sends: the attributes as the API has them now (`fresh`), with her changes on top: the rows she removed
 * taken out, the ones she changed set, the new ones added at the end. Attributes changed elsewhere that she didn't
 * touch stay as they are now.
 */
export const mergeAttributes = (fresh, rows, removedKeys) => {
  const result = { ...(fresh && typeof fresh === "object" && !Array.isArray(fresh) ? fresh : {}) };
  for (const key of removedKeys) delete result[key];
  for (const row of rows) {
    if (!attributeChanged(row)) continue;
    result[row.key ?? row.name] = attributeValue(row);
  }
  return result;
};

const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Her rows over a fresh copy of the attributes, as { rows, removedKeys }: a row she changed or added stays as she has
 * it, one she removed stays removed, the others follow the server (new ones from elsewhere appear, deleted ones go). A
 * change the server now has (her save, read back) is hers no more: the row follows the server, and a removal the
 * server has made is forgotten.
 */
export const rebaseAttributes = (rows, removedKeys, server) => {
  const fresh = server && typeof server === "object" && !Array.isArray(server) ? server : {};
  const has = (key) => Object.prototype.hasOwnProperty.call(fresh, key);
  // A new row's attribute is the server's once the server has one by that name (her save landed, and she typed more
  // while it was on its way): it carries on as a change of that attribute, never as a second one by the same name.
  const keyOf = (row) => row.key ?? (has(row.name) && !removedKeys.includes(row.name) ? row.name : null);
  const mine = rows.filter(
    (row) => attributeChanged(row) && !(has(row.key ?? row.name) && sameValue(attributeValue(row), fresh[row.key ?? row.name]))
  );
  const byKey = new Map(mine.filter((row) => keyOf(row) !== null).map((row) => [keyOf(row), row]));
  const removed = removedKeys.filter(has);
  const next = attributeRowsOf(fresh)
    .filter((row) => !removed.includes(row.key))
    .map((row) => {
      const hers = byKey.get(row.key);
      if (!hers) return row;
      return hers.key === null ? { ...hers, key: row.key, original: row.original, originalText: row.originalText } : hers;
    });
  const kept = new Set(next.map((row) => row.key));
  // Changed rows whose attribute went meanwhile stay, as new ones; new rows the server doesn't have yet stay at the end.
  const pending = mine
    .filter((row) => keyOf(row) === null || !kept.has(keyOf(row)))
    .map((row) => (row.key === null ? row : { ...row, key: null, originalText: null }));
  return { rows: [...next, ...pending], removedKeys: removed };
};

/**
 * What is wrong with the rows before a save, as { rowId: problem }, for the rows she changed or added: "nameRequired",
 * "nameTaken" (another attribute has that name, Arabic forms aside), "valueRequired" (an empty value or list).
 */
export const attributeProblems = (rows) => {
  const problems = {};
  rows.forEach((row) => {
    if (!attributeChanged(row)) return;
    const name = cleanValue(row.name);
    if (row.key === null) {
      if (!name) problems[row.id] = "nameRequired";
      else if (rows.some((other) => other !== row && normalizeArabic(other.name) === normalizeArabic(name))) {
        problems[row.id] = "nameTaken";
      }
    }
    if (problems[row.id]) return;
    if (row.kind === "list" ? listItems(row.text).length === 0 : !cleanValue(row.text)) problems[row.id] = "valueRequired";
  });
  return problems;
};

/** Whether a name is taken by one of the rows (for the add sheet). */
export const attributeNameTaken = (rows, name) =>
  rows.some((row) => normalizeArabic(row.name) === normalizeArabic(name) && cleanValue(name) !== "");

// ---------------------------------------------------------------------------------------------------------------------
// Articles and the gallery: their order, a new one's index, what the article editor can't keep.

/** The order index after the highest one (indices can have gaps after deletions). */
export const nextOrderIndex = (items) =>
  (Array.isArray(items) ? items : []).reduce((top, item) => Math.max(top, Number(item?.orderIndex) || 0), -1) + 1;

/** An article's opening words for its row in the list. */
export const articleExcerpt = (html, max = 160) => {
  const words = wikiHtmlToText(html).replace(/\s+/g, " ").trim();
  return words.length > max ? `${words.slice(0, max).trimEnd()}…` : words;
};

/** Whether an article's HTML has any text (the editor's empty document is "<p></p>"). */
export const hasArticleText = (html) => wikiHtmlToText(html).trim() !== "";

// What the article editor (Tiptap's StarterKit) has no place for: saving an article through it drops these.
const DROPPED_TAGS = ["img", "table", "iframe", "video", "audio", "picture", "svg", "math", "object", "embed"];

/** The kinds of content in an article's stored HTML that the editor would drop, in order of appearance. */
export const droppedArticleParts = (html) => {
  const found = [];
  for (const match of text(html).matchAll(/<\s*([a-z][a-z0-9]*)\b/gi)) {
    const tag = match[1].toLowerCase();
    if (DROPPED_TAGS.includes(tag) && !found.includes(tag)) found.push(tag);
  }
  return found;
};

/** What an article update sends: the title and the content only when they changed. */
export const articleChanges = ({ title, html }, { title: baseTitle, html: baseHtml }) => {
  const changes = {};
  if (cleanValue(title) !== cleanValue(baseTitle)) changes.title = cleanValue(title);
  if (html !== baseHtml) changes.content = html;
  return changes;
};

// ---------------------------------------------------------------------------------------------------------------------
// Relationships. The API sends each from this entry's side: `label` is what this entry is to the other one, and
// `reverseLabel` what the other one is to it, whichever entry the relationship was created from. A relationship row
// stores Label (what its source is) and ReverseLabel (what its target is), and PATCH writes those as sent, so an edit
// from the target's side must swap them. The API doesn't say which side this entry is on (EntityRelationshipDTO has no
// source); only a relationship without a label is surely this entry's own (the other side's view needs one).

/**
 * The relationships as rows: { id, otherId, otherName (null for an entry since deleted), otherImage, thisIs, otherIs,
 * relationType, side: "source" | "target" | "unknown" }.
 */
export const relationshipItems = (relationships, entityId) =>
  (Array.isArray(relationships) ? relationships : [])
    .filter((relation) => relation?.id && relation.targetEntityId)
    .map((relation) => {
      const label = text(relation.label).trim();
      let side = "unknown";
      if (relation.sourceEntityId) side = sameId(relation.sourceEntityId, entityId) ? "source" : "target";
      else if (!label) side = "source";
      return {
        id: relation.id,
        otherId: relation.targetEntityId,
        otherName: hasRealWikiName(relation.targetEntityName) ? relation.targetEntityName.trim() : null,
        otherImage: /^https?:\/\//i.test(text(relation.targetEntityImage).trim()) ? relation.targetEntityImage.trim() : null,
        thisIs: label,
        otherIs: text(relation.reverseLabel).trim(),
        relationType: relation.relationType || "custom",
        side,
      };
    });

/**
 * Whether the API says which entry each relationship was made from (`sourceEntityId`, backend #98): then an edit is
 * written once from the right side, and two relationships between the same entries no longer break a save. Before
 * it, the editor learns the side from a read-back and refuses a second link. Any of the given relationship lists
 * (this entry's, another's) tells.
 */
export const knowsSides = (...lists) =>
  lists.some((list) => (Array.isArray(list) ? list : []).some((relation) => Boolean(relation?.sourceEntityId)));

/** The PATCH body that makes the relationship read `next` from this entry's side, given which side it is on. */
export const relationshipPatch = (next, side) =>
  side === "target"
    ? { label: cleanValue(next.otherIs), reverseLabel: cleanValue(next.thisIs) }
    : { label: cleanValue(next.thisIs), reverseLabel: cleanValue(next.otherIs) };

/**
 * How a relationship reads after a save, compared with what she asked for: "ok", "swapped" (it was the other side's:
 * the labels landed the wrong way round and are sent again swapped), or "missing" (it's gone).
 */
export const relationshipOutcome = (items, id, next) => {
  const item = items.find((candidate) => sameId(candidate.id, id));
  if (!item) return "missing";
  const thisIs = cleanValue(next.thisIs);
  const otherIs = cleanValue(next.otherIs);
  if (item.thisIs === thisIs && item.otherIs === otherIs) return "ok";
  if (item.thisIs === otherIs && item.otherIs === thisIs) return "swapped";
  return "other";
};

/**
 * The other entries this entry has more than one relationship with: { otherId, otherName }. The API can't save the
 * details of an entry like that (or of the other one): its update fails with a server error until one of them goes.
 */
export const duplicateRelations = (items) => {
  const seen = new Map();
  const doubles = [];
  for (const item of items) {
    const key = String(item.otherId).toLowerCase();
    if (seen.has(key) && seen.get(key) === 1) doubles.push({ otherId: item.otherId, otherName: item.otherName });
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return doubles;
};

/** Whether a related entry's own relationships already link it with this one (either way). */
export const linkedWith = (otherEntity, entityId) =>
  (Array.isArray(otherEntity?.relationships) ? otherEntity.relationships : []).some((relation) =>
    sameId(relation?.targetEntityId, entityId)
  );

/** The entries a new relationship can point to: real names, not this entry, matching the search (Arabic forms aside). */
export const relationshipCandidates = (entries, { entityId, query = "" }) => {
  const term = normalizeArabic(query);
  return (Array.isArray(entries) ? entries : []).filter(
    (entry) =>
      entry?.id &&
      !sameId(entry.id, entityId) &&
      hasRealWikiName(entry.name) &&
      (!term || normalizeArabic(entry.name).includes(term))
  );
};
