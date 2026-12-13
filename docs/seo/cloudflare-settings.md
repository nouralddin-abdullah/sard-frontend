# Cloudflare settings for the owner (zone sardnovels.com)

Changes that are zone settings in the Cloudflare dashboard, not code: nothing in this repository can make them, and no
deploy applies them. Each says what to change, why, and how to check it. Observed on 2026-12-13 with GET requests.

## 1. One redirect from the bare domain to https://www (required)

**Done 2026-12-13 16:25 UTC** (with the owner's go-ahead; ruleset version 2). The existing rule «Redirect from root to
WWW» used to match `https://sardnovels.com*` only, so `http://sardnovels.com/` first went to `https://sardnovels.com/`
and then to www. It now matches `(http.host eq "sardnovels.com")` with the target
`concat("https://www.sardnovels.com", http.request.uri.path)`, 301, query string kept. Checked after the change: http and
https on the bare host, with a path, a query string and an encoded Arabic path, each take one 301 to the www page.
www is unaffected. The previous rule: `(http.request.full_uri wildcard r"https://sardnovels.com*")` →
`wildcard_replace(http.request.full_uri, r"https://sardnovels.com*", r"https://www.sardnovels.com${1}")`.

Today `http://sardnovels.com/` takes two hops: `301 https://sardnovels.com/` then `301 https://www.sardnovels.com/`.
`https://sardnovels.com/*` takes one. That is the pattern of Cloudflare's "Redirect from root to WWW" template, which
matches **HTTPS requests only**; plain-http requests to the bare domain are first upgraded to https somewhere else, then
caught by the rule. (Always Use HTTPS is off: `http://www.sardnovels.com/genre/fantasy` reached the SEO worker over http.)

Make the rule match both schemes, so every bare-domain URL is one 301 straight to the canonical address:

1. Dashboard: sardnovels.com, **Rules**, **Redirect Rules**. If a rule redirecting `sardnovels.com` to `www` exists
   (for example from the "Redirect from root to WWW" template), **edit it** rather than adding a second one; otherwise
   **Create rule**, Redirect Rule.
2. Rule name: `Bare domain to https://www (one hop)`.
3. When incoming requests match: **Custom filter expression**, Edit expression:

   ```
   (http.host eq "sardnovels.com")
   ```

4. Then: Type **Dynamic**, Expression:

   ```
   concat("https://www.sardnovels.com", http.request.uri.path)
   ```

   Status code **301**, **Preserve query string** on.
5. Deploy, and keep the rule first in the Redirect Rules list (Redirect Rules run before the SEO worker and Pages).

The same rule as a wildcard pattern, if you prefer the template form: Request URL `http*://sardnovels.com/*`, Target URL
`https://www.sardnovels.com/${2}`, 301, Preserve query string on (`${1}` is the optional `s` of `http*`, `${2}` the
path).

Check (each must be a single 301 to the `www` https URL, query kept):

```bash
for u in http://sardnovels.com/ https://sardnovels.com/ "http://sardnovels.com/genre/fantasy?page=2" "https://sardnovels.com/novel/x?ref=1"; do
  curl -s -o /dev/null -w "$u -> %{http_code} %{redirect_url}\n" "$u"
done
node scripts/seo-check/check.mjs scripts/seo-check/urls.txt --compare scripts/seo-check/baseline-2026-12-13.json
# expected for http://sardnovels.com/: "fewer redirect hops: 2 -> 1"
```

If **Always Use HTTPS** is turned on later (SSL/TLS, Edge Certificates), check `http://sardnovels.com/` again:
Cloudflare applies Always Use HTTPS before Redirect Rules, so it can bring the second hop back. It isn't needed: the SEO
worker now redirects http to https on its routes, and Pages does it for everything else.

## 2. Nothing else is required

The other crawler fixes of 2026-12 are in code and go live with the normal deploys:

- `cloudflare-worker/` (http -> https on the worker's routes, `/delete-account`, 404s, sitemap): `npx wrangler deploy`
  from `cloudflare-worker/` (also adds the `/delete-account*` route; see `cloudflare-worker/DEPLOYMENT.md`).
- `public/_headers` and `public/_redirects` (noindex headers, the home page's canonical header, `/explore`): Cloudflare
  Pages applies them with the next deploy of `main`.

No cache purge is needed: the worker runs before its edge cache and now answers http with the redirect before looking
anything up, so the http copies cached before the change are never served again.

## 3. Optional: crawler HTML for the home page with a query string

`/?utm_source=...` can't reach the worker without routing the whole site through it (route patterns can't contain a
query string; see `indexing-decisions.md`). `public/_headers` gives it a canonical header, which is enough for Google.
If the owner also wants crawlers to get the rendered home page there, a **URL Rewrite Rule** (Rules, Transform Rules,
Rewrite URL) can drop the query string for the home page before the worker routes are matched:

- When: `(http.host eq "www.sardnovels.com" and http.request.uri.path eq "/" and http.request.uri.query ne "")`
- Then: Path: preserve; Query: **Rewrite to** static, empty value.

The browser keeps its URL (with `utm_source`), so client-side analytics still see the campaign; the server, the worker
and the app's HTML request see `/`. Whether a Workers route is matched on the rewritten URL is not documented clearly:
after enabling it, `curl -s -A "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
"https://www.sardnovels.com/?utm_source=x" | grep -E "<title>|canonical"` must show the home title and the canonical
`https://www.sardnovels.com/`; if it shows the app's default title, remove the rule (it does nothing useful then).
