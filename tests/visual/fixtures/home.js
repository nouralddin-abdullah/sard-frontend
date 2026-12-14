import { readFileSync } from "node:fs";

// The home's lists for the visual harness (Phase 1A): enough novels to fill every section (the featured novel, ten
// picks, fifteen trending, twelve new, ten of all time). The first six are novels.json (the seo-meta fixtures' novels);
// the rest are made from them with their own ids, slugs and titles, shaped like the API's ranking items.

const BASE = JSON.parse(readFileSync(new URL("./novels.json", import.meta.url), "utf8"));

const TITLES = [
  "حكاية القمر الأحمر",
  "آخر رسائل الشتاء",
  "مملكة الرمال الذهبية",
  "سرّ المكتبة القديمة",
  "قلب من زجاج",
  "ظلال فوق المدينة",
  "طريق العودة إلى البيت",
  "الحارس الأخير للبوابة",
  "ليالي القاهرة الطويلة",
  "صدى الأصوات البعيدة",
  "بنت البحر",
  "لعنة القصر المهجور",
  "حين التقينا في المطر",
  "أجنحة من نار",
  "مذكرات طالبة في الغربة",
  "الوريثة المفقودة",
  "عالم بلا ألوان",
  "رحلة إلى قاع المحيط",
  "الكاتب الذي اختفى",
  "نجمة الصباح",
  "سبع ليالٍ في الصحراء",
  "مدرسة السحرة الصغار",
  "خريطة الكنز المنسي",
  "أصدقاء من عالم آخر",
];

const hex = (n) => n.toString(16).padStart(5, "0");

/** 30 ranking items: the six fixture novels, then 24 made from them. */
export const HOME_NOVELS = [
  ...BASE,
  ...TITLES.map((title, index) => {
    const source = BASE[index % BASE.length];
    const prefix = hex(0xa1000 + index);
    return {
      ...source,
      id: `${prefix}000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      title,
      slug: `${prefix}-${title.replace(/\s+/g, "-")}`,
      totalViews: 9800 - index * 310,
      totalAverageScore: index % 3 === 0 ? 0 : Number((4.9 - (index % 5) * 0.2).toFixed(1)),
    };
  }),
];

/** A member's reading progress (GET /api/library/reading-progress): three novels in progress. */
export const READING_PROGRESS = HOME_NOVELS.slice(3, 6).map((novel, index) => ({
  novelId: novel.id,
  title: novel.title,
  slug: novel.slug,
  coverImageUrl: novel.coverImageUrl,
  totalChapters: 12,
  totalAverageScore: novel.totalAverageScore,
  totalViews: novel.totalViews,
  lastReadChapterId: `8d2e4f6a-1b3c-4d5e-8f90-a1b2c3d4e5f${index}`,
  lastReadChapterNumber: 3 + index * 4,
  lastReadChapterTitle: `الفصل ${3 + index * 4}`,
  progressPercentage: Math.round(((3 + index * 4) / 12) * 100),
  lastReadAt: `2026-12-1${index}T18:00:00Z`,
  author: novel.author,
}));
