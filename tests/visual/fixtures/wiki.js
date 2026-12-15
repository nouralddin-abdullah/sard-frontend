/* global Buffer */
import { readFileSync } from "node:fs";

// Phase 2B, the wiki pages (tests/visual/wiki.spec.js): a novel's wiki (GET /api/novels/{id}/entities/sections and
// /entities?section&pageNumber&pageSize) and its entries (GET /api/novels/{id}/entities/{entityId}), shaped as the
// backend's SectionsResponseDTO, PagedResult<EntityListDTO> and EntityDTO (Sareed-novels-backend, read-only:
// Controllers/EntityController.cs, Application/Entities). Both API shapes are served: with `novel: { id, slug, title }`
// on the sections and the entry (backend #98; null for a novel the reader may not see), and without it (today's API):
// state.novelField. GET /api/novel/by-id is deliberately not served (it counts a novel view; the pages must not call
// it): the harness's guard then fails the test. Every write the pages make (a section or an entry created, a section
// saved or deleted) is answered as the API does and recorded in state.writes; nothing reaches the real API. The data is real-shaped: Arabic names, a long article with the editor's
// own headings, lists and a quote, many attributes, a gallery with captions, relationships (one to an entry since
// deleted), a thin entry, an empty section, a section without its placeholder row, and a section of 56 entries.

export const API = "https://api-sareed.runasp.net";
const seoFixture = (name) => JSON.parse(readFileSync(new URL(`../../seo-meta/fixtures/${name}.json`, import.meta.url), "utf8"));

/** The novel of the wiki (the seo-meta fixture's: «ظل الأمير الأخير»). */
export const NOVEL = seoFixture("novel");
/** A published novel whose wiki is still empty. */
export const EMPTY_NOVEL = {
  ...NOVEL,
  id: "5c6d7e8f-0a1b-4c2d-8e3f-4a5b6c7d8e9f",
  slug: "5c6d7-مدن-الملح",
  title: "مدن الملح",
  reviewCount: 0,
  chapterCount: 1,
};
/** A novel id the API doesn't know (deleted, or never was): no sections, and `novel: null` with backend #98. */
export const MISSING_NOVEL_ID = "9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b";
/** Someone else's draft: its wiki has a section and an entry, but `novel` is null for anyone but its author. */
export const DRAFT_NOVEL_ID = "7d6c5b4a-3f2e-4d1c-8b0a-9f8e7d6c5b4a";

/** The `novel` the API sends with the wiki (backend #98's WikiNovelDTO). */
const wikiNovel = (novel) => ({ id: novel.id, slug: novel.slug, title: novel.title });

const R2 = "https://pub-2da766ccb48c485895ae36b58be35142.r2.dev/entity-gallery";
const id = (n) => `1e2f3a4b-5c6d-4e7f-8a9b-${String(n).padStart(12, "0")}`;
const sectionId = (n) => `6a7b8c9d-0e1f-4a2b-8c3d-${String(n).padStart(12, "0")}`;
const picture = (entry, n = 1) => `${R2}/${entry}/7a8b9c0d1e2f4a3b8c4d5e6f7a8b9c${String(n).padStart(2, "0")}`;

export const ENTRY_ID = id(1);
export const THIN_ID = id(2);
export const DELETED_ID = id(99);
/** An entry of another novel, asked for under this novel's address. */
export const FOREIGN_ID = id(77);
/** An entry the API fails to serve (503): the error state. */
export const FAILING_ID = id(503);
/** The draft novel's entry. */
export const DRAFT_ENTRY_ID = id(88);

const listItem = (entry) => ({
  id: entry.id,
  section: entry.section,
  icon: null,
  name: entry.name,
  shortDescription: entry.shortDescription,
  imageUrl: entry.imageUrl,
  createdAt: entry.createdAt,
  articlesCount: entry.articles?.length ?? 0,
  relationshipsCount: entry.relationships?.length ?? 0,
  isIndexable: entry.isIndexable ?? false,
});

