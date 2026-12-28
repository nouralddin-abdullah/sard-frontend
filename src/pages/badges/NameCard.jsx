import Avatar from "../../ui/Avatar";
import Card from "../../ui/Card";
import MemberName from "../../ui/MemberName";

/** Her name as others see it, with a badge beside it: `line` over or under it says what this is, `action` stands at the end. */
const NameCard = ({ me, badge, above, below, action }) => {
  const name = me.displayName?.trim() || me.userName;
  return (
    <Card className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Avatar src={me.profilePhoto} name={name} size={48} decorative frame={me.frame} />
      <div className="flex min-w-0 flex-1 basis-32 flex-col items-start">
        {above && <p className="text-body-sm text-on-surface-variant">{above}</p>}
        <MemberName name={name} badge={badge} className="max-w-full text-title-md text-on-surface" />
        {below && <p className="text-body-sm text-on-surface-variant">{below}</p>}
      </div>
      {action}
    </Card>
  );
};

export default NameCard;
