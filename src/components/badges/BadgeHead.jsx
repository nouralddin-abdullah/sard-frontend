import BadgePicture from "../../ui/BadgePicture";
import { cx } from "../../utils/cx";

/**
 * The top of a badge's sheet: its picture, large, its name, its level, and lines about it ({ text, quiet, small }). The
 * name is the sheet's title too (hidden there, as it stands here), so it isn't read twice.
 */
const BadgeHead = ({ image, name, earned = true, level, lines }) => (
  <div className="flex flex-col items-center text-center">
    <BadgePicture src={image} earned={earned} loading="eager" className="w-52 max-w-[70%]" />
    <p aria-hidden="true" className="mt-2 text-headline-sm break-words text-on-surface">
      {name}
    </p>
    {level && <p className="text-body-md text-on-surface-variant">{level}</p>}
    <div className="mt-2 flex flex-col">
      {lines.filter((line) => line.text).map(({ text, quiet = false, small = false }) => (
        <p key={text} className={cx("break-words", small ? "text-body-sm" : "text-body-lg", quiet ? "text-on-surface-variant" : "text-on-surface")}>
          {text}
        </p>
      ))}
    </div>
  </div>
);

export default BadgeHead;
