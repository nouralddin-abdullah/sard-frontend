import "./utils/polyfills";
import "./App.css";
import AndroidBetaBanner from "./components/common/AndroidBetaBanner";
import AppRouter from "./components/common/AppRouter";
import ScrollToTop from "./components/common/ScrollToTop";
import SkipLink from "./ui/layout/SkipLink";

function App() {
  // Arabic-only site: always right-to-left (index.html also sets lang="ar" dir="rtl").
  document.documentElement.lang = "ar";
  document.dir = "rtl";

  // The skip link comes first, ahead of the site banner, so it is the first stop for Tab (DS §10); the layouts
  // (header, page, footer, bottom nav) are under AppRouter.
  return (
    <>
      <ScrollToTop />
      <SkipLink />
      <AndroidBetaBanner />
      <AppRouter />
    </>
  );
}

export default App;
