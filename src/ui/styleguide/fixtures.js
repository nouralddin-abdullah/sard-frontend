// Sample content for the /__ui style guide (dev only). Covers and pictures are inline SVGs, so the page needs no network
// and screenshots are the same on every run. Covers bring the colour (docs/design/web-design-system.md §1), so these
// use hues; the interface around them stays on the tokens.
// design-ok-file: sample cover and picture artwork, not interface colours.

const svg = (body) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 480">${body}</svg>`)}`;

const cover = (hue, motif) =>
  svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 42% 38%)"/>` +
      `<stop offset="1" stop-color="hsl(${(hue + 40) % 360} 48% 12%)"/></linearGradient></defs>` +
      `<rect width="320" height="480" fill="url(#g)"/>${motif(hue)}` +
      `<rect x="40" y="380" width="240" height="14" rx="7" fill="hsl(${hue} 30% 88% / .85)"/>` +
      `<rect x="80" y="408" width="160" height="10" rx="5" fill="hsl(${hue} 30% 88% / .5)"/>`
  );

const MOTIFS = [
  (h) => `<circle cx="210" cy="140" r="64" fill="hsl(${h} 70% 82% / .9)"/>`,
  (h) => `<path d="M0 330 L110 190 L190 290 L250 220 L320 300 L320 480 L0 480Z" fill="hsl(${h} 35% 8% / .8)"/>`,
  (h) =>
    `<rect x="96" y="110" width="128" height="200" rx="64" fill="none" stroke="hsl(${h} 70% 85%)" stroke-width="10"/>`,
  (h) => `<path d="M160 90 L230 250 L160 330 L90 250Z" fill="hsl(${h} 80% 75% / .85)"/>`,
  (h) =>
    `<circle cx="160" cy="210" r="110" fill="none" stroke="hsl(${h} 60% 80% / .7)" stroke-width="4"/><circle cx="160" cy="210" r="60" fill="hsl(${h} 60% 80% / .5)"/>`,
  (h) =>
    `<path d="M40 280 Q160 120 280 280" fill="none" stroke="hsl(${h} 75% 82%)" stroke-width="12" stroke-linecap="round"/>`,
];

const TITLES = [
  ["ظل الأمير", "سارة الكاتبة", 12],
  ["لقاء لم يكن صدفة", "محمد حسن", 205],
  ["منزل الجبل", "Mona K.", 330],
  ["الزائر الغريب", "مشعل السلطان", 30],
  ["حين جمعنا القدر الذي كتبه الليل على جدران المدينة القديمة", "رحمة نبيل", 280],
  ["مذكرات الكاتب الهارب", "أوريل سكايزل", 160],
  ["العالم المظلم", "سيد عرب", 250],
  ["خارج إرادتي", "ليلى المطر", 95],
  ["الفراغ", "سيدنا نبيت", 190],
  ["رماد المدينة", "عبير منير", 15],
  ["بحر من الحكايات", "يوسف الراوي", 300],
  ["Zelvara", "Ahmed R.", 220],
];

/** Twelve novels: { id, slug, href, title, author, coverUrl, views, score, chapters, status, summary }. */
export const NOVELS = TITLES.map(([title, author, hue], index) => {
  const slug = `${(0xa1c00 + index).toString(16)}-${title.replace(/\s+/g, "-")}`;
  return {
    id: index + 1,
    slug,
    href: `/novel/${encodeURIComponent(slug)}`,
    title,
    author,
    username: `author${index + 1}`,
    coverUrl: cover(hue, MOTIFS[index % MOTIFS.length]),
    views: [1250, 98765, 431, 12345, 2500, 1045, 999, 250000, 87, 4321, 1200000, 56789][index],
    score: [4.5, 3.7, 4.0, 4.8, 3.2, 4.25, 5, 2.5, 4.6, 3.9, 4.1, 4.4][index],
    chapters: [14, 120, 3, 48, 22, 9, 61, 7, 31, 2, 77, 18][index],
    status: ["Ongoing", "Completed", "Hiatus"][index % 3],
    summary:
      "شاب من قرية بعيدة يكتشف أن أخته اختفت في ليلة ماطرة، فيبدأ رحلة بحث تقوده إلى عالم من الطقوس والرؤى القديمة، وإلى سرّ يخصّ عائلته منذ أجيال.",
  };
});

const face = (hue) =>
  svg(
    `<rect width="320" height="480" fill="hsl(${hue} 45% 55%)"/><circle cx="160" cy="190" r="70" fill="hsl(${hue} 50% 88%)"/>` +
      `<ellipse cx="160" cy="420" rx="130" ry="110" fill="hsl(${hue} 50% 88%)"/>`
  );

export const AVATAR_URL = face(205);
export const AVATAR_URL_2 = face(25);

/** An image that never decodes: shows each component's failure state without a network error. */
export const BROKEN_IMAGE = "data:image/png;base64,bm90LWFuLWltYWdl";

export const GENRES = [
  ["fantasy", "فانتازيا"],
  ["romance", "رومانسي"],
  ["mystery", "غموض"],
  ["horror", "رعب"],
  ["action", "أكشن"],
  ["drama", "دراما"],
  ["sci-fi", "خيال علمي"],
  ["history", "تاريخي"],
  ["comedy", "كوميدي"],
  ["adventure", "مغامرة"],
  ["thriller", "إثارة"],
  ["slice-of-life", "شريحة من الحياة"],
].map(([slug, name]) => ({ slug, name, href: `/genre/${slug}` }));
