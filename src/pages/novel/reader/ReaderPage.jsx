import "../../../locale/reader";
// The reading fonts (docs/design/web-design-system.md §5.2): Noto Naskh Arabic (the default) and Amiri, regular and
// bold, Arabic and Latin subsets only; Tajawal is the site's own. Fontsource declares them with font-display: swap and
// unicode-range, so a page downloads only the faces and subsets its text uses. Naskh 400 (Arabic and Latin) is preloaded
// from the HTML on this route (src/early/early.js) and again by ReaderMeta when the reader opens from another page; the
// bold face is not (preloading it cost the first paragraph 0.3 s: vite.config.js READER_FONTS).
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "@fontsource/noto-naskh-arabic/latin-400.css";
import "@fontsource/noto-naskh-arabic/arabic-700.css";
import "@fontsource/noto-naskh-arabic/latin-700.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/latin-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/amiri/latin-700.css";
import { useEffect, useMemo, useRef } from "react";
import "./reader.css";
import { useParams } from "react-router-dom";
import { useGetChapterById } from "../../../hooks/novel/useGetChapterById";
import { useGetNovelBySlug } from "../../../hooks/novel/useGetNovelBySlug";
import { useOldSlugRedirect } from "../../../hooks/novel/useOldSlugRedirect";
import { themeColorOf, useTheme } from "../../../ui/theme/useTheme";
import { customTokens } from "./reader-colors";
import { fontPixels, resolveTheme } from "./reader-settings";
import { isChapterId } from "./reader";
import ReaderView from "./ReaderView";
import { ChapterLoadError, ChapterNotFound, ReaderSkeleton } from "./ReaderStates";
import useReaderSettings from "./useReaderSettings";

const FONT_FAMILY = { naskh: "var(--font-reading)", tajawal: "var(--font-sans)", amiri: "var(--font-amiri)" };

const isMissing = (error) => error?.status === 404 || error?.status === 400;
// No connection: TanStack Query holds the request (networkMode "online") and sends it when the connection is back; until
// then it is pending with nothing to wait for on screen, so the reader says it is offline instead of loading forever.
const waitsForConnection = (query) => query.isPending && query.fetchStatus === "paused";

/**
 * The page colour behind everything while the reader is open: the root element's background (overscroll, the strip
 * behind the Android banner's corners) and the browser's theme-color. When the reader closes, the theme-color is the
 * site's theme's as it is then, not as it was when the chapter opened: the site theme can change while she reads (the
 * OS with «تلقائي», «المظهر» in another tab). `site` is the site's theme: a change sets the page colour again, since
 * the site's own repaint puts its theme-color over the reader's.
 */
const usePageColour = (rootRef, theme, custom, site) => {
  // After the paint (it reads the root's computed colour): neither is seen before the page is.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const html = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const background = html.style.backgroundColor;
    const surface = getComputedStyle(root).getPropertyValue("--surface").trim();
    if (surface) {
      html.style.backgroundColor = surface;
      meta?.setAttribute("content", surface);
    }
    return () => {
      html.style.backgroundColor = background;
      meta?.setAttribute("content", themeColorOf(useTheme.getState().resolved));
    };
  }, [rootRef, theme, custom?.page, custom?.ink, site]);
};

/**
 * The chapter reader (docs/design/page-inventory.md Phase 1C; design system §6 and §12 «Reader»). The novel by its slug
 * (a renamed novel's old slug goes to its current address, useOldSlugRedirect), then the chapter by the novel's id;
 * both usually started before this code ran (startChapterEarly). The root carries the page theme
 * (data-reader-theme: hers, or the site's; «مخصص» derives every token from her two colours) and the reading font,
 * size and line height as CSS variables, so the bars, the text, the sheets and the comments all follow them.
 */
const ReaderPage = () => {
  const { novelSlug, chapterId } = useParams();
  const [settings, updateSettings] = useReaderSettings();
  const siteTheme = useTheme((state) => state.resolved);
  const theme = resolveTheme(settings.theme, siteTheme);

  const novelQuery = useGetNovelBySlug(novelSlug);
  const novel = novelQuery.data;
  const novelMissing = isMissing(novelQuery.error);
  const renamed = useOldSlugRedirect({ slug: novelSlug, missing: novelMissing, chapterId });
  const validId = isChapterId(chapterId);
  const chapterQuery = useGetChapterById(validId ? novel?.id : null, chapterId);
  const chapter = chapterQuery.data;

  const style = useMemo(
    () => ({
      ...(theme === "custom" ? customTokens(settings.custom) : {}),
      "--reader-font": FONT_FAMILY[settings.font],
      "--reader-size": `${fontPixels(settings.font, settings.size)}px`,
      "--reader-leading": String(settings.lineHeight),
    }),
    [theme, settings.custom, settings.font, settings.size, settings.lineHeight]
  );

  const waiting = waitsForConnection(novelQuery) ? novelQuery : validId && novel && waitsForConnection(chapterQuery) ? chapterQuery : null;

  let content;
  if (waiting) {
    content = <ChapterLoadError offline onRetry={() => waiting.refetch()} retrying={false} novel={novel} novelSlug={novelSlug} />;
  } else if (novelQuery.isPending || renamed.checking || (validId && novel && chapterQuery.isPending)) {
    content = <ReaderSkeleton novelSlug={novelSlug} />;
  } else if (novelMissing || !validId || isMissing(chapterQuery.error)) {
    content = <ChapterNotFound novel={novel} />;
  } else if (novelQuery.error || chapterQuery.error || !novel || !chapter) {
    const failed = novelQuery.error ? novelQuery : chapterQuery;
    content = (
      <ChapterLoadError error={failed.error} onRetry={() => failed.refetch()} retrying={failed.isFetching} novel={novel} novelSlug={novelSlug} />
    );
  } else {
    content = (
      <ReaderView
        key={`${novel.id}/${String(chapter.id).toLowerCase()}`}
        novel={novel}
        chapter={chapter}
        chapterKey={["novel", novel.id, "chapter", chapterId]}
        settings={settings}
        onSettingsChange={updateSettings}
        theme={theme}
      />
    );
  }

  return (
    <ReaderRoot theme={theme} style={style} custom={theme === "custom" ? settings.custom : null} site={siteTheme}>
      {content}
    </ReaderRoot>
  );
};

/** The page theme's root: the whole viewport in the page colour, text in its ink, and the reading variables. */
const ReaderRoot = ({ theme, style, custom, site, children }) => {
  const ref = useRef(null);
  usePageColour(ref, theme, custom, site);
  return (
    <div
      ref={ref}
      data-reader-theme={theme}
      style={style}
      className="sard-reader-root relative min-h-dvh bg-surface text-on-surface"
    >
      {children}
    </div>
  );
};

export default ReaderPage;
