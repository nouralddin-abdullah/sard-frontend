import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Smartphone, X } from "lucide-react";
import "./AndroidBetaBanner.css";
import {
  ANDROID_BETA_BANNER,
  ANDROID_PLAY_LINK_LABEL,
  ANDROID_PLAY_URL,
  isAndroidBetaPath,
} from "../../utils/android-beta";

// Closing the banner hides it for about 30 days: the time it was closed is kept in localStorage.
const DISMISSED_KEY = "sard-android-production-banner-closed-at";
const DISMISS_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether the reader closed the banner in the last 30 days. Storage can be unavailable (blocked, private mode). */
const closedRecently = () => {
  try {
    const closedAt = Number(localStorage.getItem(DISMISSED_KEY));
    const age = Date.now() - closedAt;
    return closedAt > 0 && age >= 0 && age < DISMISS_FOR_MS;
  } catch {
    return false;
  }
};

const rememberClosed = () => {
  try {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
  } catch {
    // Not remembered: it stays hidden until the page is loaded again.
  }
};

/**
 * The direct link to the Android app on Google Play, above every page but the legacy join page (/android). It is in the
 * page's first render, never added or removed by an effect after the page shows, and its height is fixed (index.css), so it
 * doesn't move the page; closing it (a click) is the only thing that does. Nothing inside it moves either: the text
 * fills a box of its own, so a web font arriving late only redraws the letters. It isn't a heading, and data-nosnippet
 * keeps its text out of search results. The page's own fixed boxes sit below it (their z-index is 40 and up). Colours
 * are the theme's tokens: a surface-container band with a monochrome pill (docs/design/web-design-system.md §3).
 */
const AndroidBetaBanner = () => {
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(closedRecently);

  if (closed || isAndroidBetaPath(pathname)) return null;

  const close = () => {
    rememberClosed();
    setClosed(true);
  };

  return (
    <aside
      id="site-banner"
      data-nosnippet=""
      aria-label={ANDROID_BETA_BANNER.label}
      className="android-beta-banner relative z-30 h-(--site-banner-height) border-b border-outline-variant bg-surface-container text-on-surface"
    >
      {/* On a phone the text takes two lines beside the button; from 640px it is one line in a centered 32rem. */}
      <div className="flex h-full items-center ps-3 pe-1 sm:px-14">
        <a
          href={ANDROID_PLAY_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={ANDROID_PLAY_LINK_LABEL}
          className="group flex h-full min-w-0 flex-1 items-center gap-3 rounded-badge sm:mx-auto sm:max-w-lg focus-visible:outline-offset-[-2px]"
        >
          <Smartphone
            size={20}
            strokeWidth={1.55}
            className="hidden shrink-0 text-on-surface-variant sm:block"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 line-clamp-2 text-body-sm text-balance sm:line-clamp-1 sm:text-body-md">
            {ANDROID_BETA_BANNER.text}
          </span>
          {/* A primary pill (monochrome; DS §11.5), with the 8% hover layer while the pointer is anywhere on the link. */}
          <span className="relative isolate inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full bg-primary px-3 text-label-md text-on-primary after:absolute after:inset-0 after:-z-10 after:rounded-full after:bg-current after:opacity-0 after:transition-opacity group-hover:after:opacity-[0.08]">
            {ANDROID_BETA_BANNER.button}
          </span>
        </a>
        <button
          type="button"
          onClick={close}
          aria-label={ANDROID_BETA_BANNER.close}
          className="relative ms-1 flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant state-layer hover:text-on-surface sm:absolute sm:end-2 sm:top-1/2 sm:-translate-y-1/2"
        >
          <X size={20} strokeWidth={1.55} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};

export default AndroidBetaBanner;
