import { Component, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation } from "react-router-dom";
import { CircleAlert, RotateCw, WifiOff } from "lucide-react";
import Button from "../Button";
import Icon from "../Icon";

// Shown only while a page's code downloads (pages are lazy, see utils/routes), inside <main>: the shell stays on screen
// and only the page area waits. Navigations between pages keep the current page instead (React Router uses
// transitions). As tall as the screen, so the footer doesn't jump up and back.
const PageLoading = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh" aria-busy="true">
      <span className="sr-only">{t("ui.loading")}</span>
    </div>
  );
};

const PageError = () => {
  const { t } = useTranslation();
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  // The error state of docs/design/web-design-system.md §11.12: icon circle, title, hint and a tonal retry button.
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-4 py-10 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
        <Icon icon={offline ? WifiOff : CircleAlert} size={28} className="text-on-surface-variant" />
      </div>
      <div role="alert" className="mt-4 max-w-80">
        <p className="text-title-sm text-on-surface">تعذّر تحميل الصفحة</p>
        <p className="mt-1 text-body-sm text-on-surface-variant">تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.</p>
      </div>
      <Button variant="tonal" size="compact" icon={RotateCw} onClick={() => window.location.reload()} className="mt-4">
        {t("ui.retry")}
      </Button>
    </div>
  );
};

// A page that fails to load or render shows PageError instead of a blank page. Going to another page clears it,
// without remounting pages on ordinary navigations.
class PageErrorBoundary extends Component {
  state = { failed: false, failedPath: null };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props, state) {
    if (state.failed && state.failedPath !== null && props.pathname !== state.failedPath) {
      return { failed: false, failedPath: null };
    }
    return null;
  }

  componentDidCatch(error) {
    console.error("Page failed to load:", error);
    this.setState({ failedPath: this.props.pathname });
  }

  render() {
    return this.state.failed ? <PageError /> : this.props.children;
  }
}

/** The page area of every layout (docs/design/web-design-system.md §12): the error boundary and Suspense around the page. */
const PageOutlet = () => {
  const { pathname } = useLocation();
  return (
    <PageErrorBoundary pathname={pathname}>
      <Suspense fallback={<PageLoading />}>
        <Outlet />
      </Suspense>
    </PageErrorBoundary>
  );
};

export default PageOutlet;
