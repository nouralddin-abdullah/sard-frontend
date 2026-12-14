import { useTranslation } from "react-i18next";
import { LogIn } from "lucide-react";
import { rememberReturnPath } from "../../utils/return-path";
import Button from "../Button";
import Container from "../Container";
import EmptyState from "../EmptyState";

/**
 * A member page opened by a guest (docs/design/web-design-system.md §11.2, §11.12): the page's title as its h1, then the
 * sign-in empty state (the page's icon, why to sign in, «تسجيل الدخول»), instead of an error or a spinner. Signing in
 * comes back to this page (utils/return-path). The page makes no member requests meanwhile.
 *
 *   <GuestEmptyState path="/notifications" icon={Bell} title="الإشعارات" message="سجّل الدخول لترى إشعاراتك" … />
 */
const GuestEmptyState = ({ path, icon, title, message, description }) => {
  const { t } = useTranslation();
  return (
    <Container width="content" className="pt-6 lg:pt-8">
      <h1 className="text-headline-sm text-on-surface lg:text-headline-md">{title}</h1>
      <EmptyState
        icon={icon}
        title={message}
        description={description}
        action={
          <Button size="compact" icon={LogIn} mirror href="/login" onClick={() => rememberReturnPath(path)}>
            {t("ui.shell.signInLong")}
          </Button>
        }
      />
    </Container>
  );
};

export default GuestEmptyState;
