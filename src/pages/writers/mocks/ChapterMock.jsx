import { MessageSquare } from "lucide-react";
import Avatar from "../../../ui/Avatar";
import Icon from "../../../ui/Icon";
import GiftImage from "./GiftImage";
import MockFrame from "./MockFrame";

/**
 * The writer's view of a chapter going out: two paragraphs as the reader shows them, the second with its comments open
 * (selected, the accent's container) and its count marker at the paragraph's end, a reader's comment on it, and a gift
 * that arrived for the novel.
 */
const ChapterMock = () => (
  <MockFrame caption="مثال: فقرة من فصل وعليها تعليقات القرّاء، وهدية وصلت للرواية">
    <div className="flex flex-col gap-4 rounded-sheet bg-surface-container p-4 lg:p-6">
      <div className="flex min-w-0 flex-col gap-0.5 border-b border-outline-variant pb-3">
        <p className="truncate text-body-sm text-on-surface-variant">ظلال المدينة القديمة</p>
        <p className="truncate text-title-sm text-on-surface">الرسالة الأخيرة</p>
      </div>
      <p className="text-body-lg text-on-surface">
        كان المطر يكتب على زجاج النافذة رسائل لا يقرؤها أحد، وسلمى تعدّ الدقائق حتى يعود جدّها من السوق.
      </p>
      <div className="flex flex-col gap-2">
        <p className="-mx-2 rounded-badge bg-accent-container px-2 py-1 text-body-lg text-on-surface">
          حين فتحت الرسالة الأخيرة، عرفت أن جدّها لم يمت كما قالوا.
        </p>
        <span className="inline-flex h-7 items-center gap-1 self-end rounded-full bg-surface-container-high px-3 text-label-md text-on-surface-variant tabular-nums">
          <Icon icon={MessageSquare} size={14} />
          24
        </span>
      </div>
      <div className="flex gap-3 rounded-card bg-surface-container-high p-3">
        <Avatar name="نور" size={32} decorative />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-title-sm text-on-surface">نور</span>
            <span className="text-body-sm text-on-surface-variant">منذ ساعة</span>
          </p>
          <p className="text-body-md text-on-surface">هذه الجملة قلبت الرواية كلها! متى الفصل القادم؟</p>
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-card bg-surface-container-high p-3">
        <GiftImage gift="rose" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-title-sm text-on-surface">أهداك يوسف وردة</p>
          <p className="truncate text-body-sm text-on-surface-variant">على «ظلال المدينة القديمة»</p>
        </div>
        <span className="shrink-0 text-label-md text-on-surface tabular-nums">100 نقطة</span>
      </div>
    </div>
  </MockFrame>
);

export default ChapterMock;
