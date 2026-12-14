import Avatar from "../../../ui/Avatar";
import GiftImage from "./GiftImage";

// Gifts from the catalogue as it is today (GET /api/gift: وردة 100، كتاب 500، تاج 1000 نقطة); the people are made up.
const GIFTS = [
  { name: "سلمى", gift: "crown", line: "أهدت تاجًا", points: "1,000 نقطة", message: "استمر! الفصل الأخير كان رائعًا" },
  { name: "يوسف", gift: "book", line: "أهدى كتابين", points: "1,000 نقطة" },
  { name: "مريم", gift: "rose", line: "أهدت 3 ورود", points: "300 نقطة" },
];

/** A novel's gifts as its page lists them: who sent what, its value in points, and a message when there is one. */
const GiftRowsMock = () => (
  <ul className="divide-y divide-outline-variant rounded-card bg-surface-container-high px-3">
    {GIFTS.map((row) => (
      <li key={row.name} className="flex flex-col gap-2 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={row.name} size={32} decorative />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-title-sm text-on-surface">{row.name}</p>
            <p className="text-body-sm text-on-surface-variant">{row.line}</p>
          </div>
          <span className="shrink-0 text-label-md text-on-surface tabular-nums">{row.points}</span>
          <GiftImage gift={row.gift} />
        </div>
        {row.message && (
          <p className="ms-11 rounded-card bg-surface-container-highest px-3 py-2 text-body-md text-on-surface">
            {row.message}
          </p>
        )}
      </li>
    ))}
  </ul>
);

export default GiftRowsMock;
