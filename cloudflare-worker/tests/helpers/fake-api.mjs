// A fake Sard API, app and edge cache for the worker tests (no network). Answers like the real API: GET /api/novel
// (the public novel list), /api/seo/sitemap, /api/novel/{slug} (exact slug; 400 for a blank one), /api/novel/by-id/{id}
// (public novels only), the chapter list and chapters, a novel's recommendations, the wiki list and entries, genres and
// their novel lists (with covers), rankings, members (/api/User/{name}) and their novels (by the member's id, or the
// author id a novel carries). Every other request to the API fails the test; requests to the site itself get the app.
import worker from "../../seo-worker.js";
import { GENRES } from "../../../src/utils/genreSections.js";

export const SITE = "https://www.sardnovels.com";
export const API = "https://api.test";
export const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
export const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/**
 * novels: [{ id, slug, title, status, summary, author: { userName, displayName }, genresList: [{ slug, name }],
 * chapters: [{ id, title, paragraphs, isLocked?, publishedAt?, updatedAt? }], isDraft?, bySlug? (false: the API can't
 * find it by its slug), createdAt?, coverImageUrl?, wiki?: [entity] }].
 * fail(path, search): a status to answer instead (0: the request fails with no answer), or nothing to answer normally.
 * recommendations(novelId, count): GET /api/novel/{id}/recommendations's answer for a novel (by default the other
 * public novels with chapters, in the order given, as the API's items), cut to count (at most 20, as the API).
 * works(authorId): the items of GET /api/myworks/user/{authorId} in place of the account's public novels.
 * sitemapXml(path): the answer to GET /api/seo/sitemap.xml or /api/seo/sitemap-{n}.xml (path), or nothing for the API's
 * 404 from before the backend built the sitemap (the worker then builds it).
 * duplicates(): the answer to GET /api/seo/duplicates (the backend's near-duplicate decisions), or nothing for the API's
 * 404 from before it (the worker then decides them itself).
 */
