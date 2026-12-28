import { readFileSync } from "node:fs";
import { ME } from "./api.js";

// The badges' API for tests (Sareed-novels-backend, README «Badges»: its example answers are the shapes here), with made-up
// members: the switch in GET /api/app/config, a member's own badges, another member's, the admins' endpoints with the
// server's rules and words, and the pictures, from public/. `wearBadges` puts a badge beside names in the answers of the
// other fixtures, as the server does in every answer that has a member's name.

const API = "https://api-sareed.runasp.net";
export const FILES = "https://www.sardnovels.com/app-files/badges/1/";
/** Where an uploaded picture is, as the server answers it. */
const UPLOADS = "https://files.sardnovels.com/badges/";

const lv = (needed, unit, did, hint) => ({ needed, unit, did, hint });

// The twelve of the server's migration: [key, name, group, counter, unit, description, levels].
const RULES = [
  ["reader", "القارئ", "reading", "chapters-read", "فصل", "فصول مقروءة من روايات الآخرين.", [
    lv(10, "فصول", "10 فصول مقروءة", "اقرأ 10 فصول"),
    lv(50, "فصلًا", "50 فصلًا مقروءًا", "اقرأ 50 فصلًا"),
    lv(200, "فصل", "200 فصل مقروء", "اقرأ 200 فصل"),
    lv(1000, "فصل", "1,000 فصل مقروء", "اقرأ 1,000 فصل"),
  ]],
  ["to-the-end", "حتى النهاية", "reading", "novels-finished", "رواية", "روايات مكتملة قُرئت حتى فصلها الأخير.", [
    lv(1, "رواية", "رواية مقروءة حتى النهاية", "أكمل رواية"),
    lv(5, "روايات", "5 روايات مقروءة حتى النهاية", "أكمل 5 روايات"),
    lv(20, "رواية", "20 رواية مقروءة حتى النهاية", "أكمل 20 رواية"),
  ]],
  ["daily", "الرفيق اليومي", "reading", "days-in-a-row", "يوم", "أيام متتالية، في كل يوم منها فصل على الأقل.", [
    lv(3, "أيام", "3 أيام متتالية من القراءة", "اقرأ 3 أيام متتالية"),
    lv(7, "أيام", "7 أيام متتالية من القراءة", "اقرأ 7 أيام متتالية"),
    lv(30, "يومًا", "30 يومًا متتاليًا من القراءة", "اقرأ 30 يومًا متتاليًا"),
    lv(100, "يوم", "100 يوم متتالٍ من القراءة", "اقرأ 100 يوم متتالٍ"),
  ]],
  ["worlds", "رحّالة العوالم", "reading", "genres-read", "نوع", "أنواع مختلفة من الروايات، قُرئت في كل نوع منها ثلاثة فصول من رواية واحدة على الأقل.", [
    lv(3, "أنواع", "قراءة في 3 أنواع", "اقرأ في 3 أنواع"),
    lv(0, "أنواع", "قراءة في كل الأنواع", "اقرأ في كل الأنواع"),
  ]],
  ["pen", "القلم", "writing", "chapters-published", "فصل", "فصول منشورة، في كل فصل منها 100 كلمة على الأقل.", [
    lv(1, "فصل", "أول فصل منشور", "انشر أول فصل"),
    lv(10, "فصول", "10 فصول منشورة", "انشر 10 فصول"),
    lv(50, "فصلًا", "50 فصلًا منشورًا", "انشر 50 فصلًا"),
    lv(200, "فصل", "200 فصل منشور", "انشر 200 فصل"),
  ]],
  ["ink", "حبر لا يجف", "writing", "words-published", "كلمة", "كلمات الفصول المنشورة.", [
    lv(10000, "كلمة", "10,000 كلمة منشورة", "انشر 10,000 كلمة"),
    lv(50000, "كلمة", "50,000 كلمة منشورة", "انشر 50,000 كلمة"),
    lv(200000, "كلمة", "200,000 كلمة منشورة", "انشر 200,000 كلمة"),
    lv(1000000, "كلمة", "1,000,000 كلمة منشورة", "انشر 1,000,000 كلمة"),
  ]],
  ["followed", "له قرّاء", "writing", "followers", "متابع", "أعضاء يتابعون صاحب هذه الشارة.", [
    lv(5, "متابعين", "5 متابعين", "احصل على 5 متابعين"),
    lv(25, "متابعًا", "25 متابعًا", "احصل على 25 متابعًا"),
    lv(100, "متابع", "100 متابع", "احصل على 100 متابع"),
    lv(1000, "متابع", "1,000 متابع", "احصل على 1,000 متابع"),
  ]],
  ["opinion", "صاحب الرأي", "community", "reviews-liked", "مراجعة", "مراجعات نالت إعجاب الآخرين.", [
    lv(1, "مراجعة", "مراجعة نالت إعجاب الآخرين", "اكتب مراجعة تنال إعجابًا"),
    lv(5, "مراجعات", "5 مراجعات نالت إعجاب الآخرين", "اكتب 5 مراجعات تنال إعجابًا"),
    lv(25, "مراجعة", "25 مراجعة نالت إعجاب الآخرين", "اكتب 25 مراجعة تنال إعجابًا"),
  ]],
  ["voice", "صوت المجلس", "community", "comments", "تعليق", "تعليقات على فصول الآخرين ومنشوراتهم، حتى 20 تعليقًا في اليوم.", [
    lv(5, "تعليقات", "5 تعليقات مكتوبة", "اكتب 5 تعليقات"),
    lv(25, "تعليقًا", "25 تعليقًا مكتوبًا", "اكتب 25 تعليقًا"),
    lv(100, "تعليق", "100 تعليق مكتوب", "اكتب 100 تعليق"),
    lv(500, "تعليق", "500 تعليق مكتوب", "اكتب 500 تعليق"),
  ]],
  ["generous", "السخيّ", "community", "points-given", "نقطة", "نقاط أُهديت إلى روايات الآخرين.", [
    lv(100, "نقطة", "100 نقطة مُهداة إلى الكُتّاب", "أهدِ الكُتّاب 100 نقطة"),
    lv(500, "نقطة", "500 نقطة مُهداة إلى الكُتّاب", "أهدِ الكُتّاب 500 نقطة"),
    lv(2000, "نقطة", "2,000 نقطة مُهداة إلى الكُتّاب", "أهدِ الكُتّاب 2,000 نقطة"),
    lv(10000, "نقطة", "10,000 نقطة مُهداة إلى الكُتّاب", "أهدِ الكُتّاب 10,000 نقطة"),
  ]],
  ["household", "من أهل الدار", "community", "days-with-sard", "يوم", "المدة منذ إنشاء الحساب على سرد.", [
    lv(30, "يومًا", "شهر مع سرد", "أكمل شهرًا مع سرد"),
    lv(180, "يومًا", "6 أشهر مع سرد", "أكمل 6 أشهر مع سرد"),
    lv(365, "يومًا", "سنة مع سرد", "أكمل سنة مع سرد"),
    lv(1095, "يومًا", "3 سنوات مع سرد", "أكمل 3 سنوات مع سرد"),
  ]],
  ["first-ones", "من الأوائل", "community", "joined-before", null, "حسابات أُنشئت في أيام سرد الأولى.", [
    lv(1, null, "من أوائل المنضمّين إلى سرد", "للحسابات التي أُنشئت في أيام سرد الأولى"),
  ]],
];

