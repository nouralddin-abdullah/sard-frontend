# SEO worker: deployment

`seo-worker.js` answers search engines and link-preview bots with server-rendered HTML for the public pages
(Home at `/`, Landing at `/about`, genres, author profiles, novels, chapters, novel wikis, the legal pages, the
account deletion page, and the Android app's production page), builds `sitemap.xml`, and serves the novels' share
images under `/api/og/`. `/home`, `/home/`, and `/about/` return a universal query-preserving 301 for every visitor
before caching or crawler detection, and any `http://www.sardnovels.com/...` request gets a 301 to the same `https`
URL. Other non-crawler requests pass through to the React app. The worker reads the public API (`API_URL` in
`wrangler.toml`) with GET requests only.

What the worker doesn't do is in the Pages files, deployed with the app from `main`: `public/_headers` (`noindex` for
private and not-indexed pages, the home page's canonical header) and `public/_redirects` (`/explore` -> `/search`, and
the legacy redirects as a fallback). Zone settings for the owner: `docs/seo/cloudflare-settings.md`.

## Deploy

Since 2026-12-24 a merge to `main` deploys the worker by itself (Workers Builds: root directory `cloudflare-worker`,
build command `cd .. && npm ci`, deploy command `npx wrangler deploy`; settings and logs in the Cloudflare dashboard,
Workers & Pages > `sard-seo-worker`). The app deploys on its own through Pages, so the two can go live a minute or two
apart. By hand, when needed:

```bash
npm ci                      # at the repo root: the worker's build step uses its node_modules
cd cloudflare-worker
npx wrangler login          # once
npx wrangler deploy
```

`wrangler deploy` also applies the routes listed in `wrangler.toml` (no dashboard step needed):

| Route | Serves |
| --- | --- |
| `www.sardnovels.com/` | Home (exact URL only; this does not route the whole site) |
| `www.sardnovels.com/home*` | permanent redirect to `/` for every visitor |
| `www.sardnovels.com/about*` | Landing for crawlers; `/about/` permanently redirects to `/about` |
| `www.sardnovels.com/genre/*` | genre pages, including `?page=N` |
| `www.sardnovels.com/profile/*` | member profiles |
| `www.sardnovels.com/novel/*` | novels, chapters and novel wikis |
| `www.sardnovels.com/api/og/*` | share images |
| `www.sardnovels.com/cdn/covers/*` | the novels' standard covers for the web app (`serveCover`: the bucket's file, a year in the edge cache) |
| `www.sardnovels.com/sitemap*` | `sitemap.xml` (and `sitemap-N.xml` past 50,000 URLs) |
| `www.sardnovels.com/privacy*` | the privacy policy |
| `www.sardnovels.com/terms*` | the terms of use |
| `www.sardnovels.com/guidelines*` | the community guidelines |
| `www.sardnovels.com/android*` | the Android app's production page |
| `www.sardnovels.com/completed*` | the complete novels by genre («روايات مكتملة») |
| `www.sardnovels.com/authorsbenefits*` | «مميزات الكتّاب» (texts from `src/content/authors-benefits-page.js`) |
| `www.sardnovels.com/earnings*` | «نظام الأرباح» (texts from `src/content/earnings-page.js`) |
| `www.sardnovels.com/delete-account*` | what deleting an account does (texts from `src/locale/ar/account.json`) |

### Order with the web app: the worker first (cover proxy)

The web app asks for every standard cover at `www.sardnovels.com/cdn/covers/...` from its first deploy with Phase 1B
(`COVER_PROXY_ENABLED` in `src/utils/cover-image.js`); there is no switch to turn on later. Until this worker's route
answers, each cover fails once in the browser and the page falls back to the bucket's r2.dev URL: the covers still
show, but later than before. So, in this order:

