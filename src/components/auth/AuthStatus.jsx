import { useEffect, useRef } from "react";
import Icon from "../../ui/Icon";

/**
 * A sign-in page that says how something went (docs/design/page-inventory.md Phase 4: /auth/success, /auth/error, «تحقق
 * من بريدك», a link that expired): centered, a 64 circle with a 28 icon, the page's h1 (headline-sm), the text under
 * it, then the actions, full width. `focus`: the page turned into this state after she did something (a form sent), so
 * the heading takes focus and is read out; a page that opens in this state leaves focus where it is.
 */
const AuthStatus = ({ icon, title, children, actions, focus = false, role }) => {
  const heading = useRef(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);

  return (
    <div role={role} className="flex flex-col items-center text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={icon} size={28} className="text-on-surface-variant" />
      </span>
      <h1 ref={heading} tabIndex={-1} className="mt-6 text-headline-sm text-on-surface outline-hidden">
        {title}
      </h1>
      {children && (
        <div className="mt-2 flex w-full flex-col gap-3 text-body-md text-on-surface-variant">{children}</div>
      )}
      {actions && <div className="mt-8 flex w-full flex-col gap-2">{actions}</div>}
    </div>
  );
};

export default AuthStatus;
