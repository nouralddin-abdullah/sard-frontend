import { useContext } from "react";
import Anchor from "../Anchor";
import Avatar from "../Avatar";
import MemberName from "../MemberName";
import { MenuContext } from "../menu-context";
import { profilePath } from "./nav";

/**
 * The account menu's first row (docs/design/web-design-system.md §11.3): avatar 40, the display name with her badge and
 * the @user name (isolated, so the Latin name keeps its order in RTL), a link to the member's profile.
 */
const AccountMenuHeader = ({ userName, name, photo, badge, frame }) => {
  const menu = useContext(MenuContext);
  return (
    <Anchor
      href={profilePath(userName)}
      role="menuitem"
      tabIndex={menu?.sheet ? 0 : -1}
      onClick={() => menu?.close({ restoreFocus: false })}
      className="relative flex min-h-16 w-full items-center gap-3 px-4 py-2 text-start text-on-surface state-layer focus-visible:-outline-offset-2"
    >
      <Avatar src={photo} name={name} size={40} decorative frame={frame} />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <MemberName name={name} badge={badge} className="max-w-full text-title-sm" />
        <span className="max-w-full truncate text-body-sm text-on-surface-variant">
          <bdi>@{userName}</bdi>
        </span>
      </span>
    </Anchor>
  );
};

export default AccountMenuHeader;
