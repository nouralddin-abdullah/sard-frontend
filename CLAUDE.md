# Sard web app (sard-frontend)

React web app for Sard (سرد, www.sardnovels.com), an Arabic web-novel platform. Live in production.
Load the `sard` skill for platform context: API, production data, SEO audit, roadmap.

## Stack

Vite 7 SPA, React 19, React Router 7 (routes in the config used by `src/components/common/AppRouter.jsx`),
TanStack Query (hooks per domain in `src/hooks/<domain>/`), Zustand (`src/store/`), Tailwind 4, i18next
(`src/locale/ar`, the only locale), react-helmet-async for page meta, Tiptap for the author editor. ES modules only.
API base URL: `src/constants/base-url.js`. Cloudflare Worker for SEO/OG/sitemap: `cloudflare-worker/`.

## Commands

```bash
npm run dev
npm run build
npm run lint
npm run test:e2e        # Playwright
cd cloudflare-worker && npx wrangler deploy     # SEO worker by hand; a merge to main deploys it (cloudflare-worker/DEPLOYMENT.md)
```

## Rules

- **Sard is Arabic-only; there is no English version and none is planned.** The UI is always Arabic and RTL
  (`src/i18n.js` forces `ar`). Don't build, translate or test English. New user-facing strings go in `src/locale/ar/`
  via i18next (or inline Arabic where the surrounding code does that); there is no `en` locale (removed in the
  redesign's Phase 7).
- The strings are split by area so a page downloads only its own: `translation.json` is the entry's (the shell, the
  common UI, what the novel page and the reader share); `<area>.json` (studio, wallet, account, ...) loads with the
  pages and sheets that import `src/locale/<area>.js` (first import of the file). Put a key in the file of the area that
  uses it; `npm run test:unit` (`scripts/check-strings.mjs`) fails, naming the key, file and page, when a file uses a
  key its page doesn't load.
- Use logical CSS (`ms-`/`me-`/`ps-`/`pe-`, `start`/`end`), not left/right.
- Correctness and stability over speed; no shortcuts. UI work runs as a Design -> Debug -> Redesign loop until no
  issues remain, and is never left half-finished. (From the project's original Copilot instructions.)
- Every indexable page sets its own `<title>`, description, canonical, and OG tags. Never hard-code a canonical in
  `index.html`.
- SEO changes are verified as Googlebot sees them:
  `curl -s -A "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" <url>`, then check status
  code, `<title>`, `rel="canonical"`, and internal links. Known problems and the SSR plan: `sard` skill audit + roadmap.

## Before you say it's done

`npm run build` (it also runs the strings check), `npm run test:unit` and `npm run lint` pass; UI checked in the browser in Arabic (RTL), on mobile and desktop widths; for SEO work, the
Googlebot curl check above passes.