1. Deploy the worker: `npx wrangler deploy` (from `cloudflare-worker/`).
2. Check that a real cover comes through the site as WebP:

   ```bash
   curl -sI https://www.sardnovels.com/cdn/covers/novel-covers/9a38d320-0b80-440c-9631-bfd16b39fafd/93d70e30d6824cf2bf5ca9a9569b405c/320.webp
   # HTTP/2 200, content-type: image/webp, cache-control: public, max-age=31536000, immutable,
   # content-security-policy: default-src 'none', x-rendered-by: Cloudflare-Worker
   ```

   Any other answer (404, 502, or a page without `x-rendered-by`): don't deploy the app; fix the route first.
3. Then deploy the web app.

The worker imports the genre names, the wiki thin-page rule, the legal pages' titles and the Android beta page's texts
from `../src/utils/`, so deploy from a full checkout. Before bundling, wrangler runs `build-legal-pages.mjs` (`[build]`
in `wrangler.toml`): it makes the legal pages' HTML from the texts in `../src/content/legal/` with micromark (from the
root's `node_modules`) into `dist/legal-pages.js`, which isn't committed. A change to a legal text reaches crawlers
with the next `wrangler deploy`.

## Check it as Googlebot

```bash
UA="Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
curl -s -A "$UA" https://www.sardnovels.com/genre/fantasy | grep -E "<title>|canonical|robots"
curl -s -A "$UA" -o /dev/null -w "%{http_code}\n" https://www.sardnovels.com/genre/unknown   # 404
curl -s -A "$UA" https://www.sardnovels.com/sitemap.xml | head
curl -s -o /dev/null -D - https://www.sardnovels.com/sitemap.xml | grep -i '^x-sard'                   # X-Sard-Sitemap: api (the backend's copy) or worker
curl -s -A "$UA" https://www.sardnovels.com/privacy | grep -E "<title>|canonical|<h1>"
curl -s -A "$UA" https://www.sardnovels.com/android | grep -E "<title>|canonical|<h1>|og:image\""
curl -s -A "$UA" https://www.sardnovels.com/authorsbenefits | grep -E "<title>|canonical|<h1>"
curl -s -A "$UA" https://www.sardnovels.com/earnings | grep -E "<title>|canonical|<h1>"
curl -s -A "$UA" https://www.sardnovels.com/delete-account | grep -E "<title>|canonical|<h1>"
curl -s -A "$UA" -o /dev/null -w "%{http_code} %{redirect_url}\n" http://www.sardnovels.com/genre/fantasy   # 301 https://...
curl -s -A "$UA" -o /dev/null -w "%{http_code}\n" "https://www.sardnovels.com/novel/%20"                  # 404
curl -sI https://www.sardnovels.com/genre/fantasy       # a normal visitor: the app, no X-Rendered-By header
# A cover through the site (Phase 1B; the app asks for covers here from its first deploy with 1B, and falls back to the
# bucket's r2.dev URL if this fails; see "Order with the web app"): 200 image/webp, Cache-Control "public,
# max-age=31536000, immutable"; the second request is served from the edge cache. Anything that isn't a standard cover
# file is a 404; a file the bucket doesn't have is a 404 cached for a minute.
curl -sI https://www.sardnovels.com/cdn/covers/novel-covers/9a38d320-0b80-440c-9631-bfd16b39fafd/93d70e30d6824cf2bf5ca9a9569b405c/320.webp
curl -s -o /dev/null -w "%{http_code}\n" https://www.sardnovels.com/cdn/covers/profile-images/x.webp           # 404
```

Since SEO batch 2 the crawler pages also go to the AI search and answer crawlers (OAI-SearchBot, ChatGPT-User,
Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, DuckAssistBot, MistralAI-User), and a renamed novel's old slug is one
301 to its current page (Cloudflare blocks PerplexityBot until the rule in `docs/seo/cloudflare-settings.md` §3 is
added):

```bash
OAI="Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot"
curl -sI -A "$OAI" https://www.sardnovels.com/android | grep -i x-rendered-by                  # Cloudflare-Worker
curl -s -A "$UA" -o /dev/null -w "%{http_code} %{redirect_url}\n" \
  "https://www.sardnovels.com/novel/5a837-%D8%A7%D9%84%D8%B9%D8%A7%D9%84%D9%85-%D8%A7%D9%84%D9%85%D8%B8%D9%84%D9%85"   # 301 to the current slug
```

