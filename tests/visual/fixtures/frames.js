import { readFileSync } from "node:fs";

// The frames' API for tests (Sareed-novels-backend, README «Frames»: its answers are the shapes here), with made-up members:
// the switch in GET /api/app/config, the shop, buying and wearing, the admins' endpoints with the server's rules and words,
// and the pictures, from public/. A frame round pictures in the answers of the other fixtures: wearBadges(page, byName,
// "frame") (fixtures/badges.js).

const API = "https://api-sareed.runasp.net";
export const FILES = "https://www.sardnovels.com/app-files/frames/1/";
/** Where an uploaded picture is, as the server answers it. */
const UPLOADS = "https://files.sardnovels.com/frames/";

// The server's first twelve: [key, name, line, shelf, price].
const ROWS = [
  ["cat", "قطة المكتبة", "تخربش صورتك، ثم تختبئ كأن شيئًا لم يكن.", "ناعمة", 600],
  ["cloud", "الغيمة النعسانة", "تعطس وهي نائمة، فتتناثر أحلامها حول صورتك.", "ناعمة", 600],
  ["hearts", "القلب المشاغب", "يرسم على صورتك شاربًا، ويقسم أنه لم يفعل.", "ناعمة", 600],
  ["rose", "الورد والشوك", "تسقط بتلة، فتلتقطها شوكة.", "حكايات الليل", 600],
  ["crown", "التاج الأسود", "يصحو الغراب، فتتفتّح الوردة السوداء.", "حكايات الليل", 900],
  ["eyes", "العيون", "تتبع الفراشة… ثم تنتبه إليك.", "حكايات الليل", 900],
  ["hands", "اليدان", "تطرق الزجاج مرتين. لا تنتظر الثالثة.", "حكايات الليل", 900],
  ["manga", "المانجا", "تغمض عينيها، ثم تقطع الصفحة نصفين.", "حبر وورق", 900],
  ["brush", "ضربة الفرشة", "في الحبر سمكة، تقفز إلى الشمس.", "حبر وورق", 900],
  ["dragon", "التنين", "يخرج من الحبر، ويعود إليه.", "حبر وورق", null],
  ["moon", "حُلي القمر", "يجري نوره في المينا حتى يكتمل الهلال بدرًا حول صورتك.", "كنوز", 900],
  ["fangs", "الأنياب", "فم قديم لا يقدر على يراعة صغيرة.", "كنوز", 900],
];
const GIVEN = { dragon: { key: "to-the-end", name: "حتى النهاية", level: 3, levels: 3, hint: "أكمل 20 رواية" } };

const urlOf = (image) => (image.includes("://") ? image : FILES + image);

export const frameRows = () =>
  ROWS.map(([key, name, line, shelf, price], index) => ({
    key, name, line, shelf, price, image: `${key}.webp`, stillImage: `${key}-still.webp`, order: (index + 1) * 10, isOn: true,
  }));

/** A frame as it comes beside a badge in the answers. */
export const wornFrame = (key) => {
  const row = frameRows().find((one) => one.key === key);
  return { key, name: row.name, image: urlOf(row.image), stillImage: urlOf(row.stillImage) };
};

/** What a run serves and what it saw. `access`: admin, member or guest, for the admins' endpoints. */
export const framesState = (overrides = {}) => ({
  enabled: true,
  badges: false,
  configStatus: 200,
  rows: frameRows(),
  balance: 1240,
  owned: [],
  worn: null,
  access: "admin",
  holders: { cat: { members: 12, sold: 5 }, dragon: { members: 1, sold: 0 } },
  members: ["salma_test", "hana.test", "ali_salem"],
  /** { "METHOD /path": { once, status, body, done } }: refused so; `done`, though it was done. */
  refuse: {},
  delay: {},
  reads: [],
  writes: [],
  /** Whose token each call of the members' part came with (null: none), and those whose session has ended. */
  tokens: [],
  ended: [],
  /** The frames' files that were asked for, by name. */
  files: [],
  uploads: 0,
  ...overrides,
});