const COUNTERS = [
  "chapters-read", "novels-finished", "days-in-a-row", "genres-read", "reviews-liked", "comments", "chapters-published",
  "words-published", "followers", "points-given", "days-with-sard", "joined-before", "competitions-won",
].map((key) => ({ key, fromReading: ["chapters-read", "novels-finished", "days-in-a-row", "genres-read"].includes(key) }));

const urlOf = (image) => (image.includes("://") ? image : FILES + image);

/** The rules as the admins' list gives them, each with how many members have it. */
export const rulesOf = () =>
  RULES.map(([key, name, group, counter, unit, description, levels], index) => ({
    key, name, description, group, counter, unit,
    hidden: false,
    startsAt: null,
    endsAt: null,
    order: (index + 1) * 10,
    isOn: key !== "first-ones",
    levels: levels.map((level, at) => ({
      level: at + 1,
      ...level,
      image: `${key}-${at + 1}.webp`,
      smallImage: `${key}-${at + 1}-small.webp`,
    })),
  }));

/** A badge as it comes with a name. */
export const worn = (key, level = 1, name = RULES.find((rule) => rule[0] === key)[1]) => ({
  key, level, name, image: `${FILES}${key}-${level}-small.webp`,
});

const day = (month, date) => `2026-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}T19:20:31Z`;

