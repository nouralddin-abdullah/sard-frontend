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
deployment), `--delay <ms>`, `--ua googlebot,chrome` (one or both), `--report <file>` saves the comparison as JSON.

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
