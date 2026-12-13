# SEO check

`check.mjs` fetches a list of www.sardnovels.com URLs the way Googlebot and a normal Chrome browser first receive
them (no JavaScript is run), and records what a crawler sees. Run it before and after a change that could affect
search (the web redesign, the SEO worker, routing, redirects) and compare the two runs.

Node 22+, no dependencies, GET requests only, one request at a time with a pause between them (300 ms by default).

## Run

```bash
# Crawl and save a run
node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --out /tmp/seo-now.json

# Crawl and compare with the baseline (exit code 1 when something regressed)
node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --compare scripts/seo-check/baseline-2026-12-13.json

# Compare two saved runs without crawling
node scripts/seo-check/check.mjs --current /tmp/seo-now.json --compare scripts/seo-check/baseline-2026-12-13.json
```

Options: `--base <origin>` resolves the paths in the list (default `https://www.sardnovels.com`; use it for a preview
deployment or a local worker), `--delay <ms>`, `--ua googlebot,chrome` (one or both), `--report <file>` saves the
comparison as JSON.

A run made with another `--base` is compared as if it had been made on the baseline's: its URLs on that base are moved
to the baseline's before comparing, and links to the run's own host count as internal. Absolute URLs in the list
(`http://sardnovels.com/`, ...) are always fetched as written, so they still hit the live site.

```bash
# The SEO worker on this machine (cloudflare-worker/DEPLOYMENT.md, "Local testing"), compared with the baseline
node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --base http://127.0.0.1:8787 --ua googlebot \
  --compare scripts/seo-check/baseline-2026-12-13.json
```

Locally every path reaches the worker (no routes) and what it passes on comes from the live site, so such a run checks
the worker's pages only: `/?utm_source=...` renders the home page locally but not in production, and the Pages files
(`public/_headers`, `public/_redirects`) only show after a Pages deploy (or with `npx wrangler pages dev dist`).

Behind a proxy (`HTTPS_PROXY` set), the script restarts itself with `NODE_USE_ENV_PROXY=1`, which Node's `fetch` needs
to use the proxy. TLS verification stays on.

## URL list

