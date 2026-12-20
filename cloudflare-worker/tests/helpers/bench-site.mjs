// A synthetic site for timing warm page renders (cpu-budget.mjs): n public novels with chapters, covers and summaries,
// an API whose answers are made once and then served as stored text (so the timing is the worker's work: reading the
// JSON, rendering, not the fake), and an edge cache that keeps the worker's own lists (the catalog, the covers) but
// never a page, so every timed request renders its page as on a warm isolate whose catalog is already cached.
import worker from "../../seo-worker.js";

export const SITE = "https://www.sardnovels.com";
const API = "https://api.bench";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const GENRES = ["romance", "fantasy", "drama", "horror", "mystery", "action", "comedy", "science-fiction", "adventure", "thriller"];

const SENTENCE = "كان المطر يهطل على المدينة القديمة حين فتح سالم الباب للمرة الأخيرة، ولم يكن يعرف أن الرسالة التي في جيبه ستغير كل شيء. ";
const id = (i, kind = 0) =>
  `${(Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, "0")}-000${kind}-4000-8000-${String(i).padStart(12, "0")}`;

/**
 * n novels over about n/2 accounts (one with many novels), 10 genres, 20 published chapters each (the first novel has
 * 150), a third of them complete; a chapter has 60 paragraphs of about 250 letters (a long web-novel chapter).
 */
