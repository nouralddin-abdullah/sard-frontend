import React, { Suspense } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { CircleAlert, RotateCw, WifiOff } from "lucide-react";
import routes from "../../utils/routes";

// Shown only while a page's code downloads (pages are lazy, see utils/routes). The page surface, so there is no flash;
// navigations between pages keep the current page on screen instead (React Router uses transitions).
const PageLoading = () => <div className="min-h-screen bg-surface" aria-busy="true" />;

// A page that fails to load or render shows this instead of a blank screen. Going to another page clears it, without
// remounting pages on ordinary navigations.
class PageErrorBoundary extends React.Component {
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
    if (!this.state.failed) return this.props.children;
    // The error state of docs/design/web-design-system.md §11.12: icon circle, title, hint and a tonal retry button.
    const Icon = typeof navigator !== "undefined" && navigator.onLine === false ? WifiOff : CircleAlert;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-surface-container-high">
          <Icon size={28} strokeWidth={1.55} aria-hidden="true" className="shrink-0 text-on-surface-variant" />
        </div>
        <div role="alert" className="mt-4 max-w-80">
          <p className="text-title-sm text-on-surface">تعذّر تحميل الصفحة</p>
          <p className="mt-1 text-body-sm text-on-surface-variant">تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.</p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="relative mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-surface-container-high px-5 text-label-lg text-on-surface state-layer"
        >
          <RotateCw size={20} strokeWidth={1.55} aria-hidden="true" className="shrink-0" />
          إعادة المحاولة
        </button>
      </div>
    );
  }
}

const AppRouter = () => {
  const { pathname } = useLocation();

  return (
    <PageErrorBoundary pathname={pathname}>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          {routes.map((route) => (
            <Route key={route.url} element={route.component} path={route.url} />
          ))}
        </Routes>
      </Suspense>
    </PageErrorBoundary>
  );
};

export default AppRouter;