export function fakeApi(novels, { fail = () => undefined, recommendations, works, sitemapXml, duplicates } = {}) {
  const requests = [];
  const store = new Map();
  const cache = {
    match: async (key) => store.get(key.url)?.clone(),
    put: async (key, response) => { store.set(key.url, response.clone()); },
  };
  Object.defineProperty(globalThis, "caches", { configurable: true, value: { default: cache } });

  const original = globalThis.fetch;
  const pub = novels.filter((n) => !n.isDraft);
  const dto = (n) => {
    const { chapters = [], bySlug: _bySlug, wiki: _wiki, ...rest } = n;
    return { chapterCount: chapters.length, ...rest };
  };
  const listItem = (c) => ({
    id: c.id, title: c.title, status: "Published", isLocked: Boolean(c.isLocked), paragraphsCount: (c.paragraphs || []).length,
    publishedAt: c.publishedAt ?? null,
  });
  const authors = new Map(novels.filter((n) => n.author?.userName).map((n) => [n.author.userName.toLowerCase(), n.author]));
  const userId = (userName) => `user-${userName.toLowerCase()}`;

  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    requests.push(decodeURIComponent(url.pathname) + url.search);
    if (url.origin !== API) return new Response("React app", { status: 200 });
    const path = decodeURIComponent(url.pathname);
    const failure = fail(path, url.search);
    if (failure === 0) throw new TypeError("fetch failed");
    if (failure) return new Response("Failure", { status: failure });
    let m;
    if (path === "/api/novel") {
      return Response.json({ totalPages: 1, items: pub.map((n) => ({ id: n.id, slug: n.slug, title: n.title, createdAt: n.createdAt ?? "2026-01-01T00:00:00" })) });
    }
    if (/^\/api\/seo\/sitemap(-[^/]*)?\.xml$/.test(path)) {
      return sitemapXml?.(path) ?? new Response("Not found", { status: 404 });
    }
    if (path === "/api/seo/duplicates") return duplicates?.() ?? new Response("Not found", { status: 404 });
    if (path === "/api/seo/sitemap") {
      return Response.json(pub.filter((n) => n.chapters?.length).map((n) => ({
        id: n.id,
        slug: n.slug,
        lastModified: "2026-12-01T00:00:00",
        authorUserName: n.author?.userName,
        genres: (n.genresList || []).map((g) => g.slug),
        // updatedAt only for a chapter edited after it came out, as the API sends it.
        chapters: n.chapters.map((c) => ({
          id: c.id, lastModified: c.publishedAt ?? "2026-12-01T00:00:00", ...(c.updatedAt ? { updatedAt: c.updatedAt } : {}),
        })),
        wiki: [],
      })));
    }
    if ((m = path.match(/^\/api\/novel\/by-id\/([^/]+)$/))) {
      const novel = pub.find((n) => n.id === m[1].toLowerCase());
      return novel ? Response.json(dto(novel)) : new Response("Not found", { status: 404 });
    }
    if ((m = path.match(/^\/api\/novel\/([^/]+)\/chapter$/))) {
      const novel = novels.find((n) => n.id === m[1].toLowerCase());
      return Response.json(novel ? novel.chapters.map(listItem) : []);
    }
    if ((m = path.match(/^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/))) {
      const novel = novels.find((n) => n.id === m[1].toLowerCase());
      const chapter = novel?.chapters.find((c) => c.id === m[2].toLowerCase());
      if (!chapter) return new Response("Not found", { status: 404 });
      return Response.json({
        id: chapter.id, title: chapter.title, isLocked: Boolean(chapter.isLocked), lockMessage: chapter.lockMessage ?? null,
        paragraphs: chapter.paragraphs || [], publishedAt: chapter.publishedAt ?? null,
        ...(chapter.updatedAt ? { updatedAt: chapter.updatedAt } : {}),
      });
    }
    if ((m = path.match(/^\/api\/novel\/([^/]*)$/))) {
      if (!m[1].trim()) return Response.json({ title: "البيانات المرسلة غير صالحة." }, { status: 400 });
      const novel = pub.find((n) => n.slug === m[1] && n.bySlug !== false);
      return novel ? Response.json(dto(novel)) : new Response("Not found", { status: 404 });
    }
    if ((m = path.match(/^\/api\/novels\/([^/]+)\/entities$/))) {
      return Response.json({ items: novels.find((n) => n.id === m[1].toLowerCase())?.wiki || [] });
    }
    if ((m = path.match(/^\/api\/novels\/([^/]+)\/entities\/([^/]+)$/))) {
      const entity = novels.flatMap((n) => n.wiki || []).find((e) => e.id === m[2].toLowerCase());
      return entity ? Response.json(entity) : new Response("Not found", { status: 404 });
    }
    if ((m = path.match(/^\/api\/User\/([^/]+)$/))) {
      const author = authors.get(m[1].toLowerCase());
      if (!author) return new Response("Not found", { status: 404 });
      return Response.json({ id: userId(author.userName), userName: author.userName, displayName: author.displayName, userBio: author.bio ?? "", createdAt: "2026-01-01T00:00:00", totalFollowers: 3 });
    }
    if ((m = path.match(/^\/api\/novel\/([^/]+)\/recommendations$/))) {
      const novel = pub.find((n) => n.id === m[1].toLowerCase());
      if (!novel) return new Response("Not found", { status: 404 });
      const count = Math.min(Number(new URLSearchParams(url.search).get("count") || 10), 20);
      const items = recommendations?.(novel.id, count) ??
        pub.filter((n) => n.id !== novel.id && n.chapters?.length).map((n, i) => ({
          id: n.id, title: n.title, slug: n.slug, coverImageUrl: n.coverImageUrl ?? null, summary: n.summary ?? "",
          status: n.status ?? "Ongoing", totalViews: n.totalViews ?? 0, chapterCount: n.chapters.length, similarityScore: 5 - i * 0.1,
        }));
      return Response.json(items.slice(0, count));
    }
    if ((m = path.match(/^\/api\/myworks\/user\/([^/]+)$/))) {
      const items = works?.(m[1]) ??
        pub.filter((n) => n.author && (n.author.id === m[1] || userId(n.author.userName) === m[1])).map(dto);
      return Response.json({ items, totalItemsCount: items.length, totalPages: 1 });
    }
    if (path === "/api/genre") return Response.json([]);
    if ((m = path.match(/^\/api\/genre\/([^/]+)\/novels$/))) {
      // In the order given ("popular"), or newest first by createdAt; IsCompleted=true keeps the novels whose status is
      // "Completed" (the API's filter); paged like the API.
      // The API's 404 for a genre it doesn't have.
      if (!GENRES.some((g) => g.slug === m[1])) return new Response("Not found", { status: 404 });
      const query = new URLSearchParams(url.search);
      const size = Number(query.get("PageSize") || 10);
      const page = Number(query.get("PageNumber") || 1);
      let all = pub.filter((n) => n.genresList?.some((g) => g.slug === m[1]));
      if (query.get("IsCompleted") === "true") all = all.filter((n) => n.status === "Completed");
      if (query.get("IsCompleted") === "false") all = all.filter((n) => n.status !== "Completed");
      if (query.get("Sorting") === "newest") all = all.slice().sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
      const items = all.slice((page - 1) * size, page * size).map(dto);
      return Response.json({ items, totalItemsCount: all.length, totalPages: Math.ceil(all.length / size) });
    }
    // The complete novels of /completed (status=Completed&withChapters=true), with the genres' names, as the search sends them.
    if (path === "/api/search/novels" && new URLSearchParams(url.search).get("status") === "Completed") {
      const items = pub.filter((n) => n.status === "Completed" && n.chapters?.length)
        .map((n) => ({ ...dto(n), genres: (n.genresList || []).map((g) => g.name) }));
      return Response.json({ items, totalItemsCount: items.length, totalPages: 1 });
    }
    // Every site-wide list: the public novels with chapters, as given.
    if (path.startsWith("/api/rankings/")) return Response.json({ items: pub.filter((n) => n.chapters?.length).map(dto) });
    throw new Error(`Unexpected request: ${url}`);
  };

  return {
    requests,
    apiRequests: () => requests.filter((r) => r.startsWith("/api/")),
    clear: () => { requests.length = 0; },
    restore: () => { globalThis.fetch = original; },
  };
}