const ARTICLE = `<h1>الختم الملكي</h1><p>ختمٌ على هيئة نسرٍ يحمل سيفين، لا يظهر إلا في حضرة الدم الملكي أو آثار القصر القديم. رآه سيف أول مرة <strong>ليلة احترق مخزن الحدّادين</strong>، حين أمسك المطرقة الساخنة بيده العارية ولم يحترق.</p><h2>ما يعرفه الناس</h2><p>يتناقل أهل القرية أن الختم <em>لعنة</em> لا نعمة، وأن من يحمله يجلب الحرّاس إلى بابه. ولهذا أخفاه سالم الحدّاد تحت ضمادة من الجلد عشرين عامًا.</p><ul><li>يتوهّج حين يقترب سيف من أحد أفراد العائلة المالكة.</li><li>يبرد حين يكذب عليه أحد.</li><li>لا يظهر في الماء ولا في المرآة.</li></ul><blockquote><p>«الختم لا يختار وارثه، بل يختار من يستحق الحِمل.» — العرّافة نوار</p></blockquote><h3>في الفصول</h3><p>يظهر الختم في <a href="https://www.sardnovels.com/novel/3f9a2-%D8%B8%D9%84">الفصل الأول</a> ثم يختفي حتى منتصف الرواية، حين يواجه سيف قائد الحرّاس عند بوابة المدينة البيضاء، فيتوهّج الختم توهّجًا يكشف أمره أمام الجميع. ومنذ تلك الليلة لا يعود سيف قادرًا على العودة إلى حياته القديمة في القرية، فيبدأ رحلته نحو العاصمة باحثًا عن أصله وعن الحقيقة التي أخفاها عنه من ربّاه.</p><p>ويقول بعض القرّاء إن الختم هو الشخصية الثانية في الرواية بعد سيف نفسه، فكل تحوّل في القصة يبدأ بتوهّجه أو بخفوته.</p>`;

const ARTICLE_TWO = `<p>نشأ سيف بين النار والحديد. تعلّم من سالم أن يطرق الحديد وهو أحمر، وأن ينتظر حين يبرد، وأن يعرف متى يكون الصبر قوة ومتى يكون خوفًا.</p><ol><li>السنة الأولى: نافخ الكير.</li><li>السنة الخامسة: صانع المسامير والحدوات.</li><li>السنة العاشرة: أول سيف صنعه بيده، وقد كسره في اليوم نفسه.</li></ol><p>وفي العشرين صار أمهر حدّادي القرية، لكنه لم يصنع سيفًا ثانيًا قط.</p>`;

/** The full entry: everything an entry can have. */
const FULL = {
  id: ENTRY_ID,
  novelId: NOVEL.id,
  section: "شخصيات",
  icon: null,
  name: "سيف بن الحدّاد",
  shortDescription: "وريث العرش المفقود، نشأ في قرية الحدّادين دون أن يعرف أصله.",
  description:
    "شابٌّ في العشرين، ربّاه الحدّاد سالم كابنه بعد أن وجده رضيعاً عند بوابة القرية ليلة سقوط القصر.\r\n\r\nيظهر على كفّه الأيمن ختم العائلة المالكة كلما اقترب من شيءٍ يخصّ ماضيه، ويطارده حرّاس الملك الجديد منذ الفصل الأول.\r\n\r\nهادئ الطبع، قليل الكلام، لكنه لا يتراجع عن وعدٍ قطعه، ولو كلّفه ذلك حياته.\nيقول عنه سالم: «فيه عناد الحديد».",
  role: "البطل",
  imageUrl: picture(id(1)),
  attributes: {
    العمر: "20",
    الموطن: "قرية الحدّادين",
    السلاح: "مطرقة أبيه",
    "لون العينين": "رماديّتان",
    الطول: 182,
    القوى: ["الختم الملكي", "مقاومة النار", "قراءة المعادن"],
    "نقاط الضعف": ["الثقة الزائدة بمن يحب", "الماء العميق"],
    "أول ظهور": "الفصل الأول: ليلة النار",
    الحالة: "حيّ",
    "اللقب في القرية": "ابن الحدّاد الذي لا تحرقه النار، كما يناديه الأطفال حين يمرّ بالسوق",
    "": "بلا اسم",
  },
  articles: [
    { id: "2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b61", title: "الختم", content: ARTICLE, orderIndex: 0 },
    { id: "2f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b62", title: "النشأة في القرية", content: ARTICLE_TWO, orderIndex: 1 },
  ],
  galleryImages: [
    { id: "g1", imageUrl: picture(id(1), 11), caption: "سيف في ورشة الحدّاد", orderIndex: 0 },
    { id: "g2", imageUrl: picture(id(1), 12), caption: "الختم على كفّه الأيمن ليلة النار", orderIndex: 1 },
    { id: "g3", imageUrl: picture(id(1), 13), caption: null, orderIndex: 2 },
    { id: "g4", imageUrl: picture(id(1), 14), caption: "عند بوابة المدينة البيضاء", orderIndex: 3 },
    { id: "g5", imageUrl: picture(id(1), 15), caption: null, orderIndex: 4 },
  ],
  relationships: [
    { id: "r1", targetEntityId: THIN_ID, targetEntityName: "الساحرة نوار", targetEntityImage: null, relationType: "custom", label: "تلميذ", reverseLabel: "تعرف سرّه" },
    { id: "r2", targetEntityId: id(3), targetEntityName: "سالم الحدّاد", targetEntityImage: picture(id(3)), relationType: "custom", label: "ابن", reverseLabel: "الأب الذي ربّاه" },
    { id: "r3", targetEntityId: id(4), targetEntityName: "قائد الحرّاس مراد بن عاصم الملقّب بالصقر الأسود", targetEntityImage: picture(id(4)), relationType: "custom", label: "مطارَد", reverseLabel: "عدوّه اللدود منذ الفصل الأول" },
    { id: "r4", targetEntityId: id(21), targetEntityName: "المدينة البيضاء", targetEntityImage: picture(id(21)), relationType: "custom", label: "", reverseLabel: null },
    // An entry since deleted: the API still sends the relationship, with no name.
    { id: "r5", targetEntityId: DELETED_ID, targetEntityName: "", targetEntityImage: null, relationType: "custom", label: "صديق", reverseLabel: "صديق" },
  ],
  createdAt: "2026-06-05T11:12:40.2201137",
  updatedAt: "2026-11-20T16:03:12.7710293",
  isOwner: false,
  isIndexable: true,
};