/** What she has: { key: { earned: [when each level was], value, now } }; the rest she hasn't begun. */
export const HERS = {
  reader: { earned: [day(12, 2), day(12, 27)], value: 137 },
  daily: { earned: [day(1, 5), day(2, 1), day(4, 20), day(9, 9)], value: 112, now: 4 },
  worlds: { value: 2 },
  voice: { value: 3 },
  followed: { value: 2 },
  "first-ones": { earned: [day(1, 1)], value: 1 },
};

const GENRES_OPEN = 14;
const neededOf = (rule, level) => (rule.counter === null ? 0 : level.needed || GENRES_OPEN);

const mineOf = (state) => ({
  worn: state.worn ? wornNow(state, state.worn) : null,
  onProfile: state.onProfile,
  badges: state.rules
    .filter((rule) => rule.isOn && (!rule.hidden || state.has[rule.key]?.earned?.length))
    .map((rule) => {
      const { earned = [], value = 0, now = null } = state.has[rule.key] ?? {};
      const nextLevel = rule.counter === null ? null : rule.levels[earned.length];
      return {
        key: rule.key, name: rule.name, description: rule.description, group: rule.group,
        level: earned.length,
        value: rule.counter === null ? null : value,
        now: rule.counter === "days-in-a-row" ? now ?? 0 : null,
        next: nextLevel
          ? {
              level: nextLevel.level,
              needed: neededOf(rule, nextLevel),
              have: Math.min(neededOf(rule, nextLevel), now ?? value),
              unit: nextLevel.unit ?? rule.unit,
              hint: nextLevel.hint,
            }
          : null,
        levels: rule.levels.map((level, index) => ({
          level: level.level, needed: neededOf(rule, level), unit: level.unit ?? rule.unit, did: level.did, hint: level.hint,
          image: urlOf(level.image), smallImage: urlOf(level.smallImage), earnedAt: earned[index] ?? null,
        })),
      };
    }),
});

const wornNow = (state, key) => {
  const rule = state.rules.find((one) => one.key === key);
  const level = state.has[key]?.earned?.length;
  return rule && level ? { key, level, name: rule.name, image: urlOf(rule.levels[level - 1].smallImage) } : null;
};

const earnedOf = (rules, has) =>
  rules
    .filter((rule) => has[rule.key])
    .map((rule) => {
      const level = rule.levels[has[rule.key] - 1];
      return {
        key: rule.key, name: rule.name, group: rule.group, level: level.level, levels: rule.levels.length, did: level.did,
        earnedAt: "2026-12-02", image: urlOf(level.image), smallImage: urlOf(level.smallImage),
      };
    });

const person = (n, userName, displayName) => ({ userId: `${String(9100 + n).padStart(8, "0")}-0000-4000-8000-000000000000`, userName, displayName, profilePhoto: null });
export const PEOPLE = [
  person(1, "salma_test", "سلمى التجريبية"),
  person(2, "hana.test", "هنا التجريبية"),
  person(3, "omar-test", "Omar Test"),
  person(4, "yousef_test", "يوسف التجريبي"),
  ...Array.from({ length: 26 }, (_, index) => person(index + 5, `member${index + 5}`, `عضو تجريبي ${index + 5}`)),
];

/** A member's rows of a badge as the server keeps them, one for each level up to `level`, each taken back on its own. */
const rowsOf = ({ level, ...row }) => Array.from({ length: level }, (_, index) => ({ given: false, note: null, takenAt: null, ...row, level: index + 1 }));

/** Who has what, for the admins' endpoints: a row for each level of each member. */
const holdersOf = () => [
  ...PEOPLE.slice(0, 28).map((member, index) => ({
    badge: "reader", member, level: index % 7 === 0 ? 3 : index % 3 === 0 ? 2 : 1,
    earnedAt: new Date(Date.UTC(2026, 11, 27) - index * 9 * 3600e3).toISOString(),
  })),
  { badge: "reader", member: PEOPLE[28], level: 1, earnedAt: day(11, 2), note: "قراءة آلية", takenAt: day(12, 20) },
  { badge: "pen", member: PEOPLE[0], level: 2, earnedAt: day(12, 1), given: true, note: "الفائزة بمسابقة الشتاء" },
  { badge: "pen", member: PEOPLE[2], level: 1, earnedAt: day(11, 12) },
].flatMap(rowsOf);