/** The worker's answer to a request on the site (https, Googlebot unless said otherwise). */
export const call = (path, { userAgent = GOOGLEBOT, method = "GET" } = {}) => {
  const waits = [];
  const response = worker.fetch(
    new Request(`${SITE}${path}`, { method, headers: { "User-Agent": userAgent } }),
    { API_URL: API },
    { waitUntil(promise) { waits.push(promise); } }
  );
  return response.then(async (r) => { await Promise.all(waits); return r; });
};

/** The JSON-LD blocks of a page. */
export const jsonLd = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));

const unescape = (text) =>
  text?.replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export const meta = (html, name) => unescape(html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)">`))?.[1]);

export const title = (html) => unescape(html.match(/<title>(.*?)<\/title>/)?.[1]);

export const canonical = (html) => unescape(html.match(/<link rel="canonical" href="([^"]*)">/)?.[1]);

const text = (orderIndex, content, contentType = "text") => ({ orderIndex, content, contentType });

/** Novels for the tests: an author with two novels, similar ones, a novel without chapters, a prefix collision. */
export const NOVELS = {
  revolution: {
    id: "5a837e37-694b-4a99-bb94-332ca08973c8",
    slug: "5a837-ثورة-في-العالم-المظلم",
    title: "ثورة في العالم المظلم",
    status: "Ongoing",
    summary: "في عالم تحكمه الظلال، يبحث سالم عن أخيه المفقود بين ممالك متحاربة وسحر قديم لا يرحم.",
    author: { userName: "Writer_A", displayName: "أوريل" },
    genresList: [{ slug: "fantasy", name: "Fantasy" }, { slug: "mystery", name: "Mystery" }],
    chapters: [
      {
        id: "1a1a1a1a-0000-4000-8000-000000000001",
        title: "الفصل الأول",
        paragraphs: [
          text(0, "#ثورة_في_العالم_المظلم"),
          text(1, "الكاتبة : أوريل"),
          text(2, "لا تنسوا التصويت قبل القراءة ❤️"),
          text(3, "<p>كان المطر يهطل على المدينة القديمة حين فتح سالم الباب للمرة الأخيرة، ولم يكن يعرف أن الرسالة التي في جيبه ستغير كل شيء.</p>"),
          text(4, "<p>مشى في الأزقة المظلمة حتى وصل إلى بيت العرّافة.</p>"),
        ],
      },
      { id: "1a1a1a1a-0000-4000-8000-000000000002", title: ".", paragraphs: [text(0, "..")] },
      {
        id: "1a1a1a1a-0000-4000-8000-000000000003",
        title: "الجزء الثاني",
        paragraphs: [text(0, "<p>في صباح اليوم التالي استيقظت المدينة على خبر اختفاء الملك، وبدأ الجنود يفتشون البيوت واحداً بعد آخر.</p>", "center")],
      },
    ],
  },
  sameAuthor: {
    id: "b2222222-0000-4000-8000-000000000000",
    slug: "b2222-مدينة-الضباب-(مكتملة)",
    title: "مدينة الضباب (مكتملة)",
    status: "Completed",
    summary: "حكاية حب في مدينة لا ينقشع عنها الضباب.",
    author: { userName: "writer_a", displayName: "أوريل" },
    genresList: [{ slug: "romance", name: "Romance" }],
    chapters: [{ id: "2b2b2b2b-0000-4000-8000-000000000001", title: "البداية", paragraphs: [text(0, "نص طويل بما يكفي ليكون فصلاً حقيقياً من رواية مدينة الضباب، فيه أحداث وشخصيات.")] }],
  },
  fantasy: {
    id: "c3333333-0000-4000-8000-000000000000",
    slug: "c3333-ممالك-النار",
    title: "ممالك النار",
    status: "Ongoing",
    summary: "ممالك تحترق.",
    author: { userName: "writer_c", displayName: "كاتب ج" },
    genresList: [{ slug: "fantasy", name: "Fantasy" }],
    chapters: [{ id: "3c3c3c3c-0000-4000-8000-000000000001", title: "النار", paragraphs: [text(0, "نص")] }],
  },
  mystery: {
    id: "d4444444-0000-4000-8000-000000000000",
    slug: "d4444-لغز-البئر",
    title: "لغز البئر",
    status: "Ongoing",
    summary: "بئر وسر.",
    author: { userName: "writer_d", displayName: "كاتب د" },
    genresList: [{ slug: "mystery", name: "Mystery" }],
    chapters: [{ id: "4d4d4d4d-0000-4000-8000-000000000001", title: "البئر", paragraphs: [text(0, "نص")] }],
  },
  romance: {
    id: "e5555555-0000-4000-8000-000000000000",
    slug: "e5555-قلب-واحد",
    title: "قلب واحد",
    status: "Ongoing",
    summary: "حب.",
    author: { userName: "writer_e", displayName: "كاتب هـ" },
    genresList: [{ slug: "romance", name: "Romance" }],
    chapters: [{ id: "5e5e5e5e-0000-4000-8000-000000000001", title: "واحد", paragraphs: [text(0, "نص")] }],
  },
  empty: {
    id: "f6666666-0000-4000-8000-000000000000",
    slug: "f6666-بلا-فصول",
    title: "بلا فصول",
    status: "Ongoing",
    summary: "لم ينشر الكاتب فصولها بعد.",
    author: { userName: "writer_f", displayName: "كاتب و" },
    genresList: [{ slug: "fantasy", name: "Fantasy" }],
    chapters: [],
  },
  collisionOne: {
    id: "c1c1c000-0000-4000-8000-000000000000",
    slug: "c1c1c-الأولى",
    title: "الأولى",
    status: "Ongoing",
    author: { userName: "writer_g", displayName: "كاتب ز" },
    genresList: [],
    chapters: [{ id: "6f6f6f6f-0000-4000-8000-000000000001", title: "فصل", paragraphs: [text(0, "نص")] }],
  },
  collisionTwo: {
    id: "c1c1c111-0000-4000-8000-000000000000",
    slug: "c1c1c-الثانية",
    title: "الثانية",
    status: "Ongoing",
    author: { userName: "writer_g", displayName: "كاتب ز" },
    genresList: [],
    chapters: [{ id: "7f7f7f7f-0000-4000-8000-000000000001", title: "فصل", paragraphs: [text(0, "نص")] }],
  },
  draft: {
    id: "dddd0000-0000-4000-8000-000000000000",
    slug: "dddd0-مسودة",
    title: "مسودة",
    status: "Ongoing",
    isDraft: true,
    author: { userName: "writer_h", displayName: "كاتب ح" },
    genresList: [],
    chapters: [],
  },
  // The API can't find this one by its own slug (it happens with odd encodings): no 301 to the same address.
  unreachable: {
    id: "a0a0a000-0000-4000-8000-000000000000",
    slug: "a0a0a-حلقة",
    title: "حلقة",
    status: "Ongoing",
    bySlug: false,
    author: { userName: "writer_i", displayName: "كاتب ط" },
    genresList: [],
    chapters: [{ id: "8f8f8f8f-0000-4000-8000-000000000001", title: "فصل", paragraphs: [text(0, "نص")] }],
  },
};

/** The site path of a novel (or one of its chapters), encoded as the worker links it. */
export const novelUrl = (novel, chapterId) => `/novel/${encodeURIComponent(novel.slug)}${chapterId ? `/chapter/${chapterId}` : ""}`;
