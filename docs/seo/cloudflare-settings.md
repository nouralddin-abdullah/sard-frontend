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

## 2. Nothing else is required for the first crawler fixes

The other crawler fixes of 2026-12 are in code and go live with the normal deploys:

- `cloudflare-worker/` (http -> https on the worker's routes, `/delete-account`, 404s, sitemap): `npx wrangler deploy`
  from `cloudflare-worker/` (also adds the `/delete-account*` route; see `cloudflare-worker/DEPLOYMENT.md`).
- `public/_headers` and `public/_redirects` (noindex headers, the home page's canonical header, `/explore`): Cloudflare
  Pages applies them with the next deploy of `main`.

No cache purge is needed: the worker runs before its edge cache and now answers http with the redirect before looking
anything up, so the http copies cached before the change are never served again.

## 3. Let PerplexityBot in (required for P2-1; the lead applies it)

**Applied 2026-12-20** through the Cloudflare API: WAF custom rule `1ee664544eab44fb87062ae98d223a8f`, exactly as below.
PerplexityBot then got 200 on /android, /about and a novel (it was 403); GPTBot and ClaudeBot still get 403. To undo
it, delete that rule (Security, WAF, Custom rules).

**Policy (lead's decision, 2026-12-13):** AI search and answer crawlers that cite and link their sources are welcome;
AI training crawlers stay as they are (blocked).

**What blocks it.** Read-only Cloudflare API calls on 2026-12-13 (zone `sardnovels.com`, Free plan):

- `GET /zones/{zone_id}/bot_management`: `ai_training: "disallow"` with `bot_preference_sync_enabled: true`,
  `ai_search: "disabled"`, `ai_user: "only_on_ad_pages"`, `ai_bots_protection: "disabled"`, `fight_mode: false`,
  `is_robots_txt_managed: true`. In the dashboard that is **Security, Settings, Bot traffic, AI Crawler and Agent
  access policies**: Training = *Disallow*, Search = *Allow*, Agent = *Block on pages with ads*. With Bot Preference
  Sync on, Training = Disallow does more than write `robots.txt`: it also blocks "AI training crawlers" at the edge.
- The zone has no WAF custom rules (`http_request_firewall_custom` has no entrypoint) and no IP or user-agent rules.
- Security events (GraphQL `firewallEventsAdaptive`): every 403 for PerplexityBot, GPTBot, ClaudeBot and GoogleOther
  comes from one managed rule, source `firewallManaged`, description **«Block AI training crawlers for Bot Preference
  Sync disallow»** (ruleset `3e677e63d4e9479382576f3fa66279e7`, rule `6f906b86376f49cea265be5acc45b807`, in the
  `http_request_sbfm` phase). Cloudflare counts PerplexityBot among the training crawlers, so the Training policy
  blocks it although `robots.txt` allows it and Perplexity uses it for search answers with links. Blocked requests with
  its user agent came from a cloud provider's network on 2026-12-08, so the real crawler is being turned away.
- Not blocked (200, the app's shell until the worker update ships): OAI-SearchBot, ChatGPT-User, Claude-SearchBot,
  Claude-User, Perplexity-User, DuckAssistBot. GPTBot and ClaudeBot get the same 403 as PerplexityBot (intended).

**The change: one WAF custom rule that lets PerplexityBot skip that edge block.** Don't change the Training policy:
*Allow* there would also let GPTBot, ClaudeBot, CCBot and the other training crawlers in.

1. Dashboard: sardnovels.com, **Security**, **Security rules**, **Create rule**, **Custom rules** (older dashboard:
   **Security**, **WAF**, **Custom rules**, **Create rule**).
2. Rule name: `Allow PerplexityBot (AI search that cites and links)`.
3. When incoming requests match: **Edit expression**:

   ```
   (http.user_agent contains "PerplexityBot")
   ```

4. Then take action: **Skip**. WAF components to skip: **All Super Bot Fight Mode rules** only (the block runs in
   that phase). Leave **Log matching requests** on.
5. Deploy. It is the zone's only custom rule, so its place in the list doesn't matter.

The same through the API, if the dashboard doesn't offer the Super Bot Fight Mode option on the Free plan (creates the
zone's custom-rules entrypoint, which doesn't exist yet):

```
PUT https://api.cloudflare.com/client/v4/zones/{zone_id}/rulesets/phases/http_request_firewall_custom/entrypoint
{"rules": [{"description": "Allow PerplexityBot (AI search that cites and links)",
            "expression": "(http.user_agent contains \"PerplexityBot\")",
            "action": "skip", "action_parameters": {"phases": ["http_request_sbfm"]},
            "logging": {"enabled": true}}]}
```

Why this is safe: custom rules run before the `http_request_sbfm` phase, and the skip only lifts the rules of that
phase, which on this zone is the training-crawler block. Security level, Browser Integrity Check, the managed WAF
rules and DDoS protection still apply. Anyone can send that user agent, but a normal browser gets through anyway, so
the rule lets nobody in who couldn't already read the site. (To accept only Perplexity's own addresses, add
`and ip.src in $perplexitybot` with an IP list built from `https://www.perplexity.com/perplexitybot.json`; that list
has to be kept up to date by hand.)

Check (after the change; the worker update makes the 200 a rendered page with `X-Rendered-By: Cloudflare-Worker`):

```bash
PPX="Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)"
GPT="Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)"
curl -s -o /dev/null -w "PerplexityBot %{http_code}\n" -A "$PPX" https://www.sardnovels.com/android   # 200 (was 403)
curl -s -o /dev/null -w "GPTBot %{http_code}\n" -A "$GPT" https://www.sardnovels.com/android          # still 403
```

Security, Events should then show the PerplexityBot requests as *Skip* on the new rule, and GPTBot/ClaudeBot still as
*Block* by «Block AI training crawlers for Bot Preference Sync disallow».

## 4. Optional: crawler HTML for the home page with a query string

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

## 5. Optional: let Petal Search in (owner's decision; nothing is required)

**Today (2026-12-13):** the live `/robots.txt` starts with Cloudflare's managed block, which has `User-agent: PetalBot`
and `User-agent: Baiduspider` with `Disallow: /` (in its "Training crawlers" list). The edge doesn't block them: a GET
with each user agent got the site. Since SEO batch 3, `public/robots.txt` says the same and the SEO worker renders no
page for them (`indexing-decisions.md`), so all three agree. Baiduspider brings nothing to an Arabic site and stays out.

Petal Search is the search engine of Huawei phones that ship without Google. If the owner wants Sard there:

1. Dashboard: sardnovels.com, **AI Crawl Control** (Crawlers): set **PetalBot** to **Allow**. Then fetch
   `https://www.sardnovels.com/robots.txt` and check that the managed block no longer has a `User-agent: PetalBot`
   group. If it still has one, the managed block can't make that exception: the alternative is turning off Cloudflare's
   managed robots.txt and moving the rules it adds (the `Content-Signal` line and the training-crawler groups) into
   `public/robots.txt`, which is a bigger change to decide on its own.
2. In the repository, in the same change: delete the PetalBot group from `public/robots.txt` and add `petalbot` back to
   `CRAWLER` in `cloudflare-worker/seo-worker.js` (and to the test lists in `cloudflare-worker/tests/`); deploy the worker
   and `main`.

Check: the live `/robots.txt` has no PetalBot group, and
`curl -sI -A "Mozilla/5.0 (compatible; PetalBot;+https://webmaster.petalsearch.com/site/petalbot)" https://www.sardnovels.com/android | grep -i x-rendered-by`
shows `Cloudflare-Worker`.