export function benchSite(n = 260) {
  let seed = 11;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const novels = Array.from({ length: n }, (_, i) => {
    const genres = [...new Set([GENRES[i % 10], GENRES[Math.floor(random() * 10)]])];
    const author = i < Math.min(40, n / 6) ? "uploader" : `writer_${Math.floor(random() * (n / 2))}`;
    const created = new Date(Date.UTC(2026, 0, 1) + i * 3600_000 * 20).toISOString();
    return {
      id: id(i),
      slug: `${id(i).slice(0, 5)}-رواية-رقم-${i}`,
      title: `رواية رقم ${i}`,
      status: i % 3 === 0 ? "Completed" : "Ongoing",
      summary: SENTENCE.repeat(3),
      coverImageUrl: `https://pub-2da766ccb48c485895ae36b58be35142.r2.dev/novel-covers/${id(i)}/${"a".repeat(32)}/600.webp`,
      totalViews: Math.floor(random() * 5000),
      totalAverageScore: 4.2,
      reviewCount: 3,
      createdAt: created,
      author: { id: `user-${author}`, userName: author, displayName: `كاتب ${author}` },
      genresList: genres.map((slug) => ({ slug, name: slug })),
      chapters: Array.from({ length: i === 0 ? 150 : 20 }, (_, c) => ({
        id: id(i * 1000 + c, 1),
        title: `الفصل ${c + 1}`,
        status: "Published",
        isLocked: false,
        paragraphsCount: 60,
        publishedAt: new Date(Date.parse(created) + c * 86400_000).toISOString(),
      })),
    };
  });
  const byId = new Map(novels.map((novel) => [novel.id, novel]));
  const bySlug = new Map(novels.map((novel) => [novel.slug, novel]));
  const dto = ({ chapters, ...novel }) => ({ ...novel, chapterCount: chapters.length });
  const popular = (list) => list.slice().sort((a, b) => b.totalViews - a.totalViews);

  const answer = (path, query) => {
    let m;
    if (path === "/api/novel") {
      return { totalPages: 1, items: novels.map((v) => ({ id: v.id, slug: v.slug, title: v.title, createdAt: v.createdAt })) };
    }
    if (path === "/api/seo/sitemap") {
      return novels.map((v) => ({
        id: v.id, slug: v.slug, lastModified: v.createdAt, authorUserName: v.author.userName,
        genres: v.genresList.map((g) => g.slug), chapters: v.chapters.map((c) => ({ id: c.id, lastModified: c.publishedAt })), wiki: [],
      }));
    }
    if (path === "/api/genre") return GENRES.map((slug) => ({ id: slug, name: slug, slug, description: "" }));
    if ((m = path.match(/^\/api\/genre\/([^/]+)\/novels$/))) {
      let list = novels.filter((v) => v.genresList.some((g) => g.slug === m[1]));
      if (query.get("IsCompleted") === "true") list = list.filter((v) => v.status === "Completed");
      list = query.get("Sorting") === "newest" ? list.slice().reverse() : popular(list);
      const size = Number(query.get("PageSize") || 10);
      const page = Number(query.get("PageNumber") || 1);
      return { items: list.slice((page - 1) * size, page * size).map(dto), totalItemsCount: list.length, totalPages: Math.ceil(list.length / size) };
    }
    if (path.startsWith("/api/rankings/")) return { items: popular(novels).slice(0, 12).map(dto) };
    if ((m = path.match(/^\/api\/novel\/([^/]+)\/chapter\/([^/]+)$/))) {
      const chapter = byId.get(m[1])?.chapters.find((c) => c.id === m[2]);
      return chapter && {
        id: chapter.id, title: chapter.title, isLocked: false, publishedAt: chapter.publishedAt,
        paragraphs: Array.from({ length: 60 }, (_, p) => ({ orderIndex: p, contentType: "text", content: `<p>${SENTENCE.repeat(2)}</p>` })),
      };
    }
    if ((m = path.match(/^\/api\/novel\/([^/]+)\/chapter$/))) return byId.get(m[1])?.chapters ?? [];
    if ((m = path.match(/^\/api\/novels\/([^/]+)\/entities$/))) return { items: [] };
    if ((m = path.match(/^\/api\/novel\/([^/]+)$/))) {
      const novel = bySlug.get(m[1]);
      return novel && dto(novel);
    }
    throw new Error(`Unexpected request: ${path}`);
  };

  const answers = new Map();
  const store = new Map();
  Object.defineProperty(globalThis, "caches", {
    configurable: true,
    value: {
      default: {
        match: async (key) => store.get(key.url)?.clone(),
        put: async (key, response) => {
          if (key.url.includes("/__seo-worker/")) store.set(key.url, response.clone());
        },
      },
    },
  });
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin !== API) return new Response("React app");
    if (!answers.has(url.href)) {
      const data = answer(decodeURIComponent(url.pathname), url.searchParams);
      answers.set(url.href, data === undefined ? null : JSON.stringify(data));
    }
    const body = answers.get(url.href);
    return body === null ? new Response("Not found", { status: 404 }) : new Response(body, { headers: { "Content-Type": "application/json" } });
  };

  const call = async (path) => {
    const waits = [];
    const response = await worker.fetch(
      new Request(`${SITE}${path}`, { headers: { "User-Agent": GOOGLEBOT } }),
      { API_URL: API },
      { waitUntil(promise) { waits.push(promise); } },
    );
    await Promise.all(waits);
    return response;
  };

  /** The median time of a warm render of path, in milliseconds (after a few untimed renders), and the page. */
  const time = async (path, runs = 15) => {
    let page = "";
    for (let i = 0; i < 3; i += 1) page = await (await call(path)).text();
    const times = [];
    for (let i = 0; i < runs; i += 1) {
      const start = process.hrtime.bigint();
      const response = await call(path);
      await response.text();
      times.push(Number(process.hrtime.bigint() - start) / 1e6);
    }
    return { ms: times.sort((a, b) => a - b)[Math.floor(runs / 2)], page };
  };

  const first = novels[0];
  return {
    novels,
    time,
    paths: {
      genre: "/genre/romance",
      genrePage2: "/genre/romance?page=2",
      novel: `/novel/${encodeURIComponent(first.slug)}`,
      chapter: `/novel/${encodeURIComponent(first.slug)}/chapter/${first.chapters[75].id}`,
      about: "/about",
      home: "/",
    },
    restore: () => {
      globalThis.fetch = original;
    },
  };
}
