/* global Buffer, process */
import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { API_HOST, apiAnswer } from "./fixtures/api.js";

// The visual harness (docs/design/web-design-system.md §17; the checks are docs/design/page-inventory.md §5.0). Specs in
// tests/visual/ load a route in the four variants, guard the console and the network, check the page's structure, and
// save screenshots for review to VISUAL_SCREENS_DIR (default test-results/visual).

export const SCREENS_DIR = process.env.VISUAL_SCREENS_DIR || "test-results/visual";

/** The four variants every touched route is checked in (C4): phone and desktop, dark and light. */
export const VARIANTS = [
  { name: "390-dark", width: 390, height: 844, theme: "dark" },
  { name: "390-light", width: 390, height: 844, theme: "light" },
  { name: "1440-dark", width: 1440, height: 900, theme: "dark" },
  { name: "1440-light", width: 1440, height: 900, theme: "light" },
];

/**
 * Playwright context options for a variant: a touch phone below 600px, a desktop with a mouse above. (Reduced motion
 * is not here: with this Playwright and browser the context option doesn't reach the page, so preparePage emulates it.)
 */
export const contextOptions = ({ width, height, theme }) => {
  const phone = width < 600;
  return {
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
    colorScheme: theme,
  };
};

// Every image is this flat 40×60 grey PNG (2:3, like a cover). Not a 1×1 pixel: chosen from a srcset by width, a 1px
// image has a naturalWidth of 0 (1 / density), which NovelCover reads as a broken image once it is cached (Phase 1A).
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAACgAAAA8CAIAAACb22+3AAAANElEQVR42u3NMQkAAAwDsCqu/7MyxiAxkPRIxGKxWCwWi8VisVgsFovFYrFYLBaLxWLxp3iP1hZ1/MZHSAAAAABJRU5ErkJggg==",
  "base64"
);

/**
 * Serves every request that is not for the app itself: GET API calls from tests/visual/fixtures (anything else to the
 * API, or a GET without a fixture, gets a 501 and is listed in `unmocked`), images as a small grey PNG, and anything else is
 * aborted and listed in `blocked`. Nothing leaves the machine; the production API is never called.
 */
export const guardNetwork = async (page, baseURL) => {
  const log = { unmocked: [], blocked: [] };
  const appOrigin = new URL(baseURL).origin;
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === appOrigin || url.protocol === "data:") return route.continue();
    const label = `${request.method()} ${url.host}${url.pathname}${url.search}`;
    const unmocked = () => {
      log.unmocked.push(label);
      return route.fulfill({ status: 501, contentType: "application/json", body: '{"error":"visual: no fixture"}' });
    };
    if (url.host === API_HOST) {
      const answer = apiAnswer(request.method(), url);
      if (!answer) return unmocked();
      return route.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify(answer.body) });
    }
    if (request.resourceType() === "image") return route.fulfill({ status: 200, contentType: "image/png", body: PIXEL });
    if (["fetch", "xhr", "eventsource", "websocket"].includes(request.resourceType())) return unmocked();
    log.blocked.push(label);
    return route.abort("blockedbyclient");
  });
  return log;
};

/** Collects console errors and uncaught page errors (C5). */
export const watchConsole = (page) => {
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console.error: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
};

/**
 * Prepares a page: theme switching previewed in this browser (localStorage sard-theme-preview = 1, so the emulated
 * colour scheme decides the theme), the Android banner dismissed (it is not what is under review), the network guarded
 * and the console watched; `reducedMotion: "reduce"` for the C11 run. Returns { errors, network }.
 */
export const preparePage = async (page, baseURL, { reducedMotion } = {}) => {
  if (reducedMotion) await page.emulateMedia({ reducedMotion });
  await page.addInitScript(() => {
    try {
      localStorage.setItem("sard-theme-preview", "1");
      localStorage.setItem("sard-android-production-banner-closed-at", String(Date.now()));
    } catch {
      // Storage unavailable: the page stays dark, and the theme assertion says so.
    }
  });
  const errors = watchConsole(page);
  const network = await guardNetwork(page, baseURL);
  return { errors, network };
};

/** Fails on console errors, page errors, unmocked API calls or blocked requests (C5). */
export const expectClean = ({ errors, network }) => {
  expect(errors, "console errors / page errors").toEqual([]);
  expect(network.unmocked, "API calls without a fixture").toEqual([]);
  expect(network.blocked, "requests blocked by the guard").toEqual([]);
};

/** Waits for the network, the fonts, and every image (lazy ones are loaded now, so a full-page shot shows them). */
export const settle = async (page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const image of document.querySelectorAll('img[loading="lazy"]')) image.loading = "eager";
    const loaded = (image) =>
      new Promise((resolve) => {
        if (image.complete) return resolve();
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
        setTimeout(resolve, 5000);
      });
    await Promise.all([...document.images].map(loaded));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.waitForTimeout(300);
};

/**
 * Paints the sections that skip rendering until they come near the viewport (content-visibility: auto, the home's
 * lower blocks), so a full-page screenshot shows them. Call it before settle(). A person scrolling sees them anyway.
 */
