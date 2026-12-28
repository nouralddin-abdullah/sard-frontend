# Sard web design system

Status: spec for the 2026-12 UI/UX refactor of www.sardnovels.com. Builders implement from this file and
`page-inventory.md` (same folder), which holds the routes, the phases and each phase's acceptance checks.

Source of truth for every value: the mobile app (`sard-app/lib/ui/core/theme/` and `sard-app/docs/design-system.md`).
The web copies the app's colours, type, radii, icons and components. It departs from the app only where the web needs
it. Each departure is marked **web:** and has a reason.

Sard is Arabic-only and RTL. Every example below assumes `<html lang="ar" dir="rtl">`.

---

## 1. Principles

1. **The story is the colour.** Surfaces are monochrome. Covers and author images bring the colour. The UI does not compete
   with them.
2. **One accent, for state only.** Logo blue `#1A88FC` marks "you are here", "unread", "selected" and "focused". It is never used for
   decoration, headings, buttons or marketing. A screen without state has no blue except the logo.
3. **Tone, not lines.** Areas are separated by a step in surface tone. A hairline is used only where the app uses one:
   header on scroll, bottom nav, tab row and list dividers.
4. **Type does the hierarchy.** Tajawal at 400/500/700/800. Rank, emphasis and "winner" are shown with weight and
   size, never with gold, green or purple. Success is shown with an icon and text.
5. **Reading first.** The chapter reader is the product. It has its own page themes, its own font (Noto Naskh Arabic)
   and nothing on screen that is not needed for reading.
6. **Real web, not a stretched phone.** The app's identity on mobile widths. On desktop: a real header, multi-column grids,
   hover states, keyboard paths and menus instead of sheets.
7. **Crawlable and honest.** Every link a person can follow is an `<a href>`. Every page has one `h1`. Failures show
   an error and a retry button. They are never shown as an empty list.

---

## 2. Theme: light, dark, system

### 2.1 Modes and default

| Mode | Stored value | Resolves to |
|---|---|---|
| فاتح | `light` | light |
| داكن | `dark` | dark |
| تلقائي | `system` | `prefers-color-scheme` |

- **Default: `system`.** A first visit follows the OS setting. If the OS gives no answer (`matchMedia` unsupported, or
  storage throws), the page resolves to **dark**.
  - *Why:* a website should honour the visitor's OS preference. Many web readers come from search on a light-mode desktop
    during the day. Dark is the fallback because it is the app's default and the site's current look.
- Storage key: `localStorage["sard-theme"]` = `light | dark | system`. A missing or unknown value means `system`.
- The resolved theme is written to `<html data-theme="light|dark">` and `style.colorScheme`. The
  `<meta name="theme-color">` is set to `#FFFFFF` or `#121212`.
- The reader's page theme is separate (section 6). It is set on the reader root with `data-reader-theme`.

### 2.2 Rollout flag

Light mode reached every visitor in Phase 7, once every route was migrated (D2).