/** A thin entry: a name and a few words. */
const THIN = {
  id: THIN_ID,
  novelId: NOVEL.id,
  section: "شخصيات",
  icon: null,
  name: "الساحرة نوار",
  shortDescription: "عرّافة الصحراء",
  description: null,
  role: null,
  imageUrl: null,
  attributes: {},
  articles: [],
  galleryImages: [],
  relationships: [],
  createdAt: "2026-06-05T11:20:03.9917721",
  updatedAt: "2026-06-05T11:20:03.9917722",
  isOwner: false,
  isIndexable: false,
};

const brief = (n, section, name, shortDescription, extra = {}) => ({
  id: id(n),
  novelId: NOVEL.id,
  section,
  icon: null,
  name,
  shortDescription,
  description: null,
  role: null,
  imageUrl: n % 3 === 0 ? null : picture(id(n)),
  attributes: {},
  articles: [],
  galleryImages: [],
  relationships: [],
  createdAt: `2026-06-${String(5 + (n % 20)).padStart(2, "0")}T12:00:00.0000000`,
  updatedAt: "2026-06-30T12:00:00.0000000",
  isOwner: false,
  isIndexable: false,
  ...extra,
});

const CROWD = Array.from({ length: 56 }, (_, index) =>
  brief(200 + index, "سكان المدينة", `ساكن ${index + 1}`, index % 2 ? "بائع في سوق المدينة البيضاء" : null)
);

/** Every entry of the wiki, oldest first (the API's order), by section. */
export const ENTRIES = [
  FULL,
  THIN,
  brief(3, "شخصيات", "سالم الحدّاد", "الحدّاد الذي ربّى سيفًا وأخفى سرّه عشرين عامًا.", { imageUrl: picture(id(3)), role: "الأب" }),
  brief(4, "شخصيات", "قائد الحرّاس مراد بن عاصم الملقّب بالصقر الأسود", "يطارد سيفًا بأمر الملك الجديد، ولا يعرف أنه يطارد ابن الملك الذي أقسم على حمايته يومًا.", { imageUrl: picture(id(4)) }),
  brief(5, "شخصيات", "ليلى", null),
  brief(6, "شخصيات", "الملك الجديد", "اعتلى العرش ليلة سقوط القصر."),
  brief(7, "شخصيات", "Captain Rook", "بحّار أجنبي يتكلم العربية بلكنة ثقيلة."),
  brief(21, "أماكن", "المدينة البيضاء", "عاصمة المملكة، بُنيت من حجرٍ أبيض لا يتّسخ.", { imageUrl: picture(id(21)) }),
  brief(22, "أماكن", "قرية الحدّادين", "حيث نشأ سيف بين النار والحديد."),
  brief(23, "أماكن", "الصحراء الحمراء", null),
  // «فصيل الظل» came from an entry moved into it: it has no placeholder row, so its id is this entry's.
  brief(31, "فصيل الظل", "رسول الظل", "لا يعرف أحدٌ وجهه."),
  ...CROWD,
];

/** The sections as GET …/entities/sections lists them: id = the section's first row (its placeholder when it has one). */
export const SECTIONS = [
  { id: sectionId(1), name: "شخصيات", icon: "users" },
  { id: sectionId(2), name: "أماكن", icon: "map-pin" },
  { id: sectionId(3), name: "الأشياء", icon: "shield" },
  { id: id(31), name: "فصيل الظل", icon: null },
  { id: sectionId(5), name: "سكان المدينة", icon: "globe" },
];