/** What a run serves and what it saw. `access`: admin, member or guest, for the admins' endpoints. */
export const badgesState = (overrides = {}) => ({
  enabled: true,
  configStatus: 200,
  rules: rulesOf(),
  readingIsKept: true,
  has: structuredClone(HERS),
  worn: "reader",
  onProfile: true,
  fresh: [{ key: "reader", level: 2 }],
  members: { ali_salem: { worn: "pen", has: { pen: 1, reader: 4, daily: 1, voice: 2, "to-the-end": 1, "first-ones": 1 } } },
  access: "admin",
  holders: holdersOf(),
  refuse: {},
  delay: {},
  reads: [],
  writes: [],
  uploads: 0,
  ...overrides,
});

const VALID_KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The server's validator, as far as the page can meet it: { field: [messages] }, or null. */
const problemsOf = (state, rule) => {
  const errors = {};
  const say = (field, message) => (errors[field] ??= []).push(message);
  if (rule.key != null && !VALID_KEY.test(rule.key)) say("Key", "مفتاح الشارة حروف لاتينية صغيرة وأرقام تفصل بينها شرطة، مثل first-ones، حتى 40 حرفًا");
  if (!rule.name?.trim()) say("Name", "اسم الشارة مطلوب");
  if (!rule.description?.trim()) say("Description", "وصف الشارة مطلوب");
  if (rule.endsAt && rule.startsAt && Date.parse(rule.endsAt) <= Date.parse(rule.startsAt)) say("EndsAt", "يجب أن يكون وقت انتهاء الشارة بعد وقت بدايتها");
  if (rule.isOn && rule.counter === "joined-before" && !rule.endsAt) say("EndsAt", "حدّد وقت الانتهاء: هو اليوم الذي يجب الانضمام قبله لنيل هذه الشارة");
  let before = 0;
  rule.levels.forEach((level, index) => {
    const all = level.needed === 0 && rule.counter === "genres-read" && index === rule.levels.length - 1;
    if (rule.counter !== null && !all && !(level.needed > before)) {
      say("Levels", "يجب أن يزيد العدد المطلوب من مستوى إلى الذي يليه. العدد 0 يعني «الكل»، وهو للمستوى الأخير من شارات الأنواع فقط.");
    }
    before = level.needed;
    if (!level.did?.trim()) say(`Levels[${index}]`, "نص ما أُنجز مطلوب لكل مستوى");
    if (!level.image || !level.smallImage) say(`Levels[${index}]`, "صورة الشارة مطلوبة، الكبيرة والصغيرة: اسم ملف مثل reader-1.webp أو رابط يبدأ بـ https");
  });
  return Object.keys(errors).length ? errors : null;
};

