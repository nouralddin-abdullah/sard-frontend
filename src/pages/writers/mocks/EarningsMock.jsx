import { Hourglass } from "lucide-react";
import Icon from "../../../ui/Icon";
import { cx } from "../../../utils/cx";
import MockFrame from "./MockFrame";

// Six months adding up to the card's total (and to «مثال بالأرقام»: 1,600 from subscriptions + 400 from gifts).
const MONTHS = [
  { name: "يوليو", points: 150 },
  { name: "أغسطس", points: 250 },
  { name: "سبتمبر", points: 100 },
  { name: "أكتوبر", points: 400 },
  { name: "نوفمبر", points: 300 },
  { name: "ديسمبر", points: 800 },
];
const MAX = Math.max(...MONTHS.map((month) => month.points));

/**
 * The app's earnings page (`EarningsScreen`), in points only as the app shows it: the card (the total, where it comes
 * from, what is still on hold), then the months as columns with the chosen one (the latest) in the accent and its
 * breakdown above them.
 */
const EarningsMock = () => (
  <MockFrame caption="مثال من صفحة «الأرباح» في تطبيق سرد">
    <div className="flex flex-col gap-4 rounded-sheet bg-surface-container p-4 lg:p-6">
      <div className="flex flex-col gap-1">
        <p className="text-body-md text-on-surface-variant">ما كسبته من كتابتك</p>
        <p className="flex items-baseline gap-2">
          <span className="text-headline-lg text-on-surface tabular-nums">2,000</span>
          <span className="text-title-sm text-on-surface">نقطة</span>
        </p>
        <p className="text-body-sm text-on-surface-variant">من هدايا القرّاء واشتراكاتهم في الوصول المبكر على رواياتك.</p>
      </div>
      <div className="flex items-start gap-2">
        <Icon icon={Hourglass} size={20} className="mt-0.5 text-on-surface" />
        <div className="flex flex-col gap-0.5">
          <p className="text-title-sm text-on-surface">800 نقطة قيد الانتظار</p>
          <p className="text-body-sm text-on-surface-variant">يُتاح أولها بعد 18 يومًا</p>
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-card bg-surface-container-high p-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-body-sm text-on-surface-variant">ديسمبر</p>
          <p className="text-title-lg text-on-surface tabular-nums">800 نقطة</p>
          <p className="text-body-sm text-on-surface-variant">هدايا 200 · وصول مبكر 600</p>
        </div>
        <div className="flex h-24 items-end justify-between border-b border-outline-variant px-1">
          {MONTHS.map((month, index) => (
            <span
              key={month.name}
              className={cx(
                "block w-6 rounded-t-sm",
                index === MONTHS.length - 1 ? "bg-accent" : "bg-on-surface-variant/70"
              )}
              style={{ height: `${Math.round((month.points / MAX) * 100)}%` }}
            />
          ))}
        </div>
        <div className="flex justify-between text-body-sm text-on-surface-variant">
          <span>{MONTHS[0].name}</span>
          <span>{MONTHS[MONTHS.length - 1].name}</span>
        </div>
      </div>
    </div>
  </MockFrame>
);

export default EarningsMock;