- `VITE_THEME_SWITCHING=1` in the committed `.env` turns switching on for everyone (`0` until Phase 7). It is the rollback
  lever: `0` puts every visitor back on the dark site without a code change. A build environment variable of the same
  name (the Cloudflare Pages project's settings) wins over `.env`, so that must not hold `0`.
- `localStorage["sard-theme-preview"] = "1"` turns switching on for one browser while the flag is `0`. Builders, the owner
  and Playwright used it before Phase 7; the visual harness still sets it.
- While switching is off, the page is always `data-theme="dark"` and no theme control is shown.
- Until Phase 7, each route not yet rewritten carried `legacy: true` in `src/utils/routes.jsx` and was forced dark while it
  was mounted (`useForcedTheme`), with the old base styles scoped to it. Phase 7 removed the forcing, the hook and those
  styles: every page follows the theme.

### 2.3 No-flash script (`index.html`)

Put this in `<head>` right after the charset/viewport metas and the `theme-color` meta. It must run before any stylesheet link
that Vite injects.

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="dark light" />
<meta name="theme-color" content="#121212" />
<script>
  (function () {
    var d = document.documentElement, t = "dark";
    try {
      var on = "%VITE_THEME_SWITCHING%" === "1" || localStorage.getItem("sard-theme-preview") === "1";
      if (on) {
        var m = localStorage.getItem("sard-theme");
        if (m !== "light" && m !== "dark") m = "system";
        t = m === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : m;
      }
    } catch (e) {}
    d.setAttribute("data-theme", t);
    d.style.colorScheme = t;
    var c = document.querySelector('meta[name="theme-color"]');
    if (c) c.setAttribute("content", t === "light" ? "#FFFFFF" : "#121212");
  })();
</script>
```

- Vite replaces `%VITE_X%` in `index.html` and leaves an undefined variable as it is. The `.env` value keeps the output
  clean.
- Don't add a CSP that blocks inline scripts without hashing this one. There is no CSP today.

### 2.4 Theme store (`src/ui/theme/`)

The theme store is a Zustand store `useTheme()` that holds `{ mode, resolved, enabled, setMode(mode) }`.

- `setMode` writes localStorage in a try/catch, then sets `data-theme`, `colorScheme` and the theme-color meta.
- For one frame it sets `data-theme-switching` on `<html>`, so nothing animates during the switch.
- It listens to `matchMedia("(prefers-color-scheme: light)")` while `mode === "system"`.
- It listens to the `storage` event to sync tabs.
- `ThemeControl` is a segmented control (§9.4) with فاتح / داكن / تلقائي. It renders nothing when `enabled` is false.
  It appears in:
  - the account menu,
  - the site footer, so guests can use it too,
  - the settings page.
- For guests, a `sun-moon` icon button in the header opens the same three choices as a menu.
- Sonner's `theme` prop follows `resolved`.

---

## 3. Colour

### 3.1 Tokens

These are the app's values, with three web changes in light mode marked **web:**. Every pair a token is used for was checked
against WCAG AA. The figures are in §3.3.

| Token (CSS var / Tailwind name) | Dark | Light | Used for |
|---|---|---|---|
| `surface` | `#121212` | `#FFFFFF` | Page background, header, bottom nav |
| `surface-container-lowest` | `#0D0D0D` | `#FFFFFF` | Rare: a well below the page |
| `surface-container-low` | `#171717` | `#FAFAFA` | Sheets, dialogs, menus, footer |
| `surface-container` | `#1C1C1C` | `#F4F4F5` | Cards, panels, end-of-chapter card |
| `surface-container-high` | `#242424` | `#EDEDEE` | Tonal buttons, chips, inputs, search, current row |
| `surface-container-highest` | `#2E2E2E` | `#E4E4E7` | Skeletons, placeholders, avatar fallback |
| `on-surface` | `#F5F5F5` | `#121212` | Text, icons, filled stars |
| `on-surface-variant` | `#A1A1A1` | `#5F5F63` | Secondary text, inactive icons |
| `outline` | `#6E6E6E` | `#A1A1A6` | Outlined/circle button borders, empty stars, sheet handle, quote bar, placeholder mark |
| `outline-strong` **web:** | `#6E6E6E` | `#808086` | Borders of checkbox, radio, switch and focused text fields (light `outline` is 2.57:1, which fails 3:1) |
| `outline-variant` | `#262626` | `#EBEBEC` | Hairlines and dividers |
| `primary` | `#F5F5F5` | `#121212` | Primary button fill, selected chip, selected segment |
| `on-primary` | `#121212` | `#FFFFFF` | Text on `primary` |
| `error` | `#F2555A` | **web:** `#C4262D` (app `#D92D34`) | Error text, destructive text, error border |
| `on-error` | `#121212` | `#FFFFFF` | Text on a filled destructive button |
| `error-container` | `#3A1C1D` | `#FDECEC` | Error banner background |
| `on-error-container` | `#FFDADB` | `#8C1D21` | Text in error banner |
| `inverse-surface` | `#F5F5F5` | `#121212` | Toasts, tooltips, count badges |
| `on-inverse-surface` | `#121212` | `#FFFFFF` | Text on the above |
| `accent` | `#1A88FC` | `#1A88FC` | Logo, active nav, tab indicator, unread dot, focus ring, checkbox/switch on, progress |
| `accent-text` | `#4DA3FD` | **web:** `#0A66C2` (app `#0B6FD6`) | Text links that must look like links, «تقرأ الآن», «جديد» |
| `accent-container` | `#11263D` | `#E6F1FE` | Text selection, «جديد» pill background |
| `on-accent` | `#FFFFFF` | `#FFFFFF` | The check mark on a checked box, the switch thumb |
| `field` **web:** | `#242424` (= `surface-container-high`) | `#E4E4E7` (= `surface-container-highest`) | The fill of text fields, text areas, selects and search fields (D19). The reader's page themes keep their own `surface-container-high` |
| `panel` **web:** | `#171717` (= `surface-container-low`) | `#F4F4F5` (= `surface-container`) | The panel the sign-in pages sit in from 768 (D19) |

Derived values are not tokens. Use opacity modifiers at the point of use, so they also follow the reader themes:

| Derived value | How to write it |
|---|---|
| Cover and avatar frame | `on-surface` at 6% (`ring-on-surface/6`, or the `image-frame` utility) |
| Hover state layer | `currentColor` at 8% (the `state-layer` utility) |
| Pressed state layer | `currentColor` at 12% |
| Disabled fill | `bg-on-surface/12` |
| Disabled label | `text-on-surface/38` |
| Scrim | `--scrim`: `rgb(0 0 0 / .6)` dark, `rgb(0 0 0 / .4)` light |

**Why `field` and `panel` (D19, Phase 7):** light mode's tone steps are smaller than dark mode's (one step on a card is
1.06:1 against 1.10:1 in dark) and wash out on a bright screen, so a field one step above a card (`surface-container-high` on `surface-container`, 1.06:1) and the
sign-in panel on the page (`surface-container-low` on `surface`, 1.04:1) all but disappeared. In light, a field is one
step darker (`#E4E4E7`: 1.15:1 on a card, as visible as the app's own fields on its page) and the panel one step up
(`#F4F4F5`, like every card). Dark keeps its values. Still tone, not lines (§1).

**Why the three web changes:**

- In light mode the app's `accent-text` and `error` reach only 4.2–4.5:1 on `surface-container` and
  `surface-container-high`. Web pages put links and errors inside cards much more often than the app does.
- The darker values look the same at a glance and pass everywhere.
- `outline-strong` exists because form-control borders need 3:1. The app's light `outline` is fine for decoration but not for
  controls.
- The open decision is whether to port these back to the app (D4).

### 3.2 Rules

- **Accent only for state.** Allowed uses:
  - the logo,
  - the active nav item's icon and bar,
  - the selected tab's indicator,
  - the unread dot,
  - the focus ring,
  - checked checkbox and switch,
  - progress bars,
  - the current chapter bar,
  - «جديد» and «تقرأ الآن»,
  - `accent-text` links where a link must look like one (see links below).
- **Never put text on an `accent` fill.** White on `#1A88FC` is 3.52:1. The app icon and favicon are graphics, so they are allowed.
- **Links:**
  - Body-text links inside prose (legal, help, synopsis links) use `text-accent-text` and are underlined on hover.
  - Navigation links, card titles and author names are `on-surface`. They are links because of their place on the page, not their colour.
- **No other hues.** No gold, silver or bronze ranks, no green success, no purple badges, no red notification
  counts. Count badges are inverted (`inverse-surface`). Rank 1–3 is shown by type weight. Success is an icon (`circle-check`) plus text.
- **Error is for errors.** Field errors, failed actions and destructive actions use the error colours. Status
  such as «متوقفة» is not an error and uses a neutral pill.
- **Avoid these pairs:**
  - Secondary text on `surface-container-highest` (sepia reader 4.21:1). `surface-container-highest` is for skeletons
    and placeholders.
  - Accent indicators on `surface-container-highest` in light mode (2.77:1).

### 3.3 Contrast (computed, WCAG 2.x)

| Pair | Dark | Light |
|---|---|---|
| `on-surface` on surface … highest | 17.2 … 12.5 | 18.7 … 14.8 |
| `on-surface-variant` on surface … highest | 7.25 … 5.26 | 6.36 … 5.01 |
| `accent-text` on surface … high | 7.11 … 5.89 | 5.69 … 4.86 |
| `error` on surface … high | 5.55 … 4.60 | 5.73 … 4.90 |
| `outline-strong` vs surface … high (3:1 needed) | 3.67 … 3.04 | 3.93 … 3.36 |
| `accent` as indicator or focus ring vs surface / container | 5.33 / 4.85 | 3.52 / 3.20 |
| `on-error` on `error` (destructive confirm) | 5.55 | 5.73 |
| `accent-text` on `accent-container` | 5.83 | 4.98 |
| `field` vs `surface` / `surface-container` / `panel` (tone, no minimum) | 1.21 / 1.10 / 1.16 | 1.27 / 1.15 / 1.15 |
| `on-surface-variant` (a field's label) / `outline-strong` (its focus ring) on `field` | 6.01 / 3.04 | 5.01 / 3.09 |

---

## 4. The CSS (paste-ready)

Create `src/styles/theme.css` and import it in `src/index.css` straight after `@import "tailwindcss";`. It was
additive while legacy pages remained; Phase 7 reset Tailwind's default palette (`--color-*: initial`), so the tokens are the
only colours, and added `field` and `panel` (D19). The block below is the file as of Phase 7, in short where noted.

```css
/* ==========================================================================
   src/styles/theme.css: Sard web tokens, Tailwind mapping, base, utilities.
   Values mirror sard-app lib/ui/core/theme/sard_colors.dart; "web:" marks the
   three light-mode departures (docs/design/web-design-system.md §3).
   ========================================================================== */

/* 1. Variants -------------------------------------------------------------
   Tokens already switch with the theme; `dark:` is for the rare page-level
   exception (never inside the reader, whose themes are independent).        */
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

/* 2. Raw tokens: dark is the base, so no-JS and unknown states are dark.     */
:root,
[data-theme="dark"] {
  color-scheme: dark;
  --surface: #121212;
  --surface-container-lowest: #0D0D0D;
  --surface-container-low: #171717;
  --surface-container: #1C1C1C;
  --surface-container-high: #242424;
  --surface-container-highest: #2E2E2E;
  --on-surface: #F5F5F5;
  --on-surface-variant: #A1A1A1;
  --outline: #6E6E6E;
  --outline-strong: #6E6E6E;            /* web: control borders (= outline in dark) */
  --outline-variant: #262626;
  --field: #242424;                     /* web: filled fields (= surface-container-high), D19 */
  --panel: #171717;                     /* web: the sign-in panel (= surface-container-low), D19 */
  --primary: #F5F5F5;
  --on-primary: #121212;
  --error: #F2555A;
  --on-error: #121212;
  --error-container: #3A1C1D;
  --on-error-container: #FFDADB;
  --inverse-surface: #F5F5F5;
  --on-inverse-surface: #121212;
  --accent: #1A88FC;
  --accent-text: #4DA3FD;
  --accent-container: #11263D;
  --on-accent: #FFFFFF;
  --scrim: rgb(0 0 0 / 0.6);
  --floating-shadow: 0 8px 24px rgb(0 0 0 / 0.45);
}

[data-theme="light"] {
  color-scheme: light;
  --surface: #FFFFFF;
  --surface-container-lowest: #FFFFFF;
  --surface-container-low: #FAFAFA;
  --surface-container: #F4F4F5;
  --surface-container-high: #EDEDEE;
  --surface-container-highest: #E4E4E7;
  --on-surface: #121212;
  --on-surface-variant: #5F5F63;
  --outline: #A1A1A6;
  --outline-strong: #808086;            /* web: 3:1 on every light surface */
  --outline-variant: #EBEBEC;
  --field: #E4E4E7;                     /* web: one step darker than high, D19 */
  --panel: #F4F4F5;                     /* web: one step up from low, D19 */
  --primary: #121212;
  --on-primary: #FFFFFF;
  --error: #C4262D;                     /* web: app #D92D34 */
  --on-error: #FFFFFF;
  --error-container: #FDECEC;
  --on-error-container: #8C1D21;
  --inverse-surface: #121212;
  --on-inverse-surface: #FFFFFF;
  --accent: #1A88FC;
  --accent-text: #0A66C2;               /* web: app #0B6FD6 */
  --accent-container: #E6F1FE;
  --on-accent: #FFFFFF;
  --scrim: rgb(0 0 0 / 0.4);
  --floating-shadow: 0 4px 16px rgb(0 0 0 / 0.08), 0 1px 3px rgb(0 0 0 / 0.06);
}

/* 3. Reader page themes: on the reader root only (§6). Tones are the app's
   lerp(page, ink, t): low .03, container .06, high .09, highest .13,
   outline .45, outline-variant .12, on-surface-variant .7 (sepia .85).      */
[data-reader-theme] {
  background-color: var(--surface);
  color: var(--on-surface);
  --field: var(--surface-container-high);  /* each page theme's own (custom included) */
}
[data-reader-theme="light"] {
  color-scheme: light;
  --surface: #FFFFFF;
  --surface-container-lowest: #FFFFFF;
  --surface-container-low: #F8F8F8;
  --surface-container: #F1F1F1;
  --surface-container-high: #EBEBEB;
  --surface-container-highest: #E2E2E2;
  --on-surface: #1D1D1D;
  --on-surface-variant: #616161;
  --outline: #999999;
  --outline-strong: #808086;
  --outline-variant: #E4E4E4;
  --primary: #1D1D1D;
  --on-primary: #FFFFFF;
  --inverse-surface: #1D1D1D;
  --on-inverse-surface: #FFFFFF;
  --error: #C4262D;
  --on-error: #FFFFFF;
  --error-container: #FDECEC;
  --on-error-container: #8C1D21;
  --accent-text: #0A66C2;
  --accent-container: #E6F1FE;
  --scrim: rgb(0 0 0 / 0.4);
  --floating-shadow: 0 4px 16px rgb(0 0 0 / 0.08), 0 1px 3px rgb(0 0 0 / 0.06);
}
[data-reader-theme="sepia"] {
  color-scheme: light;
  --surface: #F4ECD8;
  --surface-container-lowest: #F4ECD8;
  --surface-container-low: #EFE7D3;
  --surface-container: #EBE2CE;
  --surface-container-high: #E6DDC9;
  --surface-container-highest: #E0D6C3;
  --on-surface: #5B4636;
  --on-surface-variant: #725F4E;
  --outline: #AFA18F;
  --outline-strong: #897867;            /* web: lerp .7, 3.5:1 on the page */
  --outline-variant: #E2D8C5;
  --primary: #5B4636;
  --on-primary: #F4ECD8;
  --inverse-surface: #5B4636;
  --on-inverse-surface: #F4ECD8;
  --error: #C4262D;
  --on-error: #FFFFFF;
  --error-container: #FDECEC;
  --on-error-container: #8C1D21;
  --accent-text: #0A66C2;               /* app #0B6FD6 is 4.19:1 on sepia */
  --accent-container: #E6F1FE;
  --scrim: rgb(0 0 0 / 0.4);
  --floating-shadow: 0 4px 16px rgb(60 40 20 / 0.10), 0 1px 3px rgb(60 40 20 / 0.08);
}
[data-reader-theme="dark"] {
  color-scheme: dark;
  --surface: #1B1B1B;
  --surface-container-lowest: #1B1B1B;
  --surface-container-low: #212121;
  --surface-container: #262626;
  --surface-container-high: #2C2C2C;
  --surface-container-highest: #333333;
  --on-surface: #D6D6D6;
  --on-surface-variant: #9E9E9E;
  --outline: #6F6F6F;
  --outline-strong: #6F6F6F;
  --outline-variant: #313131;
  --primary: #D6D6D6;
  --on-primary: #1B1B1B;
  --inverse-surface: #D6D6D6;
  --on-inverse-surface: #1B1B1B;
  --error: #F2555A;
  --on-error: #121212;
  --error-container: #3A1C1D;
  --on-error-container: #FFDADB;
  --accent-text: #4DA3FD;
  --accent-container: #11263D;
  --scrim: rgb(0 0 0 / 0.6);
  --floating-shadow: 0 8px 24px rgb(0 0 0 / 0.45);
}

/* 4. Tailwind mapping (runtime values -> utilities such as bg-surface,
   text-on-surface-variant, bg-surface-container-high, text-accent-text).    */
@theme inline {
  --color-*: initial;                   /* Phase 7: no default palette */
  --color-surface: var(--surface);
  --color-surface-container-lowest: var(--surface-container-lowest);
  --color-surface-container-low: var(--surface-container-low);
  --color-surface-container: var(--surface-container);
  --color-surface-container-high: var(--surface-container-high);
  --color-surface-container-highest: var(--surface-container-highest);
  --color-on-surface: var(--on-surface);
  --color-on-surface-variant: var(--on-surface-variant);
  --color-outline: var(--outline);
  --color-outline-strong: var(--outline-strong);
  --color-outline-variant: var(--outline-variant);
  --color-primary: var(--primary);
  --color-on-primary: var(--on-primary);
  --color-error: var(--error);
  --color-on-error: var(--on-error);
  --color-error-container: var(--error-container);
  --color-on-error-container: var(--on-error-container);
  --color-inverse-surface: var(--inverse-surface);
  --color-on-inverse-surface: var(--on-inverse-surface);
  --color-accent: var(--accent);
  --color-accent-text: var(--accent-text);
  --color-accent-container: var(--accent-container);
  --color-on-accent: var(--on-accent);
  --color-field: var(--field);
  --color-panel: var(--panel);
  --color-scrim: var(--scrim);
}

/* 5. Static scales: fonts, type, radii, widths, easing.                    */
@theme {
  --font-sans: "Tajawal", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-reading: "Noto Naskh Arabic", "Sakkal Majalla", "Traditional Arabic", serif;
  --font-amiri: "Amiri", "Noto Naskh Arabic", serif;

  --text-display-lg: 3rem;          --text-display-lg--line-height: 1.15;   --text-display-lg--font-weight: 800;
  --text-display-md: 2.5rem;        --text-display-md--line-height: 1.15;   --text-display-md--font-weight: 800;
  --text-display-sm: 2.125rem;      --text-display-sm--line-height: 1.15;   --text-display-sm--font-weight: 800;
  --text-headline-lg: 1.875rem;     --text-headline-lg--line-height: 1.25;  --text-headline-lg--font-weight: 800;
  --text-headline-md: 1.6875rem;    --text-headline-md--line-height: 1.3;   --text-headline-md--font-weight: 800;
  --text-headline-sm: 1.5rem;       --text-headline-sm--line-height: 1.3;   --text-headline-sm--font-weight: 800;
  --text-title-lg: 1.25rem;         --text-title-lg--line-height: 1.3;      --text-title-lg--font-weight: 800;
  --text-title-md: 1.0625rem;       --text-title-md--line-height: 1.35;     --text-title-md--font-weight: 800;
  --text-title-sm: 0.9375rem;       --text-title-sm--line-height: 1.4;      --text-title-sm--font-weight: 700;
  --text-body-lg: 1rem;             --text-body-lg--line-height: 1.6;       --text-body-lg--font-weight: 400;
  --text-body-md: 0.90625rem;       --text-body-md--line-height: 1.55;      --text-body-md--font-weight: 400;
  --text-body-sm: 0.8125rem;        --text-body-sm--line-height: 1.5;       --text-body-sm--font-weight: 400;
  --text-label-lg: 0.9375rem;       --text-label-lg--line-height: 1.2;      --text-label-lg--font-weight: 700;
  --text-label-md: 0.78125rem;      --text-label-md--line-height: 1.3;      --text-label-md--font-weight: 700;
  --text-label-sm: 0.6875rem;       --text-label-sm--line-height: 1.2;      --text-label-sm--font-weight: 700;

  --radius-cover-sm: 4px;   /* covers narrower than 48px */
  --radius-cover: 6px;
  --radius-badge: 8px;
  --radius-input: 14px;
  --radius-card: 16px;
  --radius-sheet: 24px;     /* pills: rounded-full */

  --container-form: 27.5rem;     /* 440 */
  --container-reader: 42.5rem;   /* 680 */
  --container-text: 45rem;       /* 720 */
  --container-content: 60rem;    /* 960 */
  --container-page: 75rem;       /* 1200 */

  --ease-out-cubic: cubic-bezier(0.33, 1, 0.68, 1);
}

/* 6. Base ------------------------------------------------------------------ */
@layer base {
  :root {
    background-color: var(--surface);
    color: var(--on-surface);
    scrollbar-gutter: stable;
    font-synthesis-weight: none;          /* never fake bold; synthetic italic is allowed */
    -webkit-tap-highlight-color: transparent;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  body {
    background-color: var(--surface);
    color: var(--on-surface);
    font-family: var(--font-sans);
    font-size: 1rem;
    line-height: 1.6;
  }
  /* Every scrollbar, the page's and each scrolling area's (Phase 7, from index.css's legacy webkit rules): thin, an
     outline-tone thumb on no track; per element, so the reader's page themes colour theirs. */
  * {
    scrollbar-width: thin;
    scrollbar-color: var(--outline) transparent;
  }
  :focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  ::selection {
    background-color: var(--accent-container);
    color: var(--on-surface);
  }
  :where(h1, h2, h3) { text-wrap: balance; }
  :where(p, li, blockquote) { text-wrap: pretty; }
}

:root[data-theme-switching] *,
:root[data-theme-switching] *::before,
:root[data-theme-switching] *::after {
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 1ms !important;
    scroll-behavior: auto !important;
  }
}

/* 7. Utilities ------------------------------------------------------------- */

/* Hover 8% / pressed 12% of the content colour, under the content. The element
   needs `relative` (primitives add it). */
@utility state-layer {
  isolation: isolate;
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background-color: currentColor;
    opacity: 0;
    pointer-events: none;
    transition: opacity 150ms cubic-bezier(0.33, 1, 0.68, 1);
  }
  @media (hover: hover) {
    &:hover::after { opacity: 0.08; }
  }
  &:active::after { opacity: 0.12; }
  &:is(:disabled, [aria-disabled="true"])::after { opacity: 0; }
}

/* Grows the touch target of a small control (chip, 32px icon) to 48x48
   without changing its layout. The element needs `relative`. */
@utility hit-target {
  &::before {
    content: "";
    position: absolute;
    inset-block: min(0px, calc((100% - 48px) / 2));
    inset-inline: min(0px, calc((100% - 48px) / 2));
  }
}

/* The 1px frame on covers and avatars: on-surface at 6%, drawn inside. */
@utility image-frame {
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--on-surface) 6%, transparent);
    pointer-events: none;
  }
}

/* A badge that isn't earned: its own picture in greys (§11.17). --unearned is contrast(0.566) brightness(0.53) in dark,
   contrast(0.23) brightness(1.56) in light. */
@utility unearned {
  filter: grayscale(1) var(--unearned);
}

/* The only shadow: floating surfaces without a scrim (menus, popovers,
   search suggestions). */
@utility shadow-floating {
  box-shadow: var(--floating-shadow);
}

@utility scrollbar-none {
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
}

/* Fades both inline edges of a horizontal scroller; set it only while the
   row overflows (data-overflow). */
@utility edge-fade {
  mask-image: linear-gradient(to left, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%);
}

@utility skeleton {
  background-color: var(--surface-container-highest);
  background-image: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--on-surface) 5%, transparent) 50%, transparent 100%);
  background-size: 200% 100%;
  background-repeat: no-repeat;
  animation: sard-shimmer 1.6s linear infinite;
  &:where([dir="rtl"] *) { animation-direction: reverse; }   /* sweep from the start edge */
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    background-image: none;
  }
}
@keyframes sard-shimmer {
  from { background-position: 150% 0; }
  to { background-position: -50% 0; }
}

/* 8. Sheet / dialog (src/ui/Sheet.jsx renders <dialog class="sard-sheet">) -- */
.sard-sheet {
  inset-inline: 0;
  margin: auto 0 0;                      /* bottom sheet below 768px */
  width: 100%;
  max-width: 100%;
  max-height: 90dvh;
  padding: 0;
  border: 0;
  border-radius: 24px 24px 0 0;
  background-color: var(--surface-container-low);
  color: var(--on-surface);
  overflow: hidden;
  translate: 0 100%;
  transition: translate 250ms cubic-bezier(0.33, 1, 0.68, 1), overlay 250ms allow-discrete, display 250ms allow-discrete;
}
.sard-sheet[open] {
  display: flex;
  flex-direction: column;
  translate: 0 0;
}
@starting-style {
  .sard-sheet[open] { translate: 0 100%; }
}
.sard-sheet::backdrop {
  background-color: var(--scrim, rgb(0 0 0 / 0.5));
  opacity: 0;
  transition: opacity 200ms cubic-bezier(0.33, 1, 0.68, 1), overlay 200ms allow-discrete, display 200ms allow-discrete;
}
.sard-sheet[open]::backdrop { opacity: 1; }
@starting-style {
  .sard-sheet[open]::backdrop { opacity: 0; }
}
@media (min-width: 48rem) {
  .sard-sheet {
    margin: auto;
    width: min(var(--sheet-width, 560px), calc(100% - 48px));
    max-height: min(85dvh, 760px);
    border-radius: 24px;
    translate: none;
    opacity: 0;
    scale: 0.98;
    transition: opacity 200ms cubic-bezier(0.33, 1, 0.68, 1), scale 200ms cubic-bezier(0.33, 1, 0.68, 1),
      overlay 200ms allow-discrete, display 200ms allow-discrete;
  }
  .sard-sheet[open] { opacity: 1; scale: 1; }
  @starting-style {
    .sard-sheet[open] { opacity: 0; scale: 0.98; }
  }
}
.sard-sheet[data-size="sm"] { --sheet-width: 480px; }
.sard-sheet[data-size="lg"] { --sheet-width: 720px; }
html:has(.sard-sheet[open]) { overflow: hidden; }

/* 9. Toasts (sonner injects its CSS at runtime; these selectors outrank it) */
:root [data-sonner-toaster][data-sonner-theme] {
  --normal-bg: var(--inverse-surface);
  --normal-border: var(--inverse-surface);
  --normal-text: var(--on-inverse-surface);
  --border-radius: 14px;
  --width: 360px;
  font-family: var(--font-sans);
}
:root [data-sonner-toaster] [data-sonner-toast] {
  box-shadow: none;
  padding: 14px 16px;
  gap: 12px;
  font-size: 0.90625rem;
  line-height: 1.55;
  font-weight: 500;
}
```

**Other `src/index.css` changes in Phase 0A:**

- Delete the `body { font-family: "Tajawal" }` rule.
- Delete the `@media (max-width: 768px) main { padding-bottom: 80px }` hack. The shell pads above the bottom nav (§10.2).
- Recolour `img::before` to `var(--surface-container-highest)`.
- Retheme the custom WebKit scrollbar to `var(--surface-container-highest)`.
- Remap the legacy font classes to Tajawal. They are used about 1,500 times. Noto Sans Arabic is loaded only at 800, so
  every one of them renders ExtraBold today. This was verified in Chromium: 400, 500 and 800 text are the same width.

| Class | Remap to |
|---|---|
| `.noto-sans-arabic-regular` | `font-family: var(--font-sans); font-weight: 400` (it was undefined) |
| `-medium` | 500 |
| `-bold` | 700 |
| `-semibold` | 700 |
| `-extrabold` | 800 |

---

## 5. Typography

### 5.1 UI type: Tajawal

Use only weights 400 / 500 / 700 / 800, with letter-spacing 0. Never use `uppercase`, `tracking-*`, `font-semibold`, `font-black`,
`italic` on UI text, or an arbitrary `text-[..px]`.

| Tailwind | px | Line height | Weight | Use |
|---|---|---|---|---|
| `text-display-lg` | 48 | 1.15 | 800 | (reserved) |
| `text-display-md` | 40 | 1.15 | 800 | (reserved) |
| `text-display-sm` | 34 | 1.15 | 800 | Marketing hero h1, desktop only |
| `text-headline-lg` | 30 | 1.25 | 800 | Desktop hero h1 (novel title), marketing h1 on mobile |
| `text-headline-md` | 27 | 1.3 | 800 | Desktop page h1 |
| `text-headline-sm` | 24 | 1.3 | 800 | Mobile page h1, novel title on mobile |
| `text-title-lg` | 20 | 1.3 | 800 | Desktop section h2, sheet and dialog titles on desktop |
| `text-title-md` | 17 | 1.35 | 800 | Mobile section h2, sheet titles, legal `##` |
| `text-title-sm` | 15 | 1.4 | 700 | Card and tile titles, list row titles, tabs, names |
| `text-body-lg` | 16 | 1.6 | 400 | Default body, synopsis, reviews, legal and help text, inputs |
| `text-body-md` | 14.5 | 1.55 | 400 | Comments, secondary paragraphs, menu descriptions |
| `text-body-sm` | 13 | 1.5 | 400 | Meta lines (author, date), helper and error text, footer |
| `text-label-lg` | 15 | 1.2 | 700 | Buttons, nav links, menu items |
| `text-label-md` | 12.5 | 1.3 | 700 | Chips, stats, pills, segmented control |
| `text-label-sm` | 11 | 1.2 | 700 | Count badges only (the smallest text on the site) |

Responsive roles (mobile is below 1024px):

| Role | Mobile | Desktop |
|---|---|---|
| Page h1 | `text-headline-sm` | `lg:text-headline-md` |
| Novel title (h1) | `text-headline-sm` | `lg:text-headline-lg` |
| Marketing h1 | `text-headline-lg` | `lg:text-display-sm` |
| Section h2 | `text-title-md` | `lg:text-title-lg` |

Rules:

- One `h1` per page. Section titles are `h2`. Card titles inside a section are `h3`, or plain text when the
  card is a link.
- The logo is never a heading.
- Weight changes the role, colour does not. Emphasis inside UI text uses 700. Secondary text is `on-surface-variant`
  at 400. Never use grey plus bold.
- Truncate titles with `line-clamp-2` (tiles, rows) or `truncate` (bars). Use `title` only where text is cut in a bar.
- A novel's and a chapter's name have up to 70 characters, and one word can be nearly all of them: where a name isn't cut,
  `break-words` (and `min-w-0` on its flex or grid item), so it never widens the page (`tests/visual/long-names.spec.js`).
- **Numbers:** Western digits, as the app uses them. Add `src/ui/format.js` with these functions, and unit-test each output:

| Function | Implementation | Output |
|---|---|---|
| `formatNumber` | `Intl.NumberFormat("ar", { numberingSystem: "latn" })` | «1,250» |
| `formatCompact` | compact notation, from 1000 | «1.2 ألف», never «الف» |
| `formatScore` | one decimal | «4.5» |
| `formatDate` | — | «25 ديسمبر 2025» |

  Reuse what the app's `formatting.dart` does, and replace the scattered `toLocaleString` calls as pages are rewritten.
- **Bidi:**
  - User-written text (comments, reviews, posts, bios) gets `dir="auto"`, so an English comment reads left to right.
  - `@usernames` and mixed tokens such as «300×450» or «12/40» go in `<bdi>`, or `<bdi dir="ltr">` for numbers with signs.
  - Titles keep the inherited `rtl`, even when they start with a Latin word (the app's `hasRtlLetter` rule).

### 5.2 Font loading

| Font | Package and files | Where it is imported | Preload |
|---|---|---|---|
| Tajawal 400/500/700/800 | `@fontsource/tajawal` 5.3.0 (installed): `400.css`, `500.css`, `700.css`, `800.css` | `src/main.jsx` | `tajawal-arabic-400`, `-700`, `-800` (about 9 KB each) |
| Noto Naskh Arabic 400/700 | **add** `@fontsource/noto-naskh-arabic` pinned to `5.3.0`; 5.3.1 is under two weeks old. Use `arabic-400.css`, `latin-400.css`, `arabic-700.css`, `latin-700.css` | Reader and chapter-editor modules only | On the reader route: a Helmet `<link rel="preload" as="font" type="font/woff2" crossorigin>` for the `arabic-400` woff2, imported with `?url` (about 53 KB) |
| Amiri 400/700 | `@fontsource/amiri` (installed): `arabic-400.css`, `latin-400.css`, `arabic-700.css`, `latin-700.css`, not the all-subset `400.css` | Reader and editor modules | No. It downloads only when chosen |

- Only the arabic and latin subsets are used. No latin-ext, math or symbols.
- Fontsource ships `font-display: swap` and `unicode-range`, so a page downloads only the subsets its text uses.
- Update the preload regex in `vite.config.js`:
  `/(?:^|\/)tajawal-arabic-(?:400|700|800)-normal-[\w-]+\.woff2$/`.
- Remove these as their last user is rewritten. The full list is in the inventory:
  - `@fontsource/noto-sans-arabic`, in Phase 0A, once the classes above are remapped and the reader no longer asks for it,
  - `@fontsource/cairo` and `@fontsource/scheherazade-new` (Phase 1C),
  - `@fontsource/markazi-text` (Phase 6B),
  - `@fontsource/material-symbols-outlined` and its `@font-face` in `index.css` (Phase 7).

---

## 6. Reading typography (chapter reader and chapter editor)

These values come from the app's `reader_settings.dart` and `reader_blocks.dart`. Settings are stored in
`localStorage["sard-reader"]` as JSON `{ theme, font, size, lineHeight }`.

| Setting | Values | Default |
|---|---|---|
| Page theme | `null` (follow the site: light→`light`, dark→`dark`), `light`, `sepia`, `dark` | `null` |
| Font | `naskh` (Noto Naskh Arabic), `tajawal`, `amiri` (rendered at size × 1.08) | `naskh` |
| Size | 14–32 px, step 1 | 20 |
| Line height | 1.4–2.6, step 0.1 | 1.9 |

Page themes. The full token sets are in §4, block 3.

| Theme | Page | Ink | Ink contrast |
|---|---|---|---|
| light | `#FFFFFF` | `#1D1D1D` | 16.86 |
| sepia | `#F4ECD8` | `#5B4636` | 7.51 |
| dark | `#1B1B1B` | `#D6D6D6` | 11.85 |

The reader root always carries `data-reader-theme`, which is the resolved value. Everything inside it (bars, sheets,
comments, chapter list) uses the normal tokens and so follows the page theme.

Blocks. Chapter format v1 kinds are `text`, `center`, `quote`, `break` and `image`.

| Block | Spec |
|---|---|
| Column | `max-w-reader` (680) centered, `px-5` (20 gutter) |
| Paragraph | `font-reading` (or the chosen font), size and line height from settings, `on-surface`, `text-align: start`, `margin-block-end: 0.9em` (the app's 0.9 × size) |
| Chapter title (h1) | size + 6, weight 700, line height 1.5, `on-surface`, margin-block-end 1.5em. The site keeps the chapter's own title and adds no number of its own |
| `center` | `text-align: center` |
| `quote` | `padding-inline-start: 16px`, a 3px `outline` bar at the inline start (`border-inline-start: 3px solid var(--outline)`). Consecutive quotes join into one bar with no gap |
| `break` | three dots «· · ·» centered, `on-surface-variant`, margin 1.5em. `role="separator"` `aria-label="فاصل بين مشهدين"` |
| `image` | max-width 100%, radius 6, `image-frame`, centered, lazy, with explicit width and height when known |
| Bold | 700 (the font's real bold) |
| Italic | Synthetic oblique (no reading font has an italic). Add `margin-inline-start: 0.25em; margin-inline-end: 0.12em` on `em` so slanted letters don't touch the next word (the app's `ItalicLean` values). Check visually at 14, 20 and 32 |
| Selection | `accent-container` |

The end-of-chapter card is `surface-container`, radius 16, padding 16, under a «نهاية الفصل» label (label-md, variant). It contains:
- the next chapter as a primary button,
- the comments count,
- a gift button,
- an add-to-list button.

Chapters open by themselves only when the reader turns on «الانتقال التلقائي للفصل التالي» (auto-next) in the reader
settings. It is off by default, as in the app. The redesign keeps every reader feature the site has today: it restyles
them and removes none (the lead's decision, D5).

Kept from today's reader, restyled:
- **Auto-next:** a switch in the settings sheet, default off. When on, reaching the end of the chapter shows the
  end-of-chapter card with a short countdown on its next-chapter button («الفصل التالي خلال 5…») and a cancel; it never
  jumps without that visible notice.
- **Focus mode:** hides the bars and comment markers until a tap or Esc.
- **Custom colours:** a fourth page theme, «مخصص», which uses the reader's own page and ink colours. The settings warn
  when the contrast is under 4.5:1.

Settings JSON: `{ theme, font, size, lineHeight, autoNext, focusMode, custom: { page, ink } }`.

---

## 7. Layout

### 7.1 Breakpoints, gutters, grids

The Tailwind default breakpoints are kept.

| Name | Min width | Gutter | Cover grid columns / gap | Shelf cover width | Header |
|---|---|---|---|---|---|
| base | 0 | 16 (`px-4`) | 3 / 12 | 112 | 56, mobile |
| `sm` | 640 | 16 | 4 / 12 | 112 | 56, mobile |
| `md` | 768 | 24 (`md:px-6`) | 5 / 16 | 128 | 56, mobile + inline search |
| `lg` | 1024 | 32 (`lg:px-8`) | 6 / 16 | 148 | 64, desktop nav, no bottom nav |
| `xl` | 1280 | 32 | 7 / 20 | 148 | 64, desktop (wide search, studio label) |

- The test widths are 390 (mobile) and 1440 (desktop). Also check 768 and 1024, where the layouts change.
- The bottom nav shows below 1024 (`lg:hidden`). The desktop nav shows from 1024.

### 7.2 Containers

| Class | Max width | Use |
|---|---|---|
| `max-w-page` | 1200 | Header, footer, home, discover, genre, profile, studio dashboard |
| `max-w-content` | 960 | Novel page body, settings, studio forms, library, reading lists |
| `max-w-text` | 720 | Legal, help article, about copy, notifications, leaderboard |
| `max-w-reader` | 680 | Chapter text, chapter editor text |
| `max-w-form` | 440 | Login, register, password, delete-account form |

Every container is `mx-auto w-full px-4 md:px-6 lg:px-8`, using the `Container` component.

### 7.3 Spacing (4-pt grid)

Use only the Tailwind steps that land on the app's scale. Arbitrary spacing values are not allowed.

| px | 4 | 8 | 12 | 16 | 20 | 24 | 28 | 32 | 40 | 48 | 64 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Tailwind | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 10 | 12 | 16 |

- Section rhythm: `gap-7` (28) between sections on mobile, `lg:gap-10` (40) on desktop.
- Section header to content: 12.
- Card padding: 16 (`p-4`), 20 on desktop panels (`lg:p-5`).
- Between covers: 12 on mobile, 16 on md and lg, 20 on xl.
- Stats: 16 apart, icon to number 4.
- List rows: padding-block 12, padding-inline 16 inside cards and 0 on the page.

### 7.4 Stacking

| Layer | z-index |
|---|---|
| Page content | auto |
| Sticky header, bottom nav, reader bars, the Android banner | `z-30` |
| Tooltip | `z-40` |

Menus and popovers use the Popover API, and sheets, dialogs and drawers use `<dialog>.showModal()`. Both live in the browser's top
layer, so they need no z-index. Sonner manages its own stack.

---

## 8. Shape, lines, elevation

- **Radii:**

| Element | Radius |
|---|---|
| Cover | 6 (`rounded-cover`); 4 below 48 wide (`rounded-cover-sm`) |
| Badge, tag, tooltip | 8 (`rounded-badge`) |
| Input, menu, toast | 14 (`rounded-input`) |
| Card, panel | 16 (`rounded-card`) |
| Sheet, dialog | 24 (`rounded-sheet`) |
| Button, chip, search, segmented, pill, avatar | full (`rounded-full`) |

- **Lines.** Separate areas by tone. Hairlines (`outline-variant`, 1px) are allowed only for:
  - the header bottom once the page scrolls,
  - the bottom-nav top,
  - the tab-row bottom,
  - list dividers inside a card or list, inset to start after the leading cover or avatar,
  - the 1px border of menus.
- **Cover rule.** Every cover and every user image (avatars, gallery images) gets a 1px inner frame of `on-surface` at 6%
  (`image-frame`). The frame keeps a white cover visible on a white page and a black cover on a black one.
- **Elevation.** No shadows. The one exception is `shadow-floating`, used on menus, popovers, the search suggestions list and
  the desktop tooltip.
  - *Why:* these float over content with no scrim. In light mode `surface-container-low` on white is 1.04:1, so without a
    shadow the menu would disappear.
  - Dialogs and sheets don't need a shadow because they have a scrim.
  - Toasts don't need one because they are inverted.

---

## 9. Icons

- Lucide only (`lucide-react`, keep the installed 0.526.x). `react-icons` and Material Symbols are removed as pages are
  rewritten. Never mix icon sets in one screen.
- One wrapper: `src/ui/Icon.jsx`. Usage:
  `<Icon icon={Bell} size={24} />` renders `strokeWidth={1.55}`, `aria-hidden="true"` and `className="shrink-0"`.
  - Pass `label` to make it `role="img"` with an `aria-label`. This is rare: icon buttons put the label on the button instead.
- Stroke 1.55 at every size, as in the app. Check the 16px meta icons on a 1x desktop screen. If they look faint, raise
  16px only to 1.75 and record it.

| Size | Use |
|---|---|
| 26 | Bottom nav |
| 24 | Header and bar actions, icon buttons |
| 20 | Inside buttons, menu items, list-row trailing |
| 16 | Stats, meta, chips, breadcrumbs, inline links |
| 28 | Empty and error state circle |

- **Mirroring.** Write icons as if the page were LTR, then add `mirror`. It adds `rtl:-scale-x-100`. Mirror:
  - `arrow-left` / `arrow-right` (back / forward),
  - `chevron-left` / `chevron-right`, `chevrons-*`,
  - `reply`,
  - `log-in` / `log-out`,
  - `undo` / `redo`,
  - `list-indent-*`,
  - `text-quote`,
  - `send-horizontal`.

  Don't mirror: `search`, `bell`, `check`, `share-2`, `arrow-up`, `arrow-down`, `arrow-up-down`, clocks, media icons, or
  the editor's `align-left` / `align-right` (they mean physical alignment).
  - Back is `ArrowLeft` + `mirror`, which points right in RTL.
  - "Next" and "drill in" is `ChevronRight` + `mirror`, which points left.
  - The breadcrumb separator is `ChevronRight` + `mirror`.
- Icon names follow the app's `SardIcons`:

| Use | Lucide name |
|---|---|
| Home | `House` |
| Discover | `Compass` |
| Library | `LibraryBig` |
| Notifications | `Bell` |
| Account | `CircleUser` |
| Search | `Search` |
| Back | `ArrowLeft` (mirror) |
| Share | `Share2` |
| Gift | `Gift` |
| Add to list | `BookmarkPlus` |
| Read | `BookOpen` |
| Write review | `SquarePen` |
| Studio | `NotebookPen` |
| Delete | `Trash2` |
| Sort | `ArrowUpDown` |
| Reader settings | `ALargeSmall` |
| Retry | `RotateCw` |
| Mark all read | `CheckCheck` |
| Send | `ArrowUp` |
| Report | `Flag` |
| Block | `Ban` |
| More | `EllipsisVertical` |
| Download | `ArrowDownToLine` |
| Reply | `Reply` (mirror) |
| Paragraph quote | `TextQuote` |
| Locked / unlocked | `Lock` / `LockOpen` |
| Theme | `SunMoon`, `Sun`, `Moon`, `Monitor` |
| Offline | `WifiOff` |
| Pending | `Hourglass` |
| Success | `CircleCheck` |
| Error | `CircleAlert` |

---

## 10. Interaction states and accessibility basics

- **Focus.**
  - Buttons, links, chips, tabs and nav: a 2px `accent` outline, offset 2. This comes from the base layer, so don't remove it.
  - Text fields and the search field: the field's own 1px `outline-strong` border on focus (§11.4), plus no outline.
  - Never write `outline-none` without a replacement.
- **Hover** (pointer devices only, which is Tailwind 4's default for `hover:`): use the `state-layer` utility (8%). Links in prose
  get `hover:underline`. Card titles get no underline. The whole card shows the state layer.
- **Pressed:** 12% state layer.
- **Disabled:**
  - Filled controls: `bg-on-surface/12` with a `text-on-surface/38` label.
  - Outlined controls: `border-on-surface/12`.
  - Use the `disabled` attribute on buttons. Use `aria-disabled="true"` plus a prevented click on links.
  - Never show a disabled control without a reason the user can find, such as helper text or a tooltip.
- **Tap targets:**
  - 48×48 on touch for all controls.
  - Visual size can be smaller (32 chips, 40 search pill, 44 circle) with `hit-target`.
  - Desktop icon buttons can be 40 (`lg:size-10`).
  - Adjacent targets must not overlap.
- **Keyboard:** everything works without a mouse.
  - Tab order follows the visual RTL order.
  - Menus: arrows plus Home/End, Escape closes and returns focus.
  - Dialogs: native `<dialog>` traps focus, Escape closes, and focus returns to the trigger.
  - Tabs: arrows move between tabs. In RTL, ArrowLeft goes to the next tab. Enter or Space activates.
  - Segmented controls and radios: arrows.
- **Skip link:** «تخطَّ إلى المحتوى» is the first focusable element. It targets `#main` and is visible on focus.
- **Forced colours:** give selected chips and segments a `border border-transparent`, so Windows High Contrast still
  shows the selection.

---

## 11. Components

New primitives live in `src/ui/`. Layout pieces go in `src/ui/layout/` and novel pieces in `src/ui/novel/`.

- One component per file, PascalCase, no barrel files.
- Class merging uses `src/utils/cx.js`, a tiny join that drops falsy values. tailwind-merge is not added.
- Every component works in both themes and in the reader themes without code changes, because it only uses tokens.
- The old `src/components/ui/{button,input,modal,select}.jsx` stay until their last user is rewritten. The folder name is
  different so that `Button.jsx` and `button.jsx` never clash on case-insensitive disks.

### 11.1 Header (`src/ui/layout/SiteHeader.jsx`)

The header is sticky (`sticky top-0 z-30 bg-surface`). The inner row is `max-w-page` and the gutters follow §7.1. Its bottom border is `transparent`
and becomes `outline-variant` once the page has scrolled. An IntersectionObserver sentinel sets `data-scrolled`, with a 150ms
transition. It does not hide on scroll.

| | Mobile (<768) | Tablet (768–1023) | Desktop (≥1024) |
|---|---|---|---|
| Height | 56 (`h-14`) | 56 | 64 (`lg:h-16`) |
| Start | Logo, 26 tall | Logo, 26 | Logo, 28, then nav links (gap 4) |
| Middle | — | `SearchField`, `flex-1`, max 400 | `SearchField`: 240 at lg, 360 at xl |
| End, signed in | Studio `IconButton` (`NotebookPen`, authors only), avatar 32 | Same | Studio button (icon at lg, icon + «استوديو الكتابة» at xl), `Bell` icon button with unread dot, avatar 32 |
| End, guest | Theme icon button (when switching is on), «دخول» (tonal, compact) | Same | Theme icon button, «تسجيل الدخول» (text), «إنشاء حساب» (primary, compact) |

- **Logo:** `<a href="/" aria-label="سرد، الصفحة الرئيسية">` around the accent `LogoMark` SVG (`aria-hidden`). It is
  **never** a heading. Today's `<h1>سَرْد</h1>` gives desktop pages two h1s.
- **Desktop nav links**, all `<NavLink>`:

| Label | Path |
|---|---|
| الرئيسية | `/` |
| اكتشف | `/search` |
| المكتبة | `/library` |
| المتصدرون | `/leaderboard` |
| المسابقات | a menu trigger |

  - Style: `relative h-10 px-3 rounded-full text-label-lg text-on-surface-variant state-layer hover:text-on-surface`.
  - Active (`aria-current="page"`): `text-on-surface` with a 3×18 `bg-accent` rounded bar 6px under the label. Centre it with
    `absolute inset-x-0 bottom-1 mx-auto w-[18px]` (Tailwind 4 `inset-x` is `inset-inline`), not a translate.
  - Active-match rules:

| Link | Active for |
|---|---|
| الرئيسية | `/` exactly |
| اكتشف | `/search`, `/genre/*` |
| المكتبة | `/library` |
| المتصدرون | `/leaderboard` |
| المسابقات | `/contests/*` |

- **المسابقات menu:** opens on click, Enter or Space, never on hover. It is a menu (§11.10) that lists:
  - the active competitions from `useGetActiveCompetitions`, each with a neutral «جارية» pill (no red animated prize badge),
  - then the three rules pages (`/contests/judging-criteria`, `/contests/winning-rules`, `/contests/important-notes`) as
    `<a>` items.
- **Bell:**
  - Target: `/notifications`.
  - `aria-label`: «الإشعارات» when there is nothing unread, «الإشعارات، {n} غير مقروءة» otherwise.
  - Unread state: an 8px `bg-accent` dot at the icon's top-inline-end with `ring-2 ring-surface`. No count.
- **Avatar:** opens the account menu (§11.3). `aria-label` = «قائمة الحساب». Keep today's label, which adds the unread
  count on mobile, where there is no bell.
- **Studio entry:**
  - Desktop: shown to every signed-in user. The dashboard has an empty state for first-time writers.
  - Mobile header: shown only for authors, as in the app. "Author" means the logged-in user has at least one work. Use
    the field on `useGetLoggedInUser` if it has one. Otherwise hide the pen. Non-authors find «استوديو الكتابة» in the
    account sheet.

### 11.2 Bottom nav (`src/ui/layout/BottomNav.jsx`) – below 1024 only

| Slot | Icon | Path | Active for |
|---|---|---|---|
| الرئيسية | `House` | `/` | `/` |
| اكتشف | `Compass` | `/search` | `/search`, `/genre/*`, `/leaderboard`, `/contests/*` |
| المكتبة | `LibraryBig` | `/library` | `/library`, `/reading-list/*` |
| الإشعارات | `Bell` | `/notifications` | `/notifications` |

- Bar: `fixed inset-x-0 bottom-0 z-30 bg-surface border-t border-outline-variant`. Height 64 plus
  `padding-bottom: env(safe-area-inset-bottom)` (needs `viewport-fit=cover`, §15.4).
- Slots: four equal `<NavLink>` items, each at least 48×48, with a centered icon.
  - Icon-only like the app. `aria-label` holds the Arabic label (open decision D3).
  - Inactive: `text-on-surface-variant`. Active: `text-accent` with `aria-current="page"` and a 3×18 accent bar 6px under the icon.
  - Transition: 200ms colour.
- Unread notifications: an 8px accent dot on the bell with `ring-2 ring-surface`, plus visually hidden text
  «لديك إشعارات غير مقروءة».
- Guests: the slots are the same. Library and notifications show a sign-in empty state (§11.12) instead of redirecting.
- Shown on the `standard` layout only. It is hidden in the reader, auth, studio and editor.
- The page's `<main>` gets `pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0`. This replaces the global 80px hack.

### 11.3 Account menu (`src/ui/layout/AccountMenu.jsx`)

- Desktop: a menu (§11.10), 288 wide, aligned to the avatar's inline end.
- Mobile: a sheet (§11.9).
- Contents, top to bottom:

| Row | Detail | Target |
|---|---|---|
| Header row | Avatar 40, display name (`title-sm`), `@username` (`body-sm`, variant, in `<bdi>`) | `/profile/:username` |
| قوائمي (`ListVideo` or `List`) | | `/profile/:username?tab=reading-lists` |
| المحفظة (`Wallet`) | | `?tab=points` |
| استوديو الكتابة (`NotebookPen`) | | `/dashboard/works` |
| المتصدرون (`Trophy`) | Mobile only | `/leaderboard` |
| المسابقات (`Award`) | Mobile only; opens a second sheet with the same items as the desktop menu | — |
| الإعدادات (`Settings`) | | `/settings` |
| مركز المساعدة (`CircleHelp`) | | `/help` |
| «المظهر» + `ThemeControl` | Only when switching is on | — |
| تسجيل الخروج (`LogOut`, mirror) | `on-surface`, not error-red; no confirm | — |

### 11.4 Inputs

**Search field** (`SearchField`):

- `<form role="search" action="/search">` with `<input type="search" name="q" enterkeyhint="search">`, so it works with
  no JS.
- Visual: a `rounded-full bg-field` pill (`field`: §3.1, D19). It is 40 tall inside a 48 hit row on mobile and 40 on desktop.
- Contents: `ps-4 pe-1`, a `Search` icon (20, variant) at the start, input text `body-md`, placeholder «ابحث عن رواية أو كاتب»
  in `on-surface-variant`.
- Clear button: a 32px `X` icon button in a slot at the end that is always reserved, so the text never jumps. It is hidden
  when the field is empty. Its label is «مسح البحث».
- Focus: a 1px `outline-strong` inset ring (`focus-within:inset-ring focus-within:inset-ring-outline-strong`; Tailwind 4
  has `inset-ring-*`, not `ring-inset`). Search fields don't get a focus outline.
- Suggestions (header only, from today's `SearchBar` data):
  - A listbox under the field: `surface-container-low`, radius 14, `shadow-floating`, 1px `outline-variant` border.
  - Rows are 48 tall with a 40 cover or avatar.
  - `role="combobox"` with `aria-expanded`, `aria-controls` and `aria-activedescendant`. Up and down arrows move,
    Enter opens, Escape closes.
  - 250ms debounce.
  - The last row is «عرض كل النتائج لـ "{q}"», which goes to `/search?q=`.

**Text field** (`TextField`): filled, with a floating label inside, as in the app.

- Box: `rounded-input bg-field` (`surface-container-high` in dark, one step darker in light: D19), at least 56 tall, `px-4`.
  No border at rest. Every filled text input uses `bg-field`: the primitives (`src/ui/field-styles.js`), the comment and
  post composers, the amount and quantity inputs, the share link, the wiki article editor and its read-only attribute
  rows.
- Label: when empty, `body-lg` in `on-surface-variant`, vertically centered. When focused or filled it moves to the top 8px as `label-md`.
  Use `placeholder=" "` with `peer-placeholder-shown`; an autofilled input counts as filled.
- Input text: `body-lg on-surface`, `pt-6 pb-2`.
- Focus: a 1px `outline-strong` inset ring (`focus-within:inset-ring focus-within:inset-ring-outline-strong`).
- Error: a 1px `error` inset ring (`inset-ring inset-ring-error`), 1.5px when focused (`focus-within:inset-ring-[1.5px]`).
  Set `aria-invalid="true"`.
- Helper or error line below: `body-sm`, `ps-4 mt-1`, linked with `aria-describedby`. Error text is `text-error` with a
  `CircleAlert` 16 icon.
- Counter, when there is a limit: `body-sm` variant at the end of the helper line (for example «120/500», in `<bdi>`).
- Password: a `Eye` / `EyeOff` 40px icon button at the end, with the label «إظهار كلمة المرور».

**Textarea:** the same box with a floating label. Use `field-sizing: content` with `min-h-[120px] max-h-[50dvh]`. Where that
is unsupported (Firefox, Safari), fall back to `rows=4` and `resize-y`.

**Select:** a native `<select>` styled as a text field, with `appearance-none` and a `ChevronDown` 20 at the end. It keeps the
OS picker on phones, and `color-scheme` themes the desktop list.

**Checkbox:**

- `appearance-none size-5 rounded-[4px] border-2 border-outline-strong`.
- Checked: `bg-accent border-accent` with a `Check` 14 in `on-accent`.
- Indeterminate: a dash.
- Always inside a `<label>` row at least 48 tall, with the text in `body-lg`.
- Used for the 13+ consent on register.

**Radio:**

- `size-5 rounded-full border-2 border-outline-strong`.
- Checked: border `on-surface` and a 10px `on-surface` inner dot (primary, as in the app).
- Uses a `<fieldset>` + `<legend>` group.

**Switch:**

- A `<button role="switch" aria-checked>`.
- Track 52×32, `rounded-full`. The thumb sits at the inline start when off and the inline end when on.
  - Off: track `bg-surface-container-highest` with `border-2 border-outline-strong`, thumb 16 `bg-outline-strong`.
  - On: track `bg-accent`, thumb 24 `bg-on-accent`.
  - Move the thumb with `translate-x-5` and `rtl:-translate-x-5`, over 150ms.
- The label is the whole row, which toggles on click.

### 11.5 Buttons (`Button`, `IconButton`)

| Variant | Classes (all `relative inline-flex items-center justify-center gap-2 rounded-full text-label-lg state-layer`) | Use |
|---|---|---|
| `primary` | `bg-primary text-on-primary` | The one main action of a screen or section: «ابدأ القراءة», «نشر», «حفظ» |
| `tonal` (secondary) | `bg-surface-container-high text-on-surface` | Secondary actions on the page surface |
| `outlined` | `border border-outline text-on-surface` | Secondary actions *inside* a card or panel, where tonal would disappear |
| `text` | `text-on-surface px-3` | Low-emphasis actions: «إلغاء», «عرض الكل» |
| `link` | `text-accent-text px-0 hover:underline` | The one "other screen" prompt in auth forms («ليس لديك حساب؟ أنشئ حسابًا») |
| `destructive` | `text-error` (text variant) | Delete, remove, block. Always goes through `ConfirmDialog` |
| `destructive-filled` | `bg-error text-on-error` | Only the confirm button inside `ConfirmDialog` |

| Size | Height | Padding-inline | Icon |
|---|---|---|---|
| default | 48 (`h-12`) | 24 | 20 |
| compact | 40 (`h-10`) | 20; text variant 12 | 20 |

- Full width on mobile sheets and forms: `w-full`.
- Icon placement: the icon goes before the label, which is the start side in RTL. Trailing chevrons use `mirror`.
- Loading state:
  - Keep the label and swap the leading icon for a 16px spinner.
  - Set `aria-busy="true"` and `disabled`.
  - The width must not change.
- Disabled state: §10.

**`IconButton`:**

- `size-12` (48) on touch, `lg:size-10` (40), `rounded-full state-layer text-on-surface`, icon 24.
- `aria-label` is required. It also drives the desktop tooltip (§11.10).
- Variants:
  - `standard`
  - `tonal` (`bg-surface-container-high`)
  - `circle`: 44, with `border border-outline` and a 20 icon. These are the app's round buttons next to «ابدأ القراءة»
    (add to list, gift, share).

### 11.6 Chips, tabs, segmented control

**Chip:**

- Size: `h-8 px-3 rounded-full`, `text-label-md`. `hit-target` brings the touch area to 48.
- Resting: `bg-surface-container-high text-on-surface`.
- Selected: inverted (`bg-primary text-on-primary`) plus `border border-transparent`.
- Optional leading icon 16.
- Two kinds:
  - **Link chips** (genres) are `<a href="/genre/slug">` with `aria-current` when selected.
  - **Filter chips** are `<button aria-pressed>`.
- Chip rows wrap on desktop. On mobile they scroll horizontally (`scrollbar-none` + `edge-fade` while overflowing, gap 8).

**Tabs:**

- Row: `flex border-b border-outline-variant`, scrolling horizontally on mobile with `edge-fade`.
- Tab: `h-12 px-4 text-title-sm`.
  - Unselected: `font-medium text-on-surface-variant`.
  - Selected: `font-extrabold text-on-surface` with a 3px `bg-accent` indicator, as wide as the label, top corners rounded, sitting
    on the hairline. The indicator slides over 200ms.
- Two kinds:
  - **In-page tabs** (novel page): `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, and roving
    tabindex.
  - **Route tabs** (profile `?tab=`): a `<nav>` of `<a>` with `aria-current="page"` and the same look. They remain links,
    so crawlers and middle-click work.

**Segmented control** (theme picker, leaderboard period, reader theme):

- Container: `inline-flex p-1 rounded-full bg-surface-container-high`.
- Segments: `h-8 px-3 rounded-full text-label-md`. The selected segment is `bg-primary text-on-primary`.
- `role="radiogroup"` with radio segments; arrow keys move between them.

### 11.7 Cards, panels, lists, section headers

- **Card / panel:** `rounded-card bg-surface-container p-4 lg:p-5`.
  - A card nested inside a card steps up one tone (`surface-container-high`). Never use a border.
  - A whole-card link uses the stretched-link pattern: the title `<a>` gets `after:absolute after:inset-0`, and the card is
    `relative state-layer`. Secondary actions inside get `relative z-10`.
- **List:**
  - Rows separated by `divide-y divide-outline-variant`. Dividers are inset to the text column, so a row with a 64 cover uses
    a divider margin-inline-start of 64 + 12.
  - Rows are at least 56 tall (64 with a subtitle).
  - A row that links somewhere is one `<a>` with the state layer. A trailing chevron (mirror) appears only when it opens another screen.
- **Section header** (`SectionHeader`):
  - An `h2` (§5.1 roles) at the start.
  - An optional «عرض الكل» `<a>` (text button, compact, with a `ChevronRight` mirror) at the end, shown only when a real
    destination URL exists.
  - On desktop rails, two circle `IconButton`s (previous and next, 40) sit after it.
  - Margin-bottom 12.

### 11.8 Novel pieces (`src/ui/novel/`)

**`NovelCover`:**

- Move `src/components/common/NovelCover.jsx` here and restyle it. Keep its logic:
  - the `coverSources` srcset (320/640/960),
  - lazy loading, with `priority` setting `fetchpriority="high"` and eager loading,
  - the failure placeholder,
  - today's alt behaviour (`novelCoverAlt` / `cover.altUntitled`).
- Shape: 2:3 (`aspect-[2/3]`), `rounded-cover` (`rounded-cover-sm` below 48), `relative overflow-hidden image-frame`,
  `bg-surface-container-highest`.
- Loading: the box shows `skeleton`.
- Failed or no cover: `surface-container-highest` with the logo mark in `outline` at 40% of the width, centered.
- `sizes` must match the rendered width:

| Context | `sizes` |
|---|---|
| Shelf | `(min-width:1024px) 148px, (min-width:768px) 128px, 112px` |
| Grid | `(min-width:1280px) 160px, (min-width:1024px) 150px, (min-width:768px) 20vw, 30vw` |
| Row | `64px` |
| Ranked | `48px` |
| Hero | `(min-width:1024px) 240px, 144px` |

**`NovelTile`** (grid and shelf item):

- One `<a href="/novel/:slug" class="group block">`.
- Cover, gap 8, then the title (`text-title-sm line-clamp-2`), then one meta line (`text-body-sm text-on-surface-variant truncate`). The meta line is the author, or the genre on genre pages.
- Hover: a state layer over the cover only (`group-hover`).
- Never use a nested `<a>` for the author.

**`NovelRow`** (lists, search results, library):

- `<a>` row `flex gap-3 py-3`. A 64 cover at the start, then a column:
  - title `title-sm line-clamp-2`,
  - author line `body-sm` variant,
  - optional synopsis `body-md line-clamp-2` variant (search),
  - stats row.
- Trailing actions (more menu) sit outside the link as an `IconButton`.

**`RankedItem`:**

- Rank numeral at the start, in a 32-wide column, `text-center tabular-nums`.
  - Ranks 1–3: `text-title-lg font-extrabold text-on-surface`.
  - Ranks 4+: `text-title-md font-bold text-on-surface-variant`.
- Then a 48 cover (`rounded-cover`), a 2-line title (`title-sm`), the author (`body-sm` variant) and the stats.
- No medals and no colours.

**`Shelf`** (horizontal rail):

- `flex gap-3 md:gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-4 scrollbar-none` with `edge-fade` while it
  overflows. Items are `snap-start shrink-0` at the shelf cover width (§7.1).
- Desktop: circle previous/next buttons in the section header scroll by 80% of the width with `scrollBy({ behavior: "smooth" })`.
  They are disabled at each end, and Previous is at the inline start.
- Replaces Swiper.

**`CoverGrid`:**

- `grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7`.
- Gaps: `gap-x-3 gap-y-5`, `md:gap-x-4`, `xl:gap-x-5`.

**`PicksMosaic`** (home «مختارات لك»):

- Two groups, each a tall cover spanning 2 rows plus a 2×2 of small covers, as in the app.
- Groups stack on mobile and sit side by side from `lg`.

**`ChapterRow`:**

- `<a href="/novel/:slug/chapter/:id">`, at least 56 tall, `px-4 py-3`.
- The title (`body-lg`, `line-clamp-2`) at the start. At the end: date («منذ 3 أيام», `body-sm` variant), a `Lock` 16 for locked chapters, and a views count where shown.
- Read chapters: the title in `on-surface-variant`.
- The current chapter:
  - `bg-surface-container-high`,
  - a 3px `bg-accent` bar on the inline-start edge,
  - «تقرأ الآن» (`label-md text-accent-text`) under the title,
  - `aria-current="true"`.
- Use the chapter's own title. The site adds no number of its own.

**Stats (`Stat`):**

- An icon (16, variant) plus a number (`text-label-md text-on-surface-variant`), gap 4. Items sit 16 apart.
- Every stat has an accessible name, either visually hidden or as an `aria-label` on the group, for example «1.2 ألف قراءة».

**`StatusPill`:** a `Pill` (§11.11). «مكتملة» gets a `CircleCheck` 14 (success is an icon plus text). «مستمرة» and «متوقفة» are plain.

**`AuthorLine`:** an avatar of 24 plus the name (`body-sm`, on-surface), as an `<a href="/profile/:username">`, with an optional
«الكاتب» pill.

### 11.9 Sheet, dialog, drawer, confirm

One `Sheet` primitive on native `<dialog>` with `showModal()`. The CSS is in §4, block 8.

**Below 768: bottom sheet.**

- Background `surface-container-low`, top corners 24, max height 90dvh.
- Drag handle: 36×4 `bg-outline rounded-full`, centered, `mt-2`. It is decorative. Swipe-down to close is optional and
  must not block scrolling the content.
- Header row: 56 tall, `px-4`. The title (`title-md`, `id` for `aria-labelledby`) sits at the start and a × `IconButton`
  («إغلاق») at the end.
- The body scrolls (`overflow-y-auto overscroll-contain`).
- Optional pinned footer `p-4`, with `pb-[calc(16px+env(safe-area-inset-bottom))]` and full-width buttons.

**768 and up: centered dialog.**

| Size | Width |
|---|---|
| `sm` | 480 |
| `md` (default) | 560 |
| `lg` | 720 |

- Radius 24, padding 24, title `title-lg`.
- Footer buttons are inline at the end, with the primary last.

**Behaviour:**

- Escape and the × button close it.
- A backdrop click closes it, unless it is a form with unsaved input or a confirm dialog.
- Focus moves to the first field, or to the title for read-only sheets. It returns to the trigger on close.
- Body scroll is locked by `html:has()`.
- Open animation: 250ms translate up (sheet) or 200ms fade + 0.98→1 scale (dialog). Close: 150ms.

**`ConfirmDialog`** is always centered, at every width. It is `sm` and contains:

- a title,
- a one-sentence consequence in `body-md`,
- «إلغاء» (text button),
- the confirm button: `primary`, or `destructive-filled` for destructive actions («حذف», «حظر»).

Today's `ConfirmModal` maps onto it.

**Drawer** (desktop reader and studio, from 1024):

- The same `<dialog>`, full height, attached to an inline edge.
  - The chapter list: 360, at the inline start.
  - Comments: 420, at the inline end.
- Radius 24 only on the inner edge.
- It slides in from its edge over 250ms. Use `:dir(rtl)` to pick the translate sign.
- Below 1024 it becomes a bottom sheet.

### 11.10 Menus and tooltips

**Menu** (`Menu`, `MenuItem`):

- From 768: the Popover API (`popover="auto"`), positioned by `@floating-ui/dom`.
  - `@floating-ui/dom` is already in the lockfile at 1.7.4 through Tiptap. Add it as a direct dependency at exactly `1.7.4`.
  - Options: `placement: "bottom-end"`, offset 8, `flip()`, `shift({ padding: 8 })`. The library handles RTL `end`.
- Surface: `bg-surface-container-low rounded-input border border-outline-variant shadow-floating py-2 min-w-56`.
- Items:
  - `h-12 px-4 flex items-center gap-3 text-label-lg state-layer`, icon 20.
  - A destructive item is `text-error`.
  - An item that navigates is an `<a>`. Others are `<button>`.
  - Group separators are `my-2 h-px bg-outline-variant`.
- ARIA and keyboard:
  - Trigger: `aria-haspopup="menu" aria-expanded`.
  - Menu: `role="menu"` with `role="menuitem"` items.
  - Up and down arrows move with wrap; Home and End work; typeahead is optional.
  - Escape closes and focuses the trigger. Tab closes.
  - Light dismiss comes from popover="auto".
- Below 768: the same items render inside a `Sheet` as an action sheet.

**Tooltip:**

- Desktop only (`@media (hover: hover)`), for icon buttons. The text comes from the button's `aria-label`.
- Appearance: `bg-inverse-surface text-on-inverse-surface text-label-md rounded-badge px-2 py-1 shadow-floating`, 8 below the
  button.
- Shows after 500ms hover or immediately on keyboard focus.
- Never shows on touch, and never holds information found nowhere else.

### 11.11 Avatars, badges, pills

**`Avatar`:**

| Size | Use |
|---|---|
| 24 | Author line |
| 32 | Header, replies |
| 40 | Comments, menus |
| 48 | Notifications, followers |
| 64 | — |
| 96 | Profile, mobile |
| 128 | Profile, desktop |

- `rounded-full relative overflow-hidden image-frame bg-surface-container-highest`, image `object-cover`.
- Fallback: the first letter of the name after a leading «ال», centered, 800 weight at 40% of the size, `on-surface-variant`.
  It is used on load error too: the `Avatar` owns `onError`.
- Delete the global `img` error handler in `main.jsx` in Phase 7. It swaps in a white SVG, which is invisible on light.
- Alt: `""` when the name is next to the avatar. Otherwise the name.

**`CountBadge`:**

- `min-w-[18px] h-[18px] px-1 rounded-full bg-inverse-surface text-on-inverse-surface text-label-sm tabular-nums`.
- Shows «99+» above 99. Inverted, never red.

**`Dot`:** 8, `rounded-full bg-accent`, for unread. Always paired with hidden text.

**`Pill`:**

- `h-6 px-2 rounded-badge bg-surface-container-high text-on-surface-variant text-label-md inline-flex items-center gap-1`,
  with an optional 14 icon.
- Variants:
  - `neutral`: status, «الكاتب», «جارية», counts of chapters.
  - `new`: `bg-accent-container text-accent-text`, «جديد». This is state, so accent is allowed.

### 11.12 Feedback: toast, skeleton, empty, error, progress

**Toast (sonner, `src/main.jsx`):**

```jsx
<Toaster dir="rtl" theme={resolved} position="bottom-center" visibleToasts={3} gap={8}
  offset={{ bottom: bottomOffset }} mobileOffset={{ bottom: bottomOffset }}
  icons={{ success: <Icon icon={CircleCheck} size={20} />, error: <Icon icon={CircleAlert} size={20} />,
           info: <Icon icon={Info} size={20} />, warning: <Icon icon={TriangleAlert} size={20} />,
           loading: <Icon icon={LoaderCircle} size={20} className="animate-spin" /> }}
  toastOptions={{ duration: 4000 }} />
```

- `bottomOffset` comes from the layout:

| Layout | `bottomOffset` |
|---|---|
| Standard, bottom nav visible | `"calc(80px + env(safe-area-inset-bottom))"` |
| Reader | `"calc(72px + env(safe-area-inset-bottom))"` (above its bottom bar) |
| Otherwise | `24` |

- Toasts are inverted with radius 14 and no shadow (CSS in §4, block 9). Icons are neutral, so success and error differ by
  icon and wording, never colour.
- An action button inside a toast (for example «تراجع») is `text-on-inverse-surface font-extrabold underline`.
- Keep `[data-sonner-toast]`, which the specs use.

**Skeleton:**

- The `skeleton` utility with the shape of the final content:
  - covers at 2:3 and radius 6,
  - text lines at the line height of their style, with the last line at 60%,
  - avatars round.
- The region gets `aria-busy="true"` and a visually hidden «جارٍ التحميل…».
- Show skeletons for loads longer than about 300ms. For shorter loads, keep the previous content (TanStack
  `placeholderData`).

**`EmptyState`:**

- A centered column, max 320 wide, `py-10`:
  - a 64 circle `bg-surface-container-high` with a 28 icon in variant,
  - `title-sm` on-surface, `mt-4`,
  - `body-sm` variant, `mt-1`,
  - an optional compact primary action, `mt-4`.
- The guest version for library and notifications: the icon (`LibraryBig` or `Bell`), «سجّل الدخول لترى مكتبتك» (or the notifications version), and «تسجيل الدخول», which links to `/login` with the return path.

**`ErrorState`** (a whole page or section failed):

- The same layout as `EmptyState`, with `WifiOff` when offline and `CircleAlert` otherwise.
- The message comes from the API error, falling back to «تعذّر التحميل».
- A «إعادة المحاولة» tonal button with `RotateCw` that calls the query's `refetch`.

**`ErrorRetryPanel`** (one part of a page failed, the rest is fine):

- A card row with `CircleAlert`, the text and a «إعادة المحاولة» text button.
- Never render "no items" when a query failed. This is the backend rule, applied to the UI.

**Inline error banner** (form submit failed): `rounded-input bg-error-container text-on-error-container p-3 body-md`, with
`role="alert"`. The specs use `getByRole("alert")`.

**Progress:**

- The bar is 3px tall: a `bg-surface-container-highest` track with a `bg-accent` fill. Use it for reading progress and uploads, with
  `role="progressbar"` and its aria values.
- The spinner is `LoaderCircle animate-spin`, 16 inside buttons and 24 alone.

### 11.13 Pagination, load more, breadcrumbs

**`Pagination`** (pages with a `?page` param: genre, and any list that already pages by URL):

- `<nav aria-label="التنقل بين الصفحات">`.
- Previous: `<a>` with `ChevronLeft` mirror, «السابق». Then the numbers, then «التالي».
- Numbers are `<a href>` links. Build each link from the current URL, replacing only `page`. Every other param stays
  (for genre: `sorting`, `completed`). Page 1 drops `page`, as today.
- Number style: `size-10 lg:size-10 rounded-full text-label-lg state-layer`, with `hit-target` on touch.
  - Current: `bg-primary text-on-primary` with `aria-current="page"`.
  - Gaps: «…».
  - Show the first, the last, and current ±1.
- Mobile: «السابق» · «صفحة 3 من 12» · «التالي».
- The canonical and robots logic of each page stays exactly as it is.

**`LoadMore`** (feeds: comments, notifications, profile posts, search results):

- A tonal «عرض المزيد» button: full width on mobile, centered on desktop.
- An IntersectionObserver clicks it automatically when it comes within 600px. It does this for the first 3 pages only,
  then waits for a click, so the footer stays reachable.
- It shows a spinner while fetching and is replaced by `ErrorRetryPanel` on failure.

**`Breadcrumbs`:**

- `<nav aria-label="مسار التنقل"><ol>` of `<a>` items (`text-body-sm text-on-surface-variant hover:text-on-surface`).
- Separators: `ChevronRight` 14 with mirror and `aria-hidden`.
- The last item is plain text (`on-surface`, `aria-current="page"`).
- It is one line, scrolling horizontally on mobile.
- Trails mirror the worker's `BreadcrumbList` exactly:

| Page | Trail |
|---|---|
| Genre | سرد › روايات {genre} |
| Novel | سرد › روايات {first genre} › {title} |
| Chapter | Not rendered; the reader has its own bar |
| Wiki | سرد › {novel} › موسوعة الرواية |
| Wiki entry | سرد › {novel} › موسوعة الرواية › {name} |
| Supporters | سرد › {novel} › الداعمون |

- Don't add or duplicate JSON-LD in the SPA. The worker owns structured data for crawlers.

### 11.14 Rating stars (`StarRating`)

**Display:**

- 5 Lucide `Star` icons at 16 (14 in rows), always followed by the score (`formatScore`, `label-md`).
- Filled stars: `fill-current text-on-surface`. Empty stars: `text-outline`. A half star is a filled star clipped to 50% from the inline start.
- The group has `role="img"` and `aria-label="التقييم 4.5 من 5"`.
- Monochrome. No yellow.

**Input** (review sheet):

- `role="radiogroup" aria-label="تقييمك"`. Five 32px stars, each in a 48 target.
- Arrow keys change the value. In RTL, ArrowLeft increases it, because the stars run from the start.
- Labels: «نجمة واحدة», «نجمتان», «3 نجوم», «4 نجوم», «5 نجوم».

### 11.15 Social pieces

**`CommentItem`:**

- Avatar 40 (32 for replies) at the start. Then:
  - a name line: the name in `title-sm`, an optional «الكاتب» pill, then the time («منذ ساعتين», `body-sm` variant),
  - the body: `body-md`, `dir="auto"`, `whitespace-pre-line`, with mentions in `<bdi>`,
  - an actions row: like (`Heart` 16 + count; filled when liked, in `on-surface`, not red), «رد» text button (compact), and a
    `EllipsisVertical` menu (report `Flag`, block `Ban`, delete `Trash2` in error, the last two confirmed).
- Replies are indented by 48 (`ms-12`), with no thread lines.
- Paragraph-comment pill in the reader: `bg-surface-container-high rounded-full h-6 px-2 label-md` with a `MessageSquare`
  14 + count. It sits at the paragraph's inline end.

**`ReviewItem`:** like `CommentItem`, with a `StarRating` (14) under the name and the body in `body-lg`.

**`NotificationRow`:**

- A 48 picture (cover or avatar) with a 20 kind badge at its bottom-inline-end. The badge is a `surface-container-highest`
  circle with a 12 icon and a `ring-2 ring-surface`.
- Text: `body-md`, with names in 700. The time is `body-sm` variant.
- Unread: an accent `Dot` at the inline end, plus `aria-label` text.
- Grouped under `h2` labels: اليوم / أمس / آخر 7 أيام, then by month («ديسمبر 2026»).
- «تحديد الكل كمقروء» (`CheckCheck`) is a text button in the page header.

### 11.16 Logo mark (`src/ui/brand/LogoMark.jsx`)

- An inline SVG of the «سرد» wordmark with `fill="currentColor"`, rendered `h-[26px] w-auto text-accent` (28 on desktop).
- The same file works in both themes: accent on `#121212` is 5.33:1 and on `#FFFFFF` is 3.52:1, which passes for a
  graphic.
- How to make the SVG is in §15.1.

### 11.17 Badges

A badge's picture is the one thing besides covers and photos that has colours of its own. The pictures, names and texts
are the server's; the page's own words are in `src/locale/ar/badges.json`.

**Beside a name** (`MemberName`, `NameBadge` in `src/ui/`):

- Every answer of the API that has a member's name has `badge` beside it (`{ key, level, name, image }`, or null). Every
  place that names a member shows the name through `MemberName`; a new one does too. A caption with an author's name under
  a cover is no such place: the novel is what it is about.
- 20 beside a list's name, 28 on the profile, 6 after the name. The badge stays whole and the name gets the ellipsis.
  Width and height are set, so nothing moves when the picture comes; one that can't load is left out.
- A name in a sentence, or one that may take several lines (the profile's h1), has `<NameBadge inline />` after it: a word
  joiner keeps it with the name's last word.
- Its alternative text is «شارة القارئ، المستوى 2». The first level isn't said: the badge may have only that one.
- Null draws the name as if this weren't here. So nothing needs the switch below to keep names plain while badges are off.

**The large picture** (`BadgePicture`): as wide as `className` makes it. One that isn't earned is the same picture in greys
(the `unearned` utility), dark on a dark page and light on a light one, so that its relief can still be seen. It always
has words beside it that say so («لم تُكتسب بعد», the hint or «3 من 5 تعليقات»): never by colour alone.

**The switch:** pages and pieces about badges themselves (`/badges`, `/profile/:username/badges`, the profile's strip) show
nothing and ask for nothing until `GET /api/app/config` says `badges.enabled` (`useBadgesSwitch`). Until then the two
addresses show the page of an address that isn't there. The admins' page, `/admin/badges`, works either way.

**The grid** (`BadgeGrid`): 3 across on a phone, 4 from `sm`, 5 from `md`, 6 from `lg`, 2 where the text is so large that a
third is too narrow. A badge of one level never says a level. «جديدة» (the `new` pill) marks what she sees for the first
time.

**The sheet of one** (`sm`): the picture starts beside the × (`bodyClassName="-mt-12"`; the sheet's title is the badge's
name, hidden, as it stands under the picture). Then the level, what was done and when, the chain of levels with a soft
light behind hers (`on-surface`, blurred: a glow on dark, a faint shadow on light, never a disc with an edge), the bar to
the next (the only accent), and «اعرضها بجانب اسمي» or a quiet line saying that it is there.

**The strip on a profile:** five pictures at most, a fifth of the row each, so it is as tall with one as with five; its
place is kept at that height while it is awaited, and the tabs under it don't move.

**The admins' form** (`/admin/badges`) can undo or give nothing by mistake:

- The server takes a badge whole, so it is read again before it is saved. Whether it is on is always the server's; anything
  else that has changed since is asked about («خذ الأحدث» or «احفظ ما كتبته»). Switching one on asks again when it has changed.
- What gives a badge to more members by itself (`givesMore`, the server's own rule) asks first, with what can't be undone.
- A day alone is enough: a start is its first moment, an end its last, and what was understood is written under the field in
  words. A date that is only half typed looks empty to a page: it is told by the browser's `badInput` and refused at its field.
- A session that ends takes nothing off the page: it says so beside «حفظ», keeps what was typed, and leads to signing in and
  back. What the not-found page would hide from an admin (no session, a server without badges yet) is said to an admin's
  token alone (`utils/token-role.js`).

### 11.18 Avatar frames

A frame goes round a member's picture wherever that is seen. Its two files are 288 × 288, with the picture as the circle of
240 in the middle: a still one, and one that moves (up to 2 MB). The files, names, lines and shelves are the server's; the
page's own words are in `src/locale/ar/frames.json`.

**Round a picture** (`Avatar`, `AvatarFrame` in `src/ui/`):

- Every answer of the API that has `badge` has `frame` beside it (`{ key, name, image, stillImage }`, or null). Every place
  that shows a member's picture gives it to the `Avatar`; a new one does too. Characters of a wiki have none.
- It is drawn 1.2 times as wide as the picture, on its centre, over it, and takes no room: rows neither grow nor move. So
  the `Avatar` clips nothing (the picture is round by itself), and nothing with `overflow` may stand closer to a picture
  than a tenth of its width.
- It is an ornament: `alt=""`, and no press lands on it. Lazy, as the picture is. One that can't load isn't there.
- Nothing is drawn until `GET /api/app/config` says `frames.enabled` (`useFramesSwitch`); that is asked only where a frame came.
- What she wears changes at once in her own profile and the header; the other answers with her in them are read again when
  she comes to them (`hooks/user/her-look.js`, the badges' too).

**The one that moves** (`moving`): only where one picture is large, and one at a time: a profile's head, the shop's large
picture, the sheets of buying (the page under a sheet stands still). The still one is there first; the moving one is asked for
once the page is seen, has loaded what it shows and is idle, and takes its place when it is decoded, so nothing flashes and neither
LCP nor CLS changes. Never with `prefers-reduced-motion: reduce`, nor with the browser's data saver.

**The shop** (`/frames`, `?frame={key}` at one; guests too): on a phone the large picture (176), the name, the line and one
button that says what it does, then the shelves as chips and all frames still, 3 across; from `lg` the large picture (240)
stays beside the grid while that scrolls. A press on a frame puts it on the large picture and buys nothing. The button through
all of them is one element, so focus stays: «اشترِه مقابل 600 نقطة», «ارتدِه», «اخلعه», or the price alone, off, with what is
missing and «أضف نقاطًا». One that only a badge gives has the badge's hint and how far she is instead. Each frame of the grid
says its name, its price or «ملكي» or the badge, and «ترتديه».

**Buying** asks first: the price, what is left, and that it is for ever, without refund. «صار لك» stands wherever the shop says
that the frame is hers, so an answer that got lost ends as any other. Another price since is said, and asked about again.

- **Only a press that was meant for it pays:** focus starts on the question, and the button takes no press in its first 600
  ms, no second one of a double press and none of a key held down. On a short screen, or a page made twice as large, the
  picture is small, so that what is left and «لا تُستردّ» are seen with the button.
- **A shop is one member's:** it is kept by the token it was read with. When another tab has signed somebody else in, nothing
  is sent; the page says so and is read anew. A session that ends leaves the sheet and says that, with the way to sign in.
- **A sheet closes even while it is busy** (Android's back gesture, a second Escape): the purchase goes on, and what came of it
  is said by a toast.

**The admins' page** (`/admin/frames`) is built as the badges' (`AdminPage`, `PictureUpload`, `draft-store`): one frame's moving
picture at a time in the list; the form with both pictures and how the frame looks on dark and on light, also while members
have none (`isPreview`). A frame that was changed meanwhile is said by the parts that changed, and only a second «حفظ» goes over
it. Which level of a badge gives a frame is said in the badge's form.

---

## 12. Page templates (layout shells)

Each route in `src/utils/routes.jsx` gets a `layout` field. `AppRouter` groups the routes under React Router layout routes, so the
shell stays mounted while a page's lazy chunk loads. The `Suspense` fallback renders *inside* `<main>`, not as a
full-screen spinner. `PageErrorBoundary` wraps the `<Outlet>`, keyed by pathname.

| Layout | Used by | Shell |
|---|---|---|
| `standard` | Home, discover, genre, novel, wiki, profile, library, notifications, leaderboard, legal, help, contests, android, about, not-found | Android banner (from `App.jsx`, as today) + skip link + `SiteHeader` + `<main id="main">` + `SiteFooter` + `BottomNav` (<1024) |
| `reader` | Chapter reader | Banner + the reader's own top and bottom bars. No site header, footer or bottom nav |
| `auth` | Login, register, forgot/change password, `/auth/success`, `/auth/error` | Minimal header (logo only, and «رجوع» to the return path) + a centered form column + `LegalLinks` footer |
| `studio` | `/dashboard/works`, `/novel/create`, work edit, chapter editor, wiki entry edit | `StudioHeader` (logo, «استوديو الكتابة», «العودة إلى سرد», avatar) and no bottom nav |
| `bare` | The dev style guide (`/__ui`) only; until Phase 6B also the pages that drew their own header (`/authorsbenefits`, `/earnings`, `/metwekpeida`) | Banner only |

**Standard page:**

- `Container` (`max-w-page`), `pt-6 lg:pt-8`.
- `PageHeader`:
  - breadcrumbs where they apply,
  - the h1,
  - optional description (`body-lg` variant, max 720),
  - optional actions at the end on desktop, or below on mobile.
- Then sections with `gap-7 lg:gap-10`.
- The footer sits `mt-16` from the content.

**Content page** (novel, settings, library, reading lists): the same shell with `max-w-content`. Desktop pages may use a
two-column grid inside it, for example the novel page `lg:grid-cols-[280px_1fr] gap-10`.

**Notifications** use `max-w-text` (Phase 3A): its rows are one sentence long, and at 960 the unread dot at the row's
end sits far from the words it marks. The h1 and «تحديد الكل كمقروء» share one row at every width (the app's bar), so
the list starts higher. A list of one-line rows (notifications, the leaderboard) takes the text width; a list of novel
rows with covers and progress (library, reading lists) takes the content width.

**Text page** (legal, help article, about): `max-w-text`.

- The h1, then the body in `body-lg`.
- `##` headings are `title-md` with `mt-8 mb-3`.
- Links are `accent-text`.
- Lists use `ps-5`.
- On desktop, an optional sticky table of contents goes in a start column.

**Reader:**

- Background is the page theme on the whole viewport. The text column is `max-w-reader px-5`.
- Top bar: 56, `bg-surface`. It sticks below the banner, then at the top once the banner has scrolled away; the specs assert
  this. Contents:
  - back to the novel (`ArrowLeft` mirror),
  - the novel title (`title-sm truncate`),
  - the chapter list (`List`),
  - settings (`ALargeSmall`),
  - more.
- Bottom bar: 56 + safe area, `bg-surface`. It holds the previous chapter, comments (`MessageSquare` + count) and the next chapter, with
  a 3px progress bar on its top edge.
- Both bars hide when you scroll down. They show again when you scroll up, tap the page or reach the end, and when the page is
  focused with the keyboard. They also hide under `prefers-reduced-motion` without animating.
- Desktop: the bars span the full width with their content at `max-w-content`. The chapter list is a start drawer (360). Comments
  are an end drawer (420). Settings are a popover anchored to its button (a sheet on mobile).

**Auth:**

- `max-w-form`, `pt-10`.
- From `md`, the form sits in a `bg-panel rounded-sheet p-8` panel (`panel`: `surface-container-low` in dark, `surface-container`
  in light, D19). On mobile it is flat on the surface.
- The page has one h1 in `headline-sm`.
- Google is a full-width outlined button. Then «أو», then the fields, then the primary submit.
- The single blue link is the prompt for the other screen. The legal links are bold `on-surface`.
- The 13+ consent checkbox is on register.

**Studio:**

- Dashboard: `max-w-page`, a `CoverGrid` of works with a status `Pill`, and «رواية جديدة» as the primary button in the page header.
- Forms (create, edit work): `max-w-content`, in a two-column grid on desktop (cover 240 at the start, fields at the end), with a sticky
  save bar at the bottom on mobile.
- Chapter editor:
  - A full-height page with a sticky toolbar (48 tall, `surface-container-low`) of icon buttons.
  - The text in `font-reading` at 20/1.9 in `max-w-reader`, so writers see what readers see.
  - The title field above it in `headline-sm`.
  - The save state («تم الحفظ» / «جارٍ الحفظ…») as `body-sm` variant text in the header.

---

## 13. Motion

| Duration | Use |
|---|---|
| 150ms | Hover and press state layers, colour changes, header hairline, closing anything |
| 200ms | Menus and popovers (fade + 4px translate), tab indicator, nav indicator, dialog open |
| 250ms | Sheets, drawers, reader bars sliding |

- Easing: `ease-out-cubic` (`cubic-bezier(0.33, 1, 0.68, 1)`) for everything.
- Animate only `opacity`, `transform` (`translate`, `scale`) and colours. Never animate height or layout. Expand and collapse change
  instantly or use `grid-template-rows: 0fr → 1fr`.
- `prefers-reduced-motion: reduce`: the global rule in §4 reduces every animation to 1ms. The skeleton shimmer stops. Smooth scrolling
  becomes instant. Reader bars appear and disappear without sliding.
- No motion on page load beyond skeleton to content (no staggered entrances and no parallax).
- Theme changes never animate. `data-theme-switching` turns transitions off for one frame.

---

## 14. Accessibility checklist (every phase)

- WCAG AA contrast with the tokens as specified (§3.3). Don't put secondary text on `surface-container-highest`.
- Every interactive element:
  - is reachable by keyboard,
  - shows a focus ring,
  - has an accessible name,
  - is at least 48×48 on touch, or 44 for the app's circle buttons.
- Icon-only controls always have an `aria-label` in Arabic.
- Menus, dialogs, tabs, comboboxes, switches and radiogroups follow the ARIA patterns in §11.
- State is never shown by colour alone: unread has a dot plus text, selection has an inverted fill or weight, errors have an icon plus text.
- Live updates: toasts are announced (sonner uses `aria-live`). Form errors use `role="alert"`. A `LoadMore`
  that appends results announces «تم تحميل {n} نتائج» in a polite live region.
- Language and direction are set once on `<html>`. User text uses `dir="auto"` (§5.1).
- Zoom to 200% without horizontal scrolling. Text sizes are in rem.

---

## 15. Logo, favicon, app icons, OG image, `<head>`

The source files are in `sard-app`:

| File | Content |
|---|---|
| `assets/brand/logo_mark.png` | 1415×618, the white «سرد» wordmark on transparent |
| `tool/brand/notification_mark.png` | 453×496, the feathered «س» alone |
| `tool/brand/icon_foreground.png` | 1024×1024, the full «سرد» wordmark (the Android adaptive icon's foreground) |
| `tool/brand/icon_full.png` | 1024×1024, the wordmark on `#1A88FC`; this is the app's launcher and iOS icon |

The Android adaptive icon is the «س» on `#1A88FC`.

The current web assets are wrong:

- `favicon.ico` is 32×18, not square.
- `apple-touch-icon` points to `/logo.png`, a 362×202 white mark on transparent. iOS shows a black tile.
- `/logo.png` is also the Organization logo in the JSON-LD (`src/utils/seo.js`) and the worker's fallback image. Google shows
  such logos on white, where a white mark is invisible.

**Regenerate all of them (Phase 0A).** Write the commands into `scripts/brand/make-icons.sh`, so the result can be
reproduced, and commit the outputs in `public/`.

### 15.1 Logo SVG

Preferred: ask the owner for the original vector of the wordmark. Failing that, trace it:

```bash
apt-get install -y potrace            # not installed in the dev container today
convert sard-app/assets/brand/logo_mark.png -alpha extract -threshold 50% -negate logo.pbm
potrace logo.pbm -s --flat -o logo.svg
```

- Clean up the SVG: keep the `viewBox`, drop the width and height, set `fill="currentColor"`.
- Check it by overlaying it on the PNG at 4×. Also check at 26px.
- Ship it as `src/ui/brand/LogoMark.jsx` and as `public/favicon.svg` (see below).
- Fallback if tracing fails: tinted PNGs at 1×, 2× and 3× of 26px height:
  `convert logo_mark.png -fill '#1A88FC' -colorize 100% -resize x52 logo-accent@2x.png`.

### 15.2 Favicon and icons

| File (in `public/`) | Source and how to make it |
|---|---|
| `favicon.ico` (16, 32, 48) | The «س» (`notification_mark.png`) in white, at about 62% of a `#1A88FC` rounded square (radius 22%). Build a 512 master: `convert -size 512x512 xc:none -fill '#1A88FC' -draw 'roundrectangle 0,0 511,511 112,112' \( notification_mark.png -resize 320x320 \) -gravity center -composite fav-512.png`. Then `convert fav-512.png -define icon:auto-resize=48,32,16 favicon.ico` |
| `favicon.svg` | The same design as an SVG (if §15.1 produced a vector of «س», or trace `notification_mark.png` the same way). Modern browsers prefer it |
| `apple-touch-icon.png` (180) | `convert icon_full.png -resize 180x180 apple-touch-icon.png` (full bleed; iOS rounds it) |
| `icon-192.png`, `icon-512.png` | `icon_full.png` resized. Manifest `purpose: "any"` |
| `icon-maskable-512.png` | The wordmark (`icon_foreground.png`) on a full-bleed `#1A88FC` square, inside the 80% safe zone, as the Android adaptive icon is |
| `logo.png` (same URL) | 512×512, `#1A88FC` wordmark on white, centered at about 70% width. This fixes the invisible Organization logo. Keep the URL: `seo.js` and the worker point to it |
| `og-default.jpg` (same URL) | Below |

- Why the «س» for the favicon: the full wordmark was trial-rendered and is unreadable at 16px. The «س» reads at 16 and 32.
- `public/vite.svg` can go.
- `public/manifest.webmanifest`:

```json
{
  "name": "سرد",
  "short_name": "سرد",
  "lang": "ar",
  "dir": "rtl",
  "start_url": "/",
  "display": "browser",
  "background_color": "#121212",
  "theme_color": "#121212",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "related_applications": [{ "platform": "play", "id": "com.sardnovels.app" }],
  "prefer_related_applications": true
}
```

`display: browser` means no PWA install. `prefer_related_applications` points Android Chrome to the Play app (D7).

### 15.3 OG default image

- Keep the same URL, `/og-default.jpg`: the worker and `seo.js` use it, and the worker checks it is an image.
- Design: 1200×630 `#121212` with the accent wordmark about 200 tall, and under it «منصة الروايات العربية» in Tajawal 800
  `#F5F5F5` 56px. Keep a 64px safe margin.
- Make it by rendering `scripts/brand/og-default.html` with Playwright at 1200×630, so it uses the real web fonts. Save as JPEG
  quality 85 under 150 KB.
- Social caches keep the old image for a while. That is accepted, because the alternative is a worker deploy.

### 15.4 `index.html` head (Phase 0A)

- Replace the three icon links with:

```html
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
```

- Add the viewport, `color-scheme` and `theme-color` metas and the no-flash script from §2.3.
- Leave everything marked `data-rh` and the "no canonical here" comment exactly as they are.

---

## 16. SEO guardrails for UI work

- URLs, route params and query params (`q`, `page`, `sorting`, `completed`, `tab`, `post`, `UserId`, `token`, `until`,
  `permanent`, `error`) do not change. The novel page's tabs stay in-page state.
- Each indexable page keeps its `PageMeta` or Helmet output byte for byte: title, description, canonical, robots, OG/Twitter and
  JSON-LD. Moving a page into a new layout must not drop or duplicate tags. The build specs compare them.
- Exactly one `h1` per page, in `<main>`. Pages that have none today (home, novel, profile, library, dashboard, editor) get
  one.
  - Home's h1 is visually hidden: «اكتشف الروايات العربية على سرد», the same as the worker's.
  - The novel page's h1 is the title.
  - The profile's h1 is the display name.
- Content links are `<a href>`: tiles, rows, chapter rows, genre chips, breadcrumbs, pagination, «عرض الكل», author names and
  footer links. `onClick` navigation is only for actions that are not links.
- Server output is untouched. `cloudflare-worker/seo-worker.js` is out of scope. Its breadcrumbs and h1s are the
  reference the SPA mirrors.
- After deploying a phase with indexable pages, run the Googlebot curl check from `CLAUDE.md` on one URL of each
  touched route.

---

## 17. Enforcement

**`scripts/check-design.mjs`** (Phase 0B). Since Phase 7 it runs over every source file under `src/` (until then, over
`src/ui/**` and the files each phase added to its list). It fails on:

- hex or `rgb(` in `className`, or `style` colours,
- `bg-[#`, `text-[#`, `border-[#`,
- `text-white`, `bg-black`, and any Tailwind palette utility (`gray-800`, `red-500`, …): since Phase 7 theme.css removes
  the palette, so such a class would style nothing,
- `font-semibold`, `font-black`, `font-light`, `tracking-`, `uppercase`, `italic` (except in the reader and editor),
- `text-[\d` (arbitrary font size),
- `shadow-` other than `shadow-floating`,
- physical utilities: `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`, `rounded-l`,
  `rounded-r`, `border-l`, `border-r`,
- imports of `react-icons`, `material-symbols`, `@fontsource/noto-sans-arabic`, `@fontsource/cairo`, `swiper`,
- `onClick={() => navigate(` on elements that render text links (warning).

Add it to `npm run lint:design`. Run it in each phase's checks.

**Visual harness** (Phase 0B):

- `tests/visual/*.spec.js`, using the API fixtures in `tests/visual/fixtures/`, made from mocked JSON like the existing specs.
- It takes screenshots at 390×844 and 1440×900, in dark and in light (via `sard-theme-preview`).
- It fails on any `console.error` or `pageerror`.
- The `/__ui` style-guide route (dev builds only, not in `routes.jsx` for production) renders every primitive in every state, for
  the harness and for review.

---

## 18. Open decisions (owner's decision log)

In each case below I picked a default so the work can start. The reasons are given.

| # | Decision | Default chosen | Why | Alternative |
|---|---|---|---|---|
| D1 | Theme on first visit | Follow the OS (`system`); dark if unknown | The web convention; honours the visitor's setting; dark fallback = the app default and today's look | Dark for everyone, like the app |
| D2 | When light mode reaches visitors | Behind `VITE_THEME_SWITCHING` until Phase 7, when every page is migrated. **Done in Phase 7:** the flag is `1` in `.env`, and the forcing of unmigrated routes is gone | No mixed half-old, half-new light pages | Turn it on after Phase 3. Unmigrated routes are forced dark through `legacy: true`, which is already built in, so this costs one line |
| D3 | Bottom nav labels | Icon-only, as in the app, with `aria-label`s | Same identity and muscle memory as the app | Add `label-sm` labels under the icons. Web first-timers from search may not know the compass and library icons |
| D4 | Three light-mode contrast fixes (`accent-text #0A66C2`, `error #C4262D`, new `outline-strong #808086`) | Web uses them now | App values fail AA inside cards and for control borders | Port them back to the app so both match exactly |
| D5 | Reader features | **Lead's override:** keep auto-next (a switch, off by default, with a visible countdown), focus mode, and custom colours as a fourth «مخصص» theme. Fonts are Naskh, Tajawal and Amiri: saved `noto`, `cairo` and `scheherazade` map to Naskh. Saved size 18 becomes 20 | The redesign restyles and removes no feature while the owner is away; the font map keeps everyone's setting working | Drop them to match the app (the owner's call later) |
| D6 | Reader font hotfix | In Phase 0A, map the reader's `noto` option to Noto Naskh 400 | Today it renders Noto Sans Arabic **ExtraBold** for all chapter text (only the 800 face is loaded) | Wait for Phase 1C |
| D7 | Web manifest | `display: browser` + `prefer_related_applications` (Play) | Push readers to the real app; no half-PWA | A PWA with `standalone` |
| D8 | Favicon | The «س» mark on blue; the apple-touch and manifest icons use the full wordmark icon | The wordmark is unreadable at 16px | The wordmark everywhere |
| D9 | `/og-default.jpg` and `/logo.png` | Regenerate in the new identity at the same URLs | The old navy gradient is off-identity, and the white logo is invisible as the Organization logo | Keep the old images |
| D10 | Titles for auth, account and studio pages | Add `PageMeta` with a real `title` and `robots="noindex"` to auth, settings, notifications, studio and editor pages | They show the default title today; noindex keeps them out of search | Leave as is |
| D11 | Folder for primitives | `src/ui/`, not `src/components/ui/` | `Button.jsx` vs the legacy `button.jsx` would clash on case-insensitive disks | Rename the legacy files first |
| D12 | Headless UI library | None. Native `<dialog>`, Popover API and `@floating-ui/dom` (already in the lockfile) | Small bundle; native focus handling | Radix or Headless UI |
| D13 | Footer | On every standard page, mobile included, with the theme control and SEO links | Guests need a theme control; crawlable links to about, android, help and legal | No footer on mobile, as in the app |
| D14 | Noto Naskh version | Pin `@fontsource/noto-naskh-arabic@5.3.0` exactly | 5.3.1 is only a week old (2026-12-06) | Take 5.3.1 after 2026-12-20 |
| D15 | Novel page tabs | In-page state; no new `?tab` param | No new URLs, so the SEO surface stays the same | Add `?tab=` |
| D16 | Swiper | Replaced by CSS scroll-snap shelves | One less dependency; native scrolling | Keep Swiper on the home page |
| D17 | Studio entry | Desktop header shows «استوديو الكتابة» to every signed-in user; the mobile header pen shows only for authors (as in the app) | Recruits new writers on desktop and keeps the mobile header calm | Authors only everywhere |
| D18 | Home «رواية الأسبوع المميزة» | Kept as the first home section (the build spec asserts it) | It is existing editorial content | Drop it and update the spec's marker to the new h1 |
| D19 | Light-mode contrast of tonal areas: the auth panel (`surface-container-low` on `surface`, 1.04:1) and filled fields on cards (`surface-container-high` on `surface-container`, 1.06:1; 1.12:1 on the auth panel) | **Decided in Phase 7: tone, not lines.** Two web tokens (§3.1): `field`, the fill of every filled text input, is one step darker in light (`#E4E4E7`: 1.15:1 on a card, 1.27:1 on the page, about the step the app's own fields have on its page); `panel`, the sign-in panel from 768, is one step up in light (`surface-container`, 1.10:1, like every card). Dark keeps its values; the reader's page themes keep their own `surface-container-high` for fields | A hairline would break §1's "tone, not lines", and `outline-variant` is itself only 1.08:1 on a light card, so it wouldn't mark a field; one token per role changes the fields and the panel everywhere at once, and nothing else | An `outline-variant` border on light panels and fields (rejected above) |