/** Serves the badges' API from `state` (over the other fixtures); returns the state. */
export const badgesApi = async (page, state = badgesState()) => {
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  const refusal = (route, status, code, message) => json(route, { code, message }, status);

  await page.route(`${FILES}*`, (route) => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1);
    state.pictures = (state.pictures ?? 0) + 1;
    try {
      return route.fulfill({ contentType: "image/webp", body: readFileSync(new URL(`../../../public/app-files/badges/1/${name}`, import.meta.url)) });
    } catch {
      return route.fulfill({ status: 404 });
    }
  });
  await page.route(`${UPLOADS}*`, (route) =>
    route.fulfill({ contentType: "image/webp", body: readFileSync(new URL("../../../public/app-files/badges/1/pen-4.webp", import.meta.url)) })
  );

  const admin = async (route, method, path, url) => {
    if (state.access === "guest") return route.fulfill({ status: 401 });
    if (state.access === "member") return route.fulfill({ status: 403 });
    const request = route.request();
    const counted = (rule) => {
      const held = state.holders.filter((one) => one.badge === rule.key && !one.takenAt);
      return {
        ...rule,
        members: new Set(held.map((one) => one.member)).size,
        levels: rule.levels.map((level) => ({
          ...level, imageUrl: urlOf(level.image), smallImageUrl: urlOf(level.smallImage), members: held.filter((one) => one.level === level.level).length,
        })),
      };
    };
    if (method === "GET" && path === "/api/admin/badges") {
      return json(route, {
        enabled: state.enabled, readingIsKept: state.readingIsKept, counters: COUNTERS,
        badges: [...state.rules].sort((a, b) => a.order - b.order).map(counted),
      });
    }
    if (method === "POST" && path === "/api/admin/badges/pictures") {
      state.uploads += 1;
      return json(route, { url: `${UPLOADS}upload${state.uploads}.webp`, side: 512, bytes: 61234 });
    }
    const [, key, what] = path.match(/^\/api\/admin\/badges(?:\/([^/]+)(?:\/(give|take|members))?)?$/) ?? [];
    const rule = state.rules.find((one) => one.key === key);
    if (method === "GET" && what === "members") {
      if (!rule) return refusal(route, 404, "BadgeNotFound", "الشارة غير موجودة");
      const [number, size] = [Number(url.searchParams.get("pageNumber")) || 1, Number(url.searchParams.get("pageSize")) || 20];
      const [level, taken] = [Number(url.searchParams.get("level")) || null, url.searchParams.get("taken") === "true"];
      const rows = state.holders.filter((one) => one.badge === key && Boolean(one.takenAt) === taken);
      // One row for each member: the level asked for, or the highest.
      const found = rows
        .filter((one) => (level ? one.level === level : !rows.some((other) => other.member === one.member && other.level > one.level)))
        .sort((a, b) => Date.parse(taken ? b.takenAt : b.earnedAt) - Date.parse(taken ? a.takenAt : a.earnedAt));
      return json(route, {
        items: found.slice((number - 1) * size, number * size).map(({ member, badge: _, ...one }) => ({ ...member, ...one })),
        totalPages: Math.ceil(found.length / size), totalItemsCount: found.length,
        itemsFrom: (number - 1) * size + 1, itemsTo: Math.min(number * size, found.length),
      });
    }
    const body = request.postDataJSON();
    if (what) {
      if (!rule) return refusal(route, 404, "BadgeNotFound", "الشارة غير موجودة");
      const answer = what === "give" ? { given: [], already: [], notFound: [] } : { taken: [], hadNot: [], notFound: [] };
      for (const name of body.userNames) {
        const member = PEOPLE.find((one) => one.userName === name);
        if (!member) {
          answer.notFound.push(name);
          continue;
        }
        const rows = state.holders.filter((one) => one.badge === key && one.member === member);
        const [level, note, now] = [body.level ?? 1, body.note ?? null, new Date().toISOString()];
        let changed = 0;
        if (what === "give") {
          // Up to the level: what is missing is added, what was taken comes back, what is there stays.
          for (const { level: number } of rule.levels.filter((one) => one.level <= level)) {
            const row = rows.find((one) => one.level === number);
            if (row && !row.takenAt) continue;
            if (row) Object.assign(row, { takenAt: null, given: true, note });
            else state.holders.push({ badge: key, member, level: number, earnedAt: now, given: true, note, takenAt: null });
            changed += 1;
          }
        } else {
          for (const row of rows.filter((one) => one.level >= level && !one.takenAt)) {
            Object.assign(row, { takenAt: now, note: note ?? row.note });
            changed += 1;
          }
        }
        answer[what === "give" ? (changed ? "given" : "already") : changed ? "taken" : "hadNot"].push(name);
      }
      return json(route, answer);
    }
    const problems = problemsOf(state, method === "PUT" ? { ...body, key } : body);
    if (problems) {
      return json(route, { title: "البيانات المرسلة غير صالحة.", status: 400, code: "ValidationFailed", message: Object.values(problems)[0][0], errors: problems }, 400);
    }
    const saved = (own) => ({ ...body, key: own, levels: body.levels.map((level, index) => ({ ...level, needed: body.counter === null ? 0 : level.needed, level: index + 1 })) });
    if (method === "POST") {
      if (state.rules.some((one) => one.key === body.key)) return refusal(route, 409, "BadgeExists", "توجد شارة بهذا المفتاح");
      state.rules = [...state.rules, saved(body.key)];
      return route.fulfill({ status: 204 });
    }
    if (!rule) return refusal(route, 404, "BadgeNotFound", "الشارة غير موجودة");
    if (body.levels.length < rule.levels.length && state.holders.some((one) => one.badge === key && one.level > body.levels.length)) {
      return refusal(route, 409, "BadgeLevelIsHeld", "لا يمكن حذف مستوى حصل عليه أعضاء");
    }
    state.rules = state.rules.map((one) => (one.key === key ? saved(key) : one));
    return route.fulfill({ status: 204 });
  };

  await page.route((url) => url.origin === API, async (route) => {
    const request = route.request();
    const method = request.method();
    const url = new URL(request.url());
    const path = decodeURIComponent(url.pathname);
    if (method === "GET" && path === "/api/app/config") {
      state.reads.push(path);
      if (state.configStatus !== 200) return json(route, {}, state.configStatus);
      return json(route, { gifts: { messageMaxLength: 200 }, ...(state.enabled === null ? {} : { badges: { enabled: state.enabled } }) });
    }
    // What a level can give (the badges' form asks): no frames, but where framesApi (fixtures/frames.js) answers over this.
    if (method === "GET" && path === "/api/admin/frames") return json(route, { enabled: false, frames: [] });
    const ofMember = path.match(/^\/api\/User\/([^/]+)\/badges$/);
    const isAdmins = path.startsWith("/api/admin/badges");
    if (!ofMember && !isAdmins && !path.startsWith("/api/badges/")) return route.fallback();

    const name = `${method} ${path}`;
    if (method === "GET") state.reads.push(`${path}${url.search}`);
    else state.writes.push({ name, body: request.headers()["content-type"]?.startsWith("multipart/") ? "multipart" : request.postDataJSON() });
    if (state.delay[name]) await new Promise((resolve) => setTimeout(resolve, state.delay[name]));
    const refuse = state.refuse[name];
    if (refuse) {
      if (refuse.once) delete state.refuse[name];
      return json(route, refuse.body ?? { code: "ServerError", message: "حدث خطأ غير متوقع" }, refuse.status ?? 500);
    }
    if (isAdmins) return admin(route, method, path, url);
    if (!state.enabled) return refusal(route, 404, "BadgesOff", "الشارات غير متاحة الآن");
    if (ofMember) {
      const member = state.members[ofMember[1].toLowerCase()];
      if (!member) return refusal(route, 404, "UserNotFound", "المستخدم غير موجود");
      const has = member.has;
      return json(route, { worn: member.worn ? worn(member.worn, has[member.worn]) : null, badges: earnedOf(state.rules, has) });
    }
    if (method === "GET" && path === "/api/badges/me") return json(route, mineOf(state));
    if (method === "GET" && path === "/api/badges/me/new") {
      const has = Object.fromEntries(state.fresh.map(({ key, level }) => [key, level]));
      return json(route, { badges: earnedOf(state.rules, has).map((badge) => ({ ...badge, earnedAt: day(12, 27), nextNeeded: 200, nextUnit: "فصل" })) });
    }
    if (method === "POST" && path === "/api/badges/me/seen") {
      state.fresh = [];
      return route.fulfill({ status: 204 });
    }
    if (method === "PUT" && path === "/api/badges/me/worn") {
      const { key } = request.postDataJSON();
      if (key && !wornNow(state, key)) return refusal(route, 400, "BadgeNotEarned", "لم تحصل على هذه الشارة بعد");
      state.worn = key;
      return json(route, { worn: key ? wornNow(state, key) : null });
    }
    if (method === "PUT" && path === "/api/badges/me/profile") {
      state.onProfile = request.postDataJSON().onProfile;
      return json(route, { onProfile: state.onProfile });
    }
    return route.fallback();
  });
  return state;
};