/** An entry of another novel (the API finds it by its id alone). */
const FOREIGN = { ...THIN, id: FOREIGN_ID, novelId: EMPTY_NOVEL.id, name: "تاجر الملح" };
/** The draft novel's one entry. */
const DRAFT_ENTRY = { ...THIN, id: DRAFT_ENTRY_ID, novelId: DRAFT_NOVEL_ID, section: "مسودة", name: "شخصية من مسودة" };

/**
 * What a run serves and what it saw. author: the signed-in reader wrote the novel (isOwner). novelField: the answers
 * carry `novel` (backend #98), or not (the API before it).
 */
export const wikiState = (overrides = {}) => ({
  sections: SECTIONS.map((section) => ({ ...section })),
  entries: ENTRIES.map((entry) => structuredClone(entry)),
  author: false,
  novelField: true,
  // Names of endpoints answered 503: "sections", "entries", "entry", "novel".
  fail: new Set(),
  // Writes answered with the API's refusal: "createEntry", "createSection", "patch", "delete".
  refuse: new Set(),
  // Requests held until released: { sections: Promise } etc.
  hold: {},
  // Phase 5C (the entry editor): relationship rows as the API stores them ({ id, source, target, label, reverseLabel,
  // relationType, description }), from which each entry's view is made (GetBidirectionalRelationships); null serves
  // the entries' own `relationships` as they are (the 2B pages). `gate` holds every write back until released
  // (editorGate): the double presses. More refusals for the editor: "patchValidation", "patchServer", "article",
  // "articleOrder", "gallery", "galleryOrder", "caption", "relationship", "relationshipEdit", "relationshipDelete",
  // "articleDelete", "galleryDelete".
  relations: null,
  // The API after backend #98: each relationship says which entry it was made from (sourceEntityId), and two
  // relationships between the same entries no longer break an entry's save.
  sides: false,
  gate: null,
  writes: [],
  requests: [],
  ...overrides,
});

/** A gate for state.gate: writes wait at it until `release()`. */
export const editorGate = () => {
  let release;
  const promise = new Promise((resolve) => {
    release = resolve;
  });
  return { promise, release };
};

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** The text fields of a multipart body, as the sheets send them (a file field's bytes are skipped). */
export const formFields = (body) => {
  const fields = {};
  for (const part of String(body ?? "").split(/--+[-\w]+\r\n/)) {
    const match = part.match(/name="([^"]+)"(; filename="[^"]*")?\r\n(?:[^\r\n]*\r\n)*?\r\n([\s\S]*?)\r\n$/);
    if (match) fields[match[1]] = match[2] ? "(file)" : match[3];
  }
  return fields;
};

const SECTION_ROW = "_section_";

const byOrder = (a, b) => (Number(a.orderIndex) || 0) - (Number(b.orderIndex) || 0);
const nameOf = (state, id) => state.entries.find((item) => item.id === id)?.name ?? "";
const imageOf = (state, id) => state.entries.find((item) => item.id === id)?.imageUrl ?? null;

/** An entry as GET …/entities/{id} answers it: articles and pictures in order, relationships from its side. */
const served = (state, entry) => {
  const body = {
    ...entry,
    articles: [...(entry.articles ?? [])].sort(byOrder),
    galleryImages: [...(entry.galleryImages ?? [])].sort(byOrder),
  };
  if (!Array.isArray(state.relations)) return body;
  const view = (row, mine) => ({
    id: row.id,
    targetEntityId: mine ? row.target : row.source,
    targetEntityName: nameOf(state, mine ? row.target : row.source),
    targetEntityImage: imageOf(state, mine ? row.target : row.source),
    relationType: row.relationType,
    label: mine ? row.label : row.reverseLabel,
    reverseLabel: mine ? row.reverseLabel : row.label,
    description: row.description ?? "",
    ...(state.sides ? { sourceEntityId: row.source } : {}),
  });
  body.relationships = [
    ...state.relations.filter((row) => row.source === entry.id).map((row) => view(row, true)),
    ...state.relations.filter((row) => row.target === entry.id && row.reverseLabel).map((row) => view(row, false)),
  ];
  return body;
};

/** As the API: an entry with two relationships with one other entry (either way) can't be updated (a server error). */
const linkedTwice = (state, id) => {
  if (!Array.isArray(state.relations) || state.sides) return false;
  const others = state.relations
    .filter((row) => row.source === id || row.target === id)
    .map((row) => (row.source === id ? row.target : row.source));
  return new Set(others).size !== others.length;
};

const notOwner = (route) => json(route, { success: false, code: "NotOwner", message: "هذا الإجراء متاح لكاتب الرواية فقط" }, 400);
const serverError = (route) => json(route, { code: "ServerError", message: "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل." }, 500);
const newId = (state, prefix) => `${prefix}-${String(state.writes.length).padStart(4, "0")}-4000-8000-000000000000`;

