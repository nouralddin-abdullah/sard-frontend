import { useTranslation } from "react-i18next";
import { cx } from "../../utils/cx";
import Anchor from "../Anchor";
import Avatar from "../Avatar";
import MemberName from "../MemberName";
import Pill from "../Pill";

/**
 * The author of a novel (docs/design/web-design-system.md §11.8): a 24 avatar and the name (body-sm, on-surface) as a
 * link to /profile/:username, with the badge they wear beside it (`worn`), their `frame` round the picture, and an optional «الكاتب» pill (`badge`). Inside
 * another link (a row, a tile), leave out `username` and it renders as plain text, never a nested link.
 */
const AuthorLine = ({ name, username, avatarUrl, worn, frame, badge = false, className }) => {
  const { t } = useTranslation();
  const content = (
    <>
      <Avatar src={avatarUrl} name={name} size={24} decorative frame={frame} />
      <MemberName name={name} badge={worn} className="text-body-sm text-on-surface" />
    </>
  );
  return (
    <span className={cx("inline-flex min-w-0 items-center gap-2", className)}>
      {username ? (
        <Anchor
          href={`/profile/${encodeURIComponent(username)}`}
          className="relative inline-flex min-w-0 items-center gap-2 rounded-full hit-target hover:underline"
        >
          {content}
        </Anchor>
      ) : (
        <span className="inline-flex min-w-0 items-center gap-2">{content}</span>
      )}
      {badge && <Pill>{t("ui.novel.author")}</Pill>}
    </span>
  );
};

export default AuthorLine;