/**
 * Puts badges beside names in every JSON answer the page reads: `byName` is { userName: badge }, "*" for everybody else;
 * or, with `field` "frame", the frames they wear.
 * Where a name comes without a user name (a notification's actor), "*" counts unless `actors` has the display name.
 */
export const wearBadges = (page, byName, field = "badge") =>
  page.addInitScript(([given, field]) => {
    const badgeOf = (userName) => (userName && userName.toLowerCase() in given ? given[userName.toLowerCase()] : given["*"]) ?? null;
    const dress = (value) => {
      if (Array.isArray(value)) value.forEach(dress);
      else if (value && typeof value === "object") {
        const name = value.userName ?? value.senderUserName ?? value.ownerUserName;
        if (name && !(field in value)) value[field] = badgeOf(name);
        else if (value.actorDisplayName && !(field in value)) value[field] = value.type === "NewChapterInLibrary" ? null : given["*"] ?? null;
        Object.entries(value).forEach(([key, child]) => key !== field && dress(child));
      }
      return value;
    };
    const { fetch } = window;
    window.fetch = async (...args) => {
      const response = await fetch(...args);
      const read = response.json.bind(response);
      response.json = async () => dress(await read());
      const readText = response.text.bind(response);
      response.text = async () => {
        const text = await readText();
        try {
          return JSON.stringify(dress(JSON.parse(text)));
        } catch {
          return text;
        }
      };
      return response;
    };
  }, [byName, field]);

/** Her own user name in the fixtures. */
export const MY_NAME = ME.userName;