/** The parts of a multipart body: text fields as text, a file as { file, type } (read from the raw bytes). */
const multipart = (request) => {
  const body = request.postDataBuffer()?.toString("latin1") ?? "";
  const parts = {};
  for (const match of body.matchAll(/name="([^"]+)"(?:; filename="([^"]*)")?\r\n((?:[^\r]*\r\n)*?)\r\n([^\r]*)/g)) {
    const type = /Content-Type: ([^\r]+)/i.exec(match[3])?.[1] ?? null;
    parts[match[1]] = match[2] !== undefined ? { file: match[2], type } : Buffer.from(match[4], "latin1").toString("utf8");
  }
  return parts;
};

/**
 * The entry editor's writes (Phase 5C), as the backend answers them (EntityController and its handlers, read and checked
 * against a local run): articles, the gallery and relationships. Each is recorded in state.writes, then waits at
 * state.gate when there is one. Returns true when it answered.
 */
const editorWrite = async (state, route, request, method, path, rest = "", owner) => {
  const write = (label) => state.writes.push(label);
  const hold = async () => {
    if (state.gate) await state.gate.promise;
  };
  const entryOf = (id) => state.entries.find((item) => item.id === id);
  let m;

  if (method === "POST" && (m = rest.match(/^([^/]+)\/articles$/))) {
    const body = request.postDataJSON();
    write(`POST ${path} ${JSON.stringify(body)}`);
    await hold();
    if (!owner) return notOwner(route), true;
    if (typeof body.title !== "string") {
      return json(route, { title: "البيانات المرسلة غير صالحة.", status: 400, errors: { Title: ["هذا الحقل مطلوب"] }, code: "ValidationFailed", message: "البيانات المرسلة غير صالحة." }, 400), true;
    }
    if (state.refuse.has("article")) return serverError(route), true;
    const entry = entryOf(m[1]);
    entry.articles = [...(entry.articles ?? []), { id: newId(state, "a0000000"), title: body.title, content: body.content, orderIndex: body.orderIndex }];
    return json(route, { success: true, message: "أُضيف المقال" }), true;
  }
  if (method === "PATCH" && (m = rest.match(/^([^/]+)\/articles\/reorder$/))) {
    const body = request.postDataJSON();
    write(`PATCH ${path} ${JSON.stringify(body.orderedArticleIds)}`);
    await hold();
    if (!owner) return notOwner(route), true;
    const entry = entryOf(m[1]);
    const ids = (entry.articles ?? []).map((article) => article.id);
    const same = ids.length === body.orderedArticleIds.length && ids.every((id) => body.orderedArticleIds.includes(id));
    if (!same || state.refuse.has("articleOrder")) {
      return json(route, { code: "OperationFailed", message: "تعذّر حفظ ترتيب المقالات. حاول مرة أخرى." }, 400), true;
    }
    entry.articles = entry.articles.map((article) => ({ ...article, orderIndex: body.orderedArticleIds.indexOf(article.id) }));
    return route.fulfill({ status: 200, body: "" }), true;
  }
  if ((m = rest.match(/^articles\/([^/]+)$/))) {
    const entry = state.entries.find((item) => (item.articles ?? []).some((article) => article.id === m[1]));
    if (method === "PATCH") {
      const body = request.postDataJSON();
      write(`PATCH ${path} ${JSON.stringify(body)}`);
      await hold();
      if (!owner) return notOwner(route), true;
      if (state.refuse.has("article")) return serverError(route), true;
      if (!entry) return json(route, { success: false, code: "ArticleNotFound", message: "المقال غير موجود" }, 400), true;
      entry.articles = entry.articles.map((article) =>
        article.id === m[1]
          ? {
              ...article,
              ...(body.title != null ? { title: body.title } : {}),
              ...(body.content != null ? { content: body.content } : {}),
              ...(body.orderIndex != null ? { orderIndex: body.orderIndex } : {}),
            }
          : article
      );
      return json(route, { success: true, message: "حُفظ المقال" }), true;
    }
    if (method === "DELETE") {
      write(`DELETE ${path}`);
      await hold();
      if (!owner) return notOwner(route), true;
      if (state.refuse.has("articleDelete")) return serverError(route), true;
      if (!entry) return json(route, { success: false, code: "ArticleNotFound", message: "المقال غير موجود" }, 400), true;
      entry.articles = entry.articles.filter((article) => article.id !== m[1]);
      return route.fulfill({ status: 204 }), true;
    }
  }
  if (method === "POST" && (m = rest.match(/^([^/]+)\/gallery$/))) {
    const parts = multipart(request);
    write(`POST ${path} ${JSON.stringify({ ...parts, ImageFile: parts.ImageFile ? `file:${parts.ImageFile.file}` : undefined })}`);
    await hold();
    if (!owner) return notOwner(route), true;
    const message = "الصورة يجب أن تكون بصيغة JPEG أو PNG أو WebP، وحجمها 5 ميغابايت أو أقل";
    if (!parts.ImageFile || !["image/jpeg", "image/png", "image/webp", "image/jpg"].includes(parts.ImageFile.type)) {
      return json(route, { title: "البيانات المرسلة غير صالحة.", status: 400, errors: { ImageFile: [message] }, code: "ValidationFailed", message }, 400), true;
    }
    if (state.refuse.has("gallery")) return serverError(route), true;
    const entry = entryOf(m[1]);
    const id = newId(state, "b0000000");
    entry.galleryImages = [
      ...(entry.galleryImages ?? []),
      { id, imageUrl: picture(entry.id, 50 + state.writes.length), caption: parts.Caption ?? null, orderIndex: Number(parts.OrderIndex) || 0 },
    ];
    return json(route, { success: true, message: "أُضيفت الصورة إلى معرض الصور" }), true;
  }
  if (method === "PATCH" && (m = rest.match(/^([^/]+)\/gallery\/reorder$/))) {
    const body = request.postDataJSON();
    write(`PATCH ${path} ${JSON.stringify(body.orderedImageIds)}`);
    await hold();
    if (!owner) return notOwner(route), true;
    const entry = entryOf(m[1]);
    const ids = (entry.galleryImages ?? []).map((image) => image.id);
    const same = ids.length === body.orderedImageIds.length && ids.every((id) => body.orderedImageIds.includes(id));
    if (!same || state.refuse.has("galleryOrder")) {
      return json(route, { code: "OperationFailed", message: "تعذّر حفظ ترتيب صور المعرض. حاول مرة أخرى." }, 400), true;
    }
    entry.galleryImages = entry.galleryImages.map((image) => ({ ...image, orderIndex: body.orderedImageIds.indexOf(image.id) }));
    return route.fulfill({ status: 200, body: "" }), true;
  }
  if ((m = rest.match(/^gallery\/([^/]+)$/))) {
    const entry = state.entries.find((item) => (item.galleryImages ?? []).some((image) => image.id === m[1]));
    if (method === "PATCH") {
      const body = request.postDataJSON();
      write(`PATCH ${path} ${JSON.stringify(body)}`);
      await hold();
      if (!owner) return notOwner(route), true;
      if (state.refuse.has("caption")) return serverError(route), true;
      if (!entry) return json(route, { success: false, code: "GalleryImageNotFound", message: "الصورة غير موجودة في معرض الصور" }, 400), true;
      if (body.caption != null) {
        entry.galleryImages = entry.galleryImages.map((image) => (image.id === m[1] ? { ...image, caption: body.caption } : image));
      }
      return json(route, { success: true, message: "حُفظت الصورة" }), true;
    }
    if (method === "DELETE") {
      write(`DELETE ${path}`);
      await hold();
      if (!owner) return notOwner(route), true;
      if (state.refuse.has("galleryDelete")) return serverError(route), true;
      if (!entry) return json(route, { success: false, code: "GalleryImageNotFound", message: "الصورة غير موجودة في معرض الصور" }, 400), true;
      entry.galleryImages = entry.galleryImages.filter((image) => image.id !== m[1]);
      return route.fulfill({ status: 204 }), true;
    }
  }
  if (rest === "relationships" && method === "POST") {
    const body = request.postDataJSON();
    write(`POST ${path} ${JSON.stringify(body)}`);
    await hold();
    if (!owner) return notOwner(route), true;
    if (!body.relationType) {
      return json(route, { title: "البيانات المرسلة غير صالحة.", status: 400, errors: { RelationType: ["هذا الحقل مطلوب"] }, code: "ValidationFailed", message: "البيانات المرسلة غير صالحة." }, 400), true;
    }
    if (state.refuse.has("relationship")) return serverError(route), true;
    state.relations = [
      ...(state.relations ?? []),
      { id: newId(state, "c0000000"), source: body.sourceEntityId, target: body.targetEntityId, relationType: body.relationType, label: body.label ?? null, reverseLabel: body.reverseLabel ?? null, description: body.description ?? null },
    ];
    return json(route, { success: true, message: "أُضيفت العلاقة" }), true;
  }
  if ((m = rest.match(/^relationships\/([^/]+)$/))) {
    const row = (state.relations ?? []).find((item) => item.id === m[1]);
    if (method === "PATCH") {
      const body = request.postDataJSON();
      write(`PATCH ${path} ${JSON.stringify(body)}`);
      await hold();
      if (!owner) return notOwner(route), true;
      if (state.refuse.has("relationshipEdit")) return serverError(route), true;
      if (!row) return json(route, { success: false, code: "RelationshipNotFound", message: "العلاقة غير موجودة" }, 400), true;
      // As UpdateRelationshipCommandHandler: the row's own Label and ReverseLabel, from its source's side.
      for (const key of ["relationType", "label", "reverseLabel", "description"]) if (body[key] != null) row[key] = body[key];
      return json(route, { success: true, message: "حُفظت العلاقة" }), true;
    }
    if (method === "DELETE") {
      write(`DELETE ${path}`);
      await hold();
      if (!owner) return notOwner(route), true;
      if (state.refuse.has("relationshipDelete")) return serverError(route), true;
      if (!row) return json(route, { success: false, code: "RelationshipNotFound", message: "العلاقة غير موجودة" }, 400), true;
      state.relations = state.relations.filter((item) => item !== row);
      return route.fulfill({ status: 204 }), true;
    }
  }
  return false;
};