`urls.txt`: one URL or site path per line, `#` starts a comment (kept as the entry's `note`). It covers the pages
with search traffic as of 2026-12-13 and one page of every public URL type, plus the legacy redirects, host and
trailing-slash variants and the 404 cases. Add a URL to the list (and to a new baseline) when a new public URL type
appears.

## What it records

For each URL and user agent:

- every redirect hop (status and `Location`), the final URL and status, and errors;
- headers that matter for crawling: `X-Robots-Tag`, `X-Rendered-By` (set by the SEO worker), `X-Sard-Partial` (the
  worker built the page while part of the API failed), `Cache-Control`, `Content-Type`;
- HTML: `<title>`, meta description, meta robots, `rel=canonical`, `og:title/description/image/url/type`,
  `twitter:card`, JSON-LD `@type`s, `<h1>` texts, `hreflang` links, `lang`/`dir`, the number of internal and external
  links and the internal link patterns (`/novel/{slug}`, `/novel/{slug}/chapter/{uuid}`, `/genre/{slug}?page=`, ...),
  the visible text length, and duplicated meta tags;
- sitemaps: root element, URL count, URL patterns, URLs off `https://www.sardnovels.com`;
- robots.txt: `Sitemap:` lines and the rule groups.

Googlebot and the other bots listed in `cloudflare-worker/seo-worker.js` get the worker's server-rendered HTML on the
public pages; Chrome gets the React app's `index.html` shell, whose title, canonical and tags are only filled in by
JavaScript (react-helmet-async). The Chrome results therefore show the shell and the redirects every visitor gets; check
what the app renders in a browser.

## What counts as a regression

`--compare` reports, per URL and user agent:

- **regression** (exit code 1): the request fails, a different final status, a new redirect hop or a redirect that
  changed status or target, a changed `<title>`, canonical, meta description, meta robots or `X-Robots-Tag`, JSON-LD
  types lost, internal links down by more than 20%, duplicated canonical or meta tags, a changed content type, and for
  sitemaps/robots.txt fewer URLs, lost URL patterns or changed rules;
- **change** (review it): `og:*`, `twitter:card`, `<h1>`, `hreflang`, `lang`/`dir`, `X-Rendered-By`, link patterns no
  longer linked, visible text halved, a page built from partial data;
- **info**: fewer hops, JSON-LD types added, URLs not in the baseline.

Novel and chapter pages change when authors edit them (a new summary changes the description, new chapters add
links), so read a regression on those pages before treating it as a bug. The baseline is a snapshot of the live site
on the date in its name.

## Expected differences after the 2026-12 crawler fixes

Once the worker is deployed, `main` is on Pages and the owner has added the redirect rule
(`docs/seo/cloudflare-settings.md`), a compare with `baseline-2026-12-13.json` reports these on purpose
(`docs/seo/indexing-decisions.md`); anything else is a real regression. Then save a new baseline.

| URL | Expected |
| --- | --- |
| `http://www.sardnovels.com/` (Googlebot) | a new 301 hop to `https://www.sardnovels.com/` (was a 200 over http) |
| `http://sardnovels.com/` | fewer hops: 2 -> 1 (after the owner's redirect rule) |
| `/delete-account` (Googlebot) | the worker's page: title, description, canonical, robots, `X-Robots-Tag`, `X-Rendered-By`, h1, `BreadcrumbList` |
| `/sitemap.xml` | `/leaderboard` gone (pattern lost), `/delete-account` added |
| `/?utm_source=seo-check` | `Link` header with the canonical `https://www.sardnovels.com/` |
| `/login`, `/register`, `/library`, `/dashboard/works` | `X-Robots-Tag` (none) -> `noindex` |
| `/search`, `/search?q=...`, `/leaderboard`, `/help`, `/help/article/*`, `/metwekpeida` | `X-Robots-Tag` (none) -> `noindex, follow` |
| `/explore` | a new 301 hop to `/search`, final URL `/search` |

URLs added to the list on 2026-12-13 after the baseline (reported as "not in the baseline" until the next one):
`http://www.sardnovels.com/genre/fantasy` (301 to https), `/novel/%20` (404 for crawlers), a novel's `/leaderboard` and
`/supporters` (noindex), a chapter with a non-GUID id (404 for crawlers), `/contests/im-special` (noindex), `/explore/`
(301), `/forgot-password`, `/settings`, `/notifications` (noindex).

## Expected differences after SEO batch 2 (2026-12-13)

Compared with `baseline-2026-12-13-after-seo-fixes.json`, the worker of batch 2 changes these on purpose (checked with
the worker under `wrangler dev` on 2026-12-13); anything else is a real regression.

| URL | Expected |
| --- | --- |
| Every novel page | title `novelTitle` («رواية …[ كاملة] - قراءة وتحميل \| سرد»), description `novelDescription` (no writer), og:description with it; og:title the displayed title only (no status the author put in the title, no account name) |
| Every chapter page | description `chapterDescription` («{chapter} من رواية …: …», no writer); og:description with it |
| `/genre/*` (with `?page=N` and the trailing-slash variant) | title «روايات … عربية - اقرأ أونلاين \| سرد» («… عربية - صفحة N \| سرد»), description from `src/content/genre-pages.js` |
| `/`, `/home`, `/home/` | JSON-LD type added: `Organization` |
| `/?utm_source=seo-check` (local run only) | the home page: locally every path reaches the worker (see above) |
| `/sitemap.xml` (against this baseline) | `/leaderboard` gone: a change of the first crawler fixes; the live sitemap has none either (the baseline's crawl still listed it) |

URLs added to the list with batch 2 (reported as "not in the baseline" until the next one): two old slugs of renamed
novels and a chapter under one (301 to the current slug for crawlers), a novel without chapters (`noindex, follow`),
and the chapter titled «.» (`noindex, follow`).

## Expected differences after SEO batch 3 (2026-12-13)

Checked by crawling two copies of the worker under `wrangler dev` against the live API, one before batch 3 and one with
it, and comparing the runs (`--current <with> --compare <before>`). Compared with
`baseline-2026-12-13-after-seo-fixes.json`, a run reports the batch 2 differences above plus these; anything else is a
real regression.

| URL | Expected |
| --- | --- |
| `/genre/fantasy/`, `/novel/a0e72-…/` (the trailing-slash variants in the list) | a new 301 hop to the address without the slash; final URL without it (the page itself, 200) |
| `/genre/*` | more internal links (the genre's newest novels that the page doesn't list) and more text (the longer intro); `<img>` covers, not graded |
| Novel pages | «روايات مشابهة» / «روايات أخرى نشرها …» never link a near-duplicate copy, so a page that linked one links another novel (text length changes a little) |
| `/sitemap.xml` | the near-duplicate copies `/novel/5d095-…` and `/novel/87106-…` and 87106's two chapters gone (4 URLs fewer on 2026-12-13); `image:image` entries, not graded |
| `/`, `/about` | `<img>` covers in the lists, not graded |

The check doesn't grade images, the JSON-LD's properties or the robots.txt groups. Those are covered by the worker tests
(`cloudflare-worker/tests/`) and were checked by hand: the sitemap validated against the sitemaps.org and Google image
schemas with `xmllint`, every JSON-LD block of the crawled pages passed `cloudflare-worker/tests/helpers/schema-org.mjs`,
and every cover thumbnail the lists show answered 200.
