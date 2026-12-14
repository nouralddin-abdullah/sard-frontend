import { useState } from "react";
import { LogIn } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../../ui/Button";
import Icon from "../../ui/Icon";
import Sheet from "../../ui/Sheet";
import { rememberReturnPath } from "../../utils/return-path";

/**
 * Asks a guest to sign in before an action that needs an account (docs/design/page-inventory.md §2: the Sheet-based
 * version with the old props). A bottom sheet on phones, a small dialog from 768: why («لإضافة الرواية…، سجّل الدخول…»),
 * then «إنشاء حساب جديد» and «تسجيل الدخول» as real links (the old modal sent sign-up to /signup, which doesn't exist).
 *
 * Nothing is rendered until it first opens (pages render it closed, some inside text), then it stays, so it can close
 * with its animation and give focus back.
 *
 * `returnTo` (a path utils/return-path allows): signing in or up from the sheet brings her back there afterwards (by
 * e-mail or Google), instead of the home page.
 *
 *   <AuthRequiredModal isOpen={open} onClose={() => setOpen(false)} action="لإضافة الرواية إلى قائمة القراءة" />
 */
const AuthRequiredModal = ({ isOpen, onClose, action, returnTo }) => {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(Boolean(isOpen));
  if (isOpen && !opened) setOpened(true);
  if (!opened) return null;
  const leave = () => {
    if (returnTo) rememberReturnPath(returnTo);
    onClose?.();
  };
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={t("authRequired.title")}
      size="sm"
      footer={
        <>
          <Button href="/register" variant="outlined" onClick={leave}>
            {t("authRequired.register")}
          </Button>
          <Button href="/login" onClick={leave}>
            {t("authRequired.signIn")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center py-2 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
          <Icon icon={LogIn} size={28} mirror className="text-on-surface-variant" />
        </span>
        <p className="mt-4 max-w-80 text-body-lg text-on-surface">
          {t("authRequired.body", { action: action || t("authRequired.defaultAction") })}
        </p>
        <p className="mt-1 max-w-80 text-body-sm text-on-surface-variant">{t("authRequired.note")}</p>
      </div>
    </Sheet>
  );
};

export default AuthRequiredModal;
