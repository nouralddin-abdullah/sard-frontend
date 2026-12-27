import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../utils/cx";
import { badgeLabel } from "./name-badge";

const SIZES = { 20: "size-5", 28: "size-7" };

/**
 * The small badge a member wears beside her name (docs/design/web-design-system.md §11.17): 20 beside a list's name, 28
 * on the profile. Its place is there before the picture is, its name is its alternative text, and a picture that can't
 * load is left out. Nothing without a badge, so nothing while the server has them off.
 *
 * A name on one line has it through MemberName. `inline` is for a name that may wrap or stands in a sentence: the badge
 * then never starts a line without the end of the name (the word joiner before it).
 */
const NameBadge = ({ badge, size = 20, inline = false, className }) => {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(null);
  if (!badge?.image || failed === badge.image) return null;
  const picture = (
    <img
      src={badge.image}
      alt={badgeLabel(t, badge)}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(badge.image)}
      className={cx("max-w-none shrink-0 object-contain", SIZES[size] ?? SIZES[20], inline && "ms-1.5 inline-block align-middle", className)}
    />
  );
  return inline ? (
    <>
      {"\u2060"}
      {picture}
    </>
  ) : (
    picture
  );
};

export default NameBadge;
