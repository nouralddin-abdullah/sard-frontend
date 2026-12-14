import { Eye, Lock, Zap } from "lucide-react";
import Icon from "../../../ui/Icon";
import Stat from "../../../ui/novel/Stat";

const CHAPTERS = [
  { title: "المطر الأخير", views: "312" },
  { title: "الرسالة الأخيرة", locked: "يُتاح للجميع بعد 3 أيام" },
  { title: "البيت المهجور", locked: "يُتاح للجميع بعد 6 أيام" },
];

/**
 * A novel's chapter list as a reader sees it with early access on: the latest chapters locked, each with when it opens
 * for everyone, and the subscription offer under them (a drawing of the button, not a button).
 */
const EarlyAccessMock = () => (
  <div className="flex flex-col gap-3 rounded-card bg-surface-container-high px-3 pb-3">
    <ul className="divide-y divide-outline-variant">
      {CHAPTERS.map((chapter) => (
        <li key={chapter.title} className="flex min-h-14 items-center gap-3 py-2">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-title-sm text-on-surface">{chapter.title}</p>
            {chapter.locked ? (
              <p className="text-body-sm text-on-surface-variant">{chapter.locked}</p>
            ) : (
              <Stat icon={Eye} value={chapter.views} />
            )}
          </div>
          {chapter.locked && <Icon icon={Lock} size={20} className="text-on-surface-variant" />}
        </li>
      ))}
    </ul>
    <div className="flex flex-col items-start gap-3 rounded-card bg-surface-container-highest p-3">
      <div className="flex items-start gap-3">
        <Icon icon={Zap} size={20} className="mt-0.5 text-on-surface" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-title-sm text-on-surface">اقرأ الفصول المقفلة الآن</p>
          <p className="text-body-sm text-on-surface-variant">اشتراك واحد للرواية كلها</p>
        </div>
      </div>
      <span className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-label-lg text-on-primary">
        اشترك · 200 نقطة
      </span>
    </div>
  </div>
);

export default EarlyAccessMock;
