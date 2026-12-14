import { CalendarClock, ChevronRight, Eye, Lock, MessageSquare, PenLine, Star, Zap } from "lucide-react";
import Icon from "../../../ui/Icon";
import Pill from "../../../ui/Pill";
import NovelCover from "../../../ui/novel/NovelCover";
import Stat from "../../../ui/novel/Stat";

const CHAPTERS = [
  { title: "المطر الأخير", meta: "نُشر 2 ديسمبر 2026", views: "312" },
  { title: "الرسالة الأخيرة", pill: { icon: Lock, label: "يُفتح للجميع بعد 5 أيام" }, views: "214" },
  { title: "البيت المهجور", pill: { icon: CalendarClock, label: "مجدول" }, meta: "يُنشر غدًا، 9:00 م" },
  { title: "فصل بلا عنوان", pill: { icon: PenLine, label: "مسودة" }, meta: "كُتب منذ ساعة" },
];

/**
 * A novel's workspace in the studio, as the app draws it: the header (cover, title, status and genres, stats), the
 * early-access row, then chapter rows with their states (published, locked in early access, scheduled, draft).
 */
const StudioMock = () => (
  <div className="flex flex-col gap-4 rounded-sheet bg-surface-container p-4 lg:p-5">
    <div className="flex gap-3">
      <NovelCover className="w-16 shrink-0" alt="" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-title-md text-on-surface">ظلال المدينة القديمة</p>
        <p className="text-body-sm text-on-surface-variant">مستمرة · فانتازيا، غموض</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Stat icon={Eye} value="1.2 ألف" />
          <Stat icon={Star} value="4.8" />
          <Stat icon={MessageSquare} value="86" />
        </div>
      </div>
    </div>
    <div className="flex items-center gap-3 rounded-card bg-surface-container-high p-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-highest">
        <Icon icon={Zap} size={20} className="text-on-surface" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-title-sm text-on-surface">الوصول المبكر مفعّل</p>
        <p className="text-body-sm text-on-surface-variant">200 نقطة للاشتراك · 7 أيام لكل فصل</p>
      </div>
      <Icon icon={ChevronRight} size={20} mirror className="text-on-surface-variant" />
    </div>
    <div className="flex flex-col gap-0.5">
      <p className="text-title-sm text-on-surface">الفصول</p>
      <p className="text-body-sm text-on-surface-variant">24 فصلًا منشورًا · فصل مجدول · مسودة</p>
    </div>
    <ul className="-my-1 divide-y divide-outline-variant">
      {CHAPTERS.map((chapter) => (
        <li key={chapter.title} className="flex min-h-14 flex-col justify-center gap-1 py-2">
          <p className="truncate text-title-sm text-on-surface">{chapter.title}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {chapter.pill && <Pill icon={chapter.pill.icon}>{chapter.pill.label}</Pill>}
            {chapter.meta && <span className="text-body-sm text-on-surface-variant">{chapter.meta}</span>}
            {chapter.views && <Stat icon={Eye} value={chapter.views} />}
          </div>
        </li>
      ))}
    </ul>
  </div>
);

export default StudioMock;
