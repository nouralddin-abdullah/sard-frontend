// The part of the schema.org vocabulary the worker's JSON-LD uses, to check every block's shape (P3-12): each object
// has a schema.org @type, and each of its properties is one that schema.org defines for that type or a type it inherits
// from. Every entry below was checked on https://schema.org (the type's page lists its own properties and those it
// inherits). A property the worker starts using must be added here, which is the point: no invented fields.
// "query-input" is the potential-action annotation schema.org and Google document for SearchAction.

const PARENT = {
  Thing: null,
  CreativeWork: "Thing",
  Book: "CreativeWork",
  Chapter: "CreativeWork",
  Article: "CreativeWork",
  WebPage: "CreativeWork",
  CollectionPage: "WebPage",
  AboutPage: "WebPage",
  ProfilePage: "WebPage",
  WebSite: "CreativeWork",
  MediaObject: "CreativeWork",
  ImageObject: "MediaObject",
  Person: "Thing",
  Organization: "Thing",
  Intangible: "Thing",
  ItemList: "Intangible",
  BreadcrumbList: "ItemList",
  ListItem: "Intangible",
  Rating: "Intangible",
  AggregateRating: "Rating",
  StructuredValue: "Intangible",
  InteractionCounter: "StructuredValue",
  EntryPoint: "Intangible",
  Action: "Thing",
  SearchAction: "Action",
};

const OWN = {
  Thing: ["name", "alternateName", "description", "url", "image", "identifier", "sameAs", "potentialAction"],
  CreativeWork: [
    "about", "author", "publisher", "datePublished", "dateModified", "dateCreated", "inLanguage", "genre", "isPartOf",
    "isAccessibleForFree", "aggregateRating", "headline", "position", "mainEntity",
  ],
  Book: [],
  Chapter: [],
  Article: [],
  WebPage: [],
  CollectionPage: [],
  AboutPage: [],
  ProfilePage: [],
  WebSite: [],
  MediaObject: ["width", "height"],
  ImageObject: [],
  Person: ["interactionStatistic", "agentInteractionStatistic"],
  Organization: ["logo", "email", "interactionStatistic", "agentInteractionStatistic"],
  Intangible: [],
  ItemList: ["itemListElement", "numberOfItems"],
  BreadcrumbList: [],
  ListItem: ["item", "position"],
  Rating: ["ratingValue", "bestRating", "worstRating"],
  AggregateRating: ["ratingCount"],
  StructuredValue: [],
  InteractionCounter: ["interactionType", "userInteractionCount"],
  EntryPoint: ["urlTemplate"],
  Action: ["target"],
  SearchAction: ["query-input"],
};

const allowed = (type) => (type ? [...OWN[type], ...allowed(PARENT[type])] : []);

const ABSOLUTE = /^https:\/\/[^\s"<>]+$/;
const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/;
const URL_PROPERTIES = new Set(["url", "item", "@id"]);
const DATE_PROPERTIES = new Set(["datePublished", "dateModified", "dateCreated"]);
const COUNT_PROPERTIES = new Set(["numberOfItems", "ratingCount", "userInteractionCount", "width", "height"]);

/**
 * Problems with one JSON-LD block (a top-level object), as "path: what" strings; [] when it is valid. Checks the
 * @context, every nested object's @type and properties, and the values that have a fixed form (absolute https URLs,
 * ISO 8601 dates with a zone, counts, positions, ratings, booleans, the language).
 */
export function schemaProblems(block) {
  const problems = [];
  if (block["@context"] !== "https://schema.org") problems.push(`@context: ${block["@context"]}`);
  check(block, block["@type"] ?? "?", problems, true);
  return problems;
}

function check(node, path, problems, top = false) {
  if (Array.isArray(node)) {
    node.forEach((item, i) => check(item, `${path}[${i}]`, problems));
    return;
  }
  if (!node || typeof node !== "object") return;
  const type = node["@type"];
  if (!(type in PARENT)) {
    problems.push(`${path}: @type ${type} is not one of the checked schema.org types`);
    return;
  }
  const properties = new Set(allowed(type));
  for (const [key, value] of Object.entries(node)) {
    const at = `${path}.${key}`;
    if (key === "@type") continue;
    if (key === "@context") {
      if (!top) problems.push(`${at}: only the top object has a @context`);
      continue;
    }
    if (key !== "@id" && !properties.has(key)) {
      problems.push(`${at}: not a property of ${type}`);
      continue;
    }
    if (value === undefined || value === null || value === "") {
      problems.push(`${at}: empty`);
      continue;
    }
    if (URL_PROPERTIES.has(key) && !ABSOLUTE.test(value)) problems.push(`${at}: not an absolute https URL: ${value}`);
    if ((key === "image" || key === "logo") && typeof value === "string" && !ABSOLUTE.test(value)) problems.push(`${at}: ${value}`);
    if (key === "sameAs" && ![].concat(value).every((v) => ABSOLUTE.test(v))) problems.push(`${at}: ${value}`);
    if (DATE_PROPERTIES.has(key) && !DATE.test(value)) problems.push(`${at}: not an ISO 8601 date-time with a zone: ${value}`);
    if (COUNT_PROPERTIES.has(key) && !(Number.isInteger(value) && value >= 0)) problems.push(`${at}: not a count: ${value}`);
    if (key === "position" && !(Number.isInteger(value) && value >= 1)) problems.push(`${at}: not a position: ${value}`);
    if (["ratingValue", "bestRating", "worstRating"].includes(key) && typeof value !== "number") problems.push(`${at}: ${value}`);
    if (key === "isAccessibleForFree" && typeof value !== "boolean") problems.push(`${at}: not a boolean`);
    if (key === "inLanguage" && value !== "ar") problems.push(`${at}: ${value}`);
    if (key === "interactionType" && !/^https:\/\/schema\.org\/[A-Z][A-Za-z]+Action$/.test(value)) problems.push(`${at}: ${value}`);
    if (key === "headline" && String(value).length > 110) problems.push(`${at}: longer than 110 characters`);
    if (key === "genre" && ![].concat(value).every((g) => typeof g === "string" && g)) problems.push(`${at}: ${value}`);
    if (["name", "description", "headline"].includes(key) && typeof value !== "string") problems.push(`${at}: not text`);
    if (key === "author" && !(value["@type"] === "Person" && String(value.name || "").trim())) problems.push(`${at}: no named Person`);
    check(value, at, problems);
  }
  if (type === "BreadcrumbList" || type === "ItemList") {
    const list = node.itemListElement || [];
    list.forEach((item, i) => {
      if (item.position !== i + 1 && type === "BreadcrumbList") problems.push(`${path}.itemListElement[${i}]: position ${item.position}`);
      if (type === "BreadcrumbList" && i < list.length - 1 && !item.item) problems.push(`${path}.itemListElement[${i}]: no item`);
    });
  }
}
