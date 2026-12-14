import { useEffect } from "react";
import Cookies from "js-cookie";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { TOKEN_KEY } from "../../constants/token-key";
import Container from "../../ui/Container";
import Skeleton from "../../ui/Skeleton";
import SkeletonRegion from "../../ui/SkeletonRegion";
import { rememberReturnPath } from "../../utils/return-path";

/**
 * The studio's pages for a signed-in member only. With the session cookie the page shows at once (the check is the
 * cookie, read synchronously: no flash). Without it the page's shape waits as a skeleton («جارٍ التحقق من تسجيل
 * الدخول…» for screen readers) while she is sent to /login, which brings her back here after she signs in (for the
 * pages return-path.js allows).
 */
const ProtectedRoute = ({ children }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const signedIn = Boolean(Cookies.get(TOKEN_KEY));

  useEffect(() => {
    if (signedIn) return;
    rememberReturnPath(pathname);
    navigate("/login", { replace: true });
  }, [signedIn, pathname, navigate]);

  if (signedIn) return children;

  return (
    <Container width="content" className="pt-6 lg:pt-8">
      <SkeletonRegion label={t("studio.checkingSession")} className="flex flex-col gap-6">
        <Skeleton variant="text" className="w-56 text-headline-sm lg:text-headline-md" />
        <Skeleton variant="text" lines={2} className="max-w-120 text-body-lg" />
        <span className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
          <Skeleton variant="cover" className="mx-auto w-36 lg:w-full" />
          <span className="flex flex-col gap-5">
            <Skeleton className="h-14 rounded-input" />
            <Skeleton className="h-30 rounded-input" />
          </span>
        </span>
      </SkeletonRegion>
    </Container>
  );
};

export default ProtectedRoute;