Since SEO batch 3 a page address with a trailing slash is one 301 to the address without it, the home, landing and
genre lists show covers, genre pages link their newest novels, near-duplicate novels are `noindex`
(`docs/seo/indexing-decisions.md`), and the sitemap has image entries:

```bash
curl -s -A "$UA" -o /dev/null -w "%{http_code} %{redirect_url}\n" "https://www.sardnovels.com/genre/fantasy/?x=1"   # 301 .../genre/fantasy?x=1
curl -s -A "$UA" -o /dev/null -w "%{http_code} %{redirect_url}\n" https://www.sardnovels.com/about/                  # 301 .../about (one hop)
curl -s -A "$UA" https://www.sardnovels.com/genre/fantasy | grep -c '<img '                                          # covers
curl -s -A "$UA" https://www.sardnovels.com/sitemap.xml | grep -c '<image:image>'                                   # one per novel
curl -s -A "$UA" "https://www.sardnovels.com/novel/5d095-%D9%81%D9%8A-%D8%B9%D8%A7%D9%84%D9%85-%D9%B1%D8%AE%D8%B1" | grep -E 'name="robots"'   # noindex, follow
```

PetalBot and Baiduspider get the app since batch 3 (robots.txt keeps them out).

Crawler pages carry `X-Rendered-By: Cloudflare-Worker` and `Cache-Control: public, max-age=3600`. A page built
while part of the API failed also carries `X-Sard-Partial: 1` and is cached for five minutes only.

## Caching

Crawler HTML, the sitemap, the novel list behind renamed slugs, the links between novels and the near-duplicates
(`/__seo-worker/novel-catalog-v3.json`) and the novels' covers (`/__seo-worker/novel-covers-v1.json`; internal cache
keys) are cached at the edge for an hour, share images for a week (the `?v=` in `og:image`
changes with the cover). To see a change sooner, purge the URL in the Cloudflare dashboard (Caching, Configuration,
Custom Purge).

## Tests

```bash
npm test        # in cloudflare-worker/: builds dist/legal-pages.js, then node --test tests/*.mjs (Node 22+)
```

They run the worker in Node with a fake API (no network) and read `wrangler.toml`, `public/_headers`,
`public/_redirects` and the app's route list.

## Local testing

```bash
npx wrangler dev --local --upstream-protocol https --var API_URL:https://api-sareed.runasp.net
curl -s -A "$UA" http://127.0.0.1:8787/genre/fantasy
```

`wrangler dev` hands the worker the first route's host (`www.sardnovels.com`) with the scheme of `--upstream-protocol`;
without `https` the worker sees `http://www.sardnovels.com/...` and answers every request with its http -> https 301.
wrangler only rebuilds when the legal texts change (`watch_dir` in `wrangler.toml`): restart it after editing
`seo-worker.js` or `src/utils`. Requests that the worker passes through go to the live site, so test the crawler pages locally and the pass-through
on the live site. Locally every path reaches the worker (there are no routes), so `/?utm_source=x` renders the home
page here while in production it never reaches the worker. To compare a local run with the baseline:
`node ../scripts/seo-check/check.mjs ../scripts/seo-check/urls.txt --base http://127.0.0.1:8787 --ua googlebot --compare
../scripts/seo-check/baseline-2026-12-13.json`.

`public/_headers` and `public/_redirects` can be checked locally with the Pages engine: `npm run build` at the root,
then `npx wrangler pages dev dist` and `curl -sI http://127.0.0.1:8788/login` (expect `x-robots-tag: noindex`).

## Troubleshooting

- `npx wrangler tail` shows the worker's logs (failed API calls are logged with their path).
- A route not answering: check Workers & Pages, the worker, Settings, Domains & Routes.