/** Serves the frames' API from `state` (over the other fixtures, so call it last); returns the state. */
export const framesApi = async (page, state = framesState()) => {
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  const refusal = (route, status, code, message) => json(route, { code, message }, status);
  const picture = (name) => readFileSync(new URL(`../../../public/app-files/frames/1/${name}`, import.meta.url));

  await page.route(`${FILES}*`, (route) => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1);
    state.files.push(name);
    try {
      return route.fulfill({ contentType: "image/webp", body: picture(name) });
    } catch {
      return route.fulfill({ status: 404 });
    }
  });
  await page.route(`${UPLOADS}*`, (route) => route.fulfill({ contentType: "image/webp", body: picture(route.request().url().includes("moves") ? "moon.webp" : "moon-still.webp") }));

  const rowOf = (key) => state.rows.find((row) => row.key === key);
  const wornNow = () => {
    const row = rowOf(state.worn);
    return row && state.owned.includes(row.key) ? { key: row.key, name: row.name, image: urlOf(row.image), stillImage: urlOf(row.stillImage) } : null;
  };
  const shop = (isMember) => {
    const owned = isMember ? state.owned : [];
    return {
      balance: isMember ? state.balance : null,
      worn: isMember ? wornNow()?.key ?? null : null,
      frames: [...state.rows]
        .sort((a, b) => a.order - b.order)
        .filter((row) => owned.includes(row.key) || (row.isOn && (row.price !== null || GIVEN[row.key])))
        .map((row) => ({
          key: row.key, name: row.name, line: row.line, shelf: row.shelf, price: row.price, image: urlOf(row.image), stillImage: urlOf(row.stillImage),
          owned: owned.includes(row.key), onSale: row.isOn, badge: GIVEN[row.key] ?? null,
        })),
    };
  };

  const buy = (route, key) => {
    const row = rowOf(key);
    if (state.owned.includes(key)) return refusal(route, 409, "FrameOwned", "هذا الإطار ملكك");
    if (!row?.isOn) return refusal(route, 404, "FrameNotFound", "الإطار غير موجود");
    if (row.price === null) return refusal(route, 400, "FrameNotForSale", "هذا الإطار لا يُباع");
    if (route.request().postDataJSON().price !== row.price) return refusal(route, 409, "FramePriceChanged", "تغيّر سعر الإطار، راجع السعر الجديد");
    if (state.balance < row.price) return refusal(route, 400, "InsufficientBalance", "رصيدك من النقاط غير كافٍ");
    state.balance -= row.price;
    state.owned.push(key);
    return json(route, { balance: state.balance, owned: true });
  };

  const admin = (route, method, path) => {
    if (state.access === "guest") return route.fulfill({ status: 401 });
    if (state.access === "member") return route.fulfill({ status: 403 });
    if (method === "GET") {
      return json(route, {
        enabled: state.enabled === true,
        frames: [...state.rows]
          .sort((a, b) => a.order - b.order)
          .map((row) => ({ ...row, imageUrl: urlOf(row.image), stillImageUrl: urlOf(row.stillImage), members: 0, sold: 0, ...state.holders[row.key] })),
      });
    }
    if (path.endsWith("/pictures")) {
      state.uploads += 1;
      const moves = route.request().postDataBuffer().length > 100 * 1024;
      return json(route, { url: `${UPLOADS}${moves ? "moves" : "still"}-${state.uploads}.webp`, side: 288, bytes: 61234, moves });
    }
    const [, key, what] = path.match(/^\/api\/admin\/frames(?:\/([^/]+)(?:\/(give))?)?$/) ?? [];
    const body = route.request().postDataJSON();
    if (what) {
      const answer = { given: [], already: [], notFound: [] };
      for (const name of body.userNames) {
        const given = (state.given ??= []);
        const list = !state.members.includes(name) ? "notFound" : given.includes(`${key} ${name}`) ? "already" : "given";
        answer[list].push(name);
        if (list === "given") given.push(`${key} ${name}`);
      }
      const had = state.holders[key] ?? { members: 0, sold: 0 };
      state.holders[key] = { ...had, members: had.members + answer.given.length };
      return json(route, answer);
    }
    const errors = {};
    if (!body.name?.trim()) errors.Name = ["اسم الإطار مطلوب"];
    if (body.name?.includes("مرفوض")) errors.Name = ["هذا الاسم لا يصلح"];
    if (Object.keys(errors).length) return json(route, { status: 400, code: "ValidationFailed", message: Object.values(errors)[0][0], errors }, 400);
    const { key: own, name, line, shelf, price, image, stillImage, order, isOn } = body;
    const row = { key: key ?? own, name, line, shelf, price, image, stillImage, order, isOn };
    if (method === "POST") {
      if (rowOf(own)) return refusal(route, 409, "FrameExists", "يوجد إطار بهذا المفتاح");
      state.rows = [...state.rows, row];
    } else {
      if (!rowOf(key)) return refusal(route, 404, "FrameNotFound", "الإطار غير موجود");
      state.rows = state.rows.map((one) => (one.key === key ? row : one));
    }
    return route.fulfill({ status: 204 });
  };

  await page.route((url) => url.origin === API, async (route) => {
    const request = route.request();
    const method = request.method();
    const path = decodeURIComponent(new URL(request.url()).pathname);
    if (method === "GET" && path === "/api/app/config") {
      state.reads.push(path);
      if (state.configStatus !== 200) return json(route, {}, state.configStatus);
      return json(route, { badges: { enabled: state.badges }, ...(state.enabled === null ? {} : { frames: { enabled: state.enabled } }) });
    }
    const isAdmins = path.startsWith("/api/admin/frames");
    const isMembers = path === "/api/frames" || path.startsWith("/api/frames/");
    if (method === "OPTIONS" || (!isAdmins && !isMembers)) return route.fallback();

    const name = `${method} ${path}`;
    if (method === "GET") state.reads.push(path);
    else state.writes.push({ name, body: request.headers()["content-type"]?.startsWith("multipart/") ? "multipart" : request.postDataJSON() });
    const token = request.headers().authorization?.replace("Bearer ", "") ?? null;
    if (isMembers) state.tokens.push(token);
    const isMember = Boolean(token) && !state.ended.includes(token);
    // What a slow answer says is what was so when it was asked for.
    const asked = method === "GET" && isMembers ? structuredClone(shop(isMember)) : null;
    if (state.delay[name]) await new Promise((resolve) => setTimeout(resolve, state.delay[name]));
    const refuse = state.refuse[name];
    if (refuse) {
      if (refuse.once) delete state.refuse[name];
      refuse.done?.(state);
      if (refuse.lost) return route.abort("connectionreset");
      return json(route, refuse.body ?? { code: "ServerError", message: "حدث خطأ غير متوقع" }, refuse.status ?? 500);
    }
    if (isAdmins) return admin(route, method, path);
    if (!state.enabled) return refusal(route, 404, "FramesOff", "الإطارات غير متاحة الآن");
    if (method === "GET") return json(route, asked);
    if (!isMember) return route.fulfill({ status: 401 });
    if (path === "/api/frames/me/worn") {
      const { key } = request.postDataJSON();
      if (key && !state.owned.includes(key)) return refusal(route, 400, "FrameNotOwned", "يمكنك ارتداء الإطارات التي تملكها فقط");
      state.worn = key;
      return json(route, { worn: wornNow() });
    }
    return buy(route, path.split("/").at(-2));
  });
  return state;
};

/** A member's photo to look at pages with: a drawing, served at its address. */
export const PHOTO = "https://files.sardnovels.com/people/salma.svg";
export const photoApi = (page) =>
  page.route(`${PHOTO}*`, (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="#F6B39B"/><path d="M50 240V110a70 70 0 0 1 140 0v130z" fill="#3A2340"/><path d="M60 240c4-44 30-54 60-54s56 10 60 54z" fill="#FBF3EA"/><rect x="104" y="150" width="32" height="46" rx="14" fill="#E9A07F"/><ellipse cx="120" cy="124" rx="44" ry="52" fill="#F5BE9B"/><path d="M74 116c4-46 88-50 92 0-30-6-52-20-60-34-6 18-18 28-32 34z" fill="#3A2340"/><path d="M94 128q9 7 18 0M128 128q9 7 18 0" stroke="#3A2340" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M110 152q10 8 20 0" stroke="#C4604A" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>`,
    })
  );