/** Serves the wiki pages' API from `state` (page.route over the visual harness); returns the state. */
export const wikiApi = async (page, state = wikiState()) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    const signedIn = Boolean(request.headers().authorization);
    const owner = signedIn && state.author;
    if (method === "GET") state.requests.push(`${path}${url.search}`);

    const wiki = path.match(/^\/api\/novels\/([^/]+)\/entities(?:\/(.+))?$/);
    if (!wiki) return route.fallback();
    const [, novelId, rest] = wiki;
    const ours = novelId === NOVEL.id;
    // backend #98's `novel`: the novel when this reader may see it (a draft only for its author), else null.
    const novelFor = (id) => {
      const known = [NOVEL, EMPTY_NOVEL].find((item) => item.id === String(id).toLowerCase());
      return known ? wikiNovel(known) : null;
    };
    const withNovel = (body, id) => (state.novelField ? { ...body, novel: novelFor(id) } : body);

    if (method === "GET" && rest === "sections") {
      if (state.hold.sections) await state.hold.sections;
      if (state.fail.has("sections")) return json(route, { code: "ServerError", message: "تعذّر تحميل الموسوعة الآن." }, 503);
      // As GetSectionsQueryHandler: any novel id answers, an unknown one with no sections.
      if (novelId === DRAFT_NOVEL_ID) {
        return json(route, withNovel({ sections: [{ id: DRAFT_ENTRY_ID, name: "مسودة", icon: null }], isOwner: false }, novelId));
      }
      return json(route, withNovel({ sections: ours ? state.sections : [], isOwner: ours && owner }, novelId));
    }
    if (method === "GET" && rest === undefined) {
      if (state.hold.entries) await state.hold.entries;
      const section = url.searchParams.get("section");
      const number = Math.max(1, Number(url.searchParams.get("pageNumber")) || 1);
      const size = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 20));
      if (state.fail.has("entries") || (number > 1 && state.fail.has("nextPage"))) {
        return json(route, { code: "ServerError", message: "حدث خطأ في الخادم." }, 503);
      }
      const pool = ours ? state.entries : novelId === DRAFT_NOVEL_ID ? [DRAFT_ENTRY] : [];
      const all = pool.filter((entry) => !entry.name.startsWith(SECTION_ROW) && (!section || entry.section === section));
      const items = all.slice((number - 1) * size, number * size).map(listItem);
      return json(route, {
        items,
        totalPages: Math.ceil(all.length / size),
        totalItemsCount: all.length,
        itemsFrom: (number - 1) * size + 1,
        itemsTo: (number - 1) * size + items.length,
      });
    }
    if (method === "GET" && rest === "search") {
      const query = String(url.searchParams.get("query") ?? "").trim();
      const pool = ours ? state.entries : [];
      const items = pool.filter((entry) => !entry.name.startsWith(SECTION_ROW) && query && entry.name.includes(query)).map(listItem);
      return json(route, { items, totalPages: 1, totalItemsCount: items.length, itemsFrom: 1, itemsTo: items.length });
    }
    if (method === "GET" && rest) {
      if (state.hold.entry) await state.hold.entry;
      if (!/^[0-9a-f-]{36}$/i.test(rest)) {
        return json(route, { code: "ValidationFailed", message: "البيانات المرسلة غير صالحة.", errors: { entityId: ["القيمة المرسلة غير صالحة"] } }, 400);
      }
      if (state.fail.has("entry") || rest === FAILING_ID) return json(route, { code: "ServerError", message: "حدث خطأ في الخادم." }, 503);
      const entry = rest === FOREIGN_ID ? FOREIGN : rest === DRAFT_ENTRY_ID ? DRAFT_ENTRY : state.entries.find((item) => item.id === rest);
      if (!entry) return json(route, { code: "EntityNotFound", message: "هذا المدخل غير موجود" }, 404);
      return json(route, withNovel({ ...served(state, entry), isOwner: entry.novelId === NOVEL.id && owner }, entry.novelId));
    }

    // Writes: the author only, as the API.
    if (method !== "GET" && (await editorWrite(state, route, request, method, path, rest, owner))) return undefined;
    if (method === "POST" && rest === undefined) {
      const fields = formFields(request.postData());
      const kind = String(fields.Name ?? "").startsWith(SECTION_ROW) ? "createSection" : "createEntry";
      state.writes.push(`POST ${path} ${JSON.stringify(fields)}`);
      if (state.gate) await state.gate.promise;
      if (!owner) return json(route, { success: false, code: "NotOwner", message: "إضافة المداخل إلى الموسوعة متاحة لكاتب الرواية فقط" }, 400);
      if (state.refuse.has(kind)) return json(route, { success: false, code: "NotOwner", message: "إضافة المداخل إلى الموسوعة متاحة لكاتب الرواية فقط" }, 400);
      const created = brief(500 + state.writes.length, fields.Section, fields.Name, fields.ShortDescription ?? null, {
        role: fields.Role ?? null,
        icon: fields.Icon ?? null,
        imageUrl: fields.ImageFile ? picture(id(500 + state.writes.length)) : null,
        createdAt: new Date().toISOString().replace("Z", ""),
      });
      state.entries.push(created);
      if (!state.sections.some((section) => section.name === fields.Section)) {
        state.sections.push({ id: created.id, name: fields.Section, icon: fields.Icon ?? null });
      }
      return json(route, { success: true, message: "أُضيف المدخل إلى الموسوعة" });
    }
    if (method === "PATCH" && rest) {
      const fields = formFields(request.postData());
      state.writes.push(`PATCH ${path} ${JSON.stringify(fields)}`);
      if (state.gate) await state.gate.promise;
      if (state.refuse.has("patch")) return json(route, { success: false, code: "NotOwner", message: "هذا الإجراء متاح لكاتب الرواية فقط" }, 400);
      const entry = state.entries.find((item) => item.id === rest);
      if (entry) {
        if (!owner) return json(route, { success: false, code: "NotOwner", message: "هذا الإجراء متاح لكاتب الرواية فقط" }, 400);
        if (state.refuse.has("patchValidation")) {
          return json(
            route,
            { title: "البيانات المرسلة غير صالحة.", status: 400, errors: { Name: ["يجب ألا يتجاوز اسم المدخل 200 حرف"] }, code: "ValidationFailed", message: "يجب ألا يتجاوز اسم المدخل 200 حرف" },
            400
          );
        }
        if (state.refuse.has("patchServer") || linkedTwice(state, entry.id)) {
          return json(route, { code: "ServerError", message: "حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل." }, 500);
        }
        // As UpdateEntityCommandHandler: a field sent empty arrives as null and is left as it is.
        const text = (name) => (typeof fields[name] === "string" && fields[name].trim() !== "" ? fields[name] : null);
        for (const [name, key] of [["Name", "name"], ["Section", "section"], ["Role", "role"], ["ShortDescription", "shortDescription"], ["Description", "description"]]) {
          if (text(name) !== null) entry[key] = text(name);
        }
        if (text("AttributesJson") !== null) entry.attributes = JSON.parse(fields.AttributesJson);
        if (fields.ImageFile) entry.imageUrl = picture(entry.id, 90 + state.writes.length);
        entry.updatedAt = new Date().toISOString().replace("Z", "");
      }
      const section = state.sections.find((item) => item.id === rest);
      if (section) {
        state.sections = state.sections.map((item) =>
          item.id === rest ? { ...item, name: fields.Section ?? item.name, icon: fields.Icon ?? item.icon } : item
        );
      }
      return json(route, { success: true, message: "حُفظ المدخل" });
    }
    if (method === "DELETE" && rest) {
      state.writes.push(`DELETE ${path}`);
      if (state.gate) await state.gate.promise;
      if (state.refuse.has("delete")) return json(route, { success: false, code: "NotOwner", message: "حذف المدخل متاح لكاتب الرواية فقط" }, 400);
      state.sections = state.sections.filter((item) => item.id !== rest);
      state.entries = state.entries.filter((item) => item.id !== rest);
      return route.fulfill({ status: 204 });
    }
    return route.fallback();
  });
  return state;
};