export const revealDeferred = (page) => page.addStyleTag({ content: "* { content-visibility: visible !important; }" });

/** Resolves when the element's (and its descendants') transitions and animations have finished. */
export const animationsDone = (locator) =>
  locator.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => null)))
  );

/** <html> is RTL and Arabic, and shows the expected theme. */
export const expectDocument = async (page, theme) => {
  const html = page.locator("html");
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(html).toHaveAttribute("lang", "ar");
  if (theme) await expect(html).toHaveAttribute("data-theme", theme);
};

/** Nothing wider than the screen (C4): scrollWidth <= innerWidth. */
export const expectNoHorizontalScroll = async (page) => {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, "horizontal scroll").toBeLessThanOrEqual(innerWidth);
};

/** Exactly one h1, inside <main> (C7). Returns its text. */
export const expectOneH1 = async (page) => {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main h1")).toHaveCount(1);
  return (await page.locator("h1").textContent()).trim();
};

/** Every visible link is a real <a href> to somewhere (C8): no empty, "#" or javascript: hrefs. */
export const badLinks = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("a")]
      .filter((a) => a.getClientRects().length > 0 && !a.closest("dialog:not([open])"))
      .filter((a) => {
        const href = a.getAttribute("href");
        return !href || href === "#" || /^\s*javascript:/i.test(href);
      })
      .map((a) => a.outerHTML.slice(0, 160))
  );

/**
 * Interactive elements whose touch target is smaller than `min` (C12): the element's own box, grown by a hit-target
 * pseudo-element, or the <label> it sits in (checkboxes, radios, the search field). Hidden elements are skipped.
 */
export const smallTargets = (page, { min = 44, root = "body" } = {}) =>
  page.evaluate(
    ({ min, root }) => {
      const SELECTOR = [
        "a[href]",
        "button",
        "input:not([type=hidden])",
        "select",
        "textarea",
        "summary",
        '[role="button"]',
        '[role="tab"]',
        '[role="radio"]',
        '[role="switch"]',
        '[role="menuitem"]',
        '[role="checkbox"]',
        '[tabindex]:not([tabindex="-1"])',
      ].join(",");
      const shown = (element) => {
        if (element.getClientRects().length === 0) return false;
        if (getComputedStyle(element).visibility === "hidden") return false;
        return !element.closest("[inert], dialog:not([open]), [popover]:not(:popover-open)");
      };
      const size = (element) => {
        const box = element.getBoundingClientRect();
        let width = box.width;
        let height = box.height;
        const before = getComputedStyle(element, "::before");
        if (before.content !== "none" && before.position === "absolute") {
          width = Math.max(width, parseFloat(before.width) || 0);
          height = Math.max(height, parseFloat(before.height) || 0);
        }
        const label = element.closest("label");
        if (label) {
          const area = label.getBoundingClientRect();
          width = Math.max(width, area.width);
          height = Math.max(height, area.height);
        }
        return { width, height };
      };
      const describe = (element) => {
        const name = element.getAttribute("aria-label") || element.textContent.trim().slice(0, 40);
        return `${element.tagName.toLowerCase()}${element.getAttribute("role") ? `[role=${element.getAttribute("role")}]` : ""} «${name}»`;
      };
      const scope = document.querySelector(root) ?? document.body;
      return [...scope.querySelectorAll(SELECTOR)]
        .filter(shown)
        .map((element) => ({ element, ...size(element) }))
        .filter(({ width, height }) => width < min - 0.5 || height < min - 0.5)
        .map(({ element, width, height }) => `${describe(element)}: ${Math.round(width)}×${Math.round(height)}`);
    },
    { min, root }
  );

/**
 * Saves a screenshot as <SCREENS_DIR>/<name>.png and returns the path: the full page by default, the viewport with
 * fullPage: false, or the area around `locator` (with `margin` px around it, so popovers next to it show whole).
 */
export const screenshot = async (page, name, { fullPage = true, locator, margin = 0 } = {}) => {
  mkdirSync(SCREENS_DIR, { recursive: true });
  const path = `${SCREENS_DIR}/${name}.png`;
  if (locator) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    const viewport = page.viewportSize();
    const x = Math.max(0, box.x - margin);
    const y = Math.max(0, box.y - margin);
    const clip = {
      x,
      y,
      width: Math.min(viewport.width, box.x + box.width + margin) - x,
      height: Math.min(viewport.height, box.y + box.height + margin) - y,
    };
    await page.screenshot({ path, clip, animations: "disabled" });
  } else {
    await page.screenshot({ path, fullPage, animations: "disabled" });
  }
  return path;
};

/** The element that has focus, described for assertions: its role, accessible-ish name and id. */
export const focused = (page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    return {
      tag: element.tagName.toLowerCase(),
      role: element.getAttribute("role"),
      name: (element.getAttribute("aria-label") || element.textContent || "").trim(),
      inDialog: Boolean(element.closest("dialog[open]")),
      inMenu: Boolean(element.closest('[role="menu"]')),
    };
  });
