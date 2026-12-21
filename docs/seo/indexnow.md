# IndexNow: telling Bing, Yandex and the others what changed

[IndexNow](https://www.indexnow.org/) lets a site tell search engines that a page was added, changed or removed, so
they crawl it soon instead of guessing. A submission to one engine is shared with all of them: Bing, Yandex, Naver,
Seznam, Yep, Amazon. Google doesn't take part; it reads the sitemap. Bing matters beyond Bing itself: ChatGPT search
and Copilot answer from Bing's index.

## Why not Cloudflare's Crawler Hints

Crawler Hints (Cloudflare's IndexNow) has been on since 2026-12-13, but it sends nothing for Sard's pages.
Cloudflare skips any URL a Worker route serves ("If a Worker route matches the URL, Cloudflare does not send a hint"),
and the SEO worker's routes (`cloudflare-worker/wrangler.toml`) cover the home page, `/novel/*`, `/genre/*`,
`/profile/*`, `/about`, the legal pages and the sitemap. It also needs a cache `MISS` on a cacheable response, which
HTML isn't by default. Leaving it on costs nothing (it can still hint static files), but it is not what tells the
engines about new chapters.

## Where it runs: the backend

The backend sends the changes (`IndexNowWorker` in Sareed-novels-backend, next to the sitemap it builds:
`Sareed-novels-backend/Seo/`). It has the data, it never sees an older copy of the sitemap from another Cloudflare
data center's cache, and the work grows with the site without a CPU limit. Two other places were tried and rejected:

- **An hourly GitHub Actions job** comparing the live sitemap with the last run's copy (it was written and tested).
  GitHub Actions can't run on this account: every job since at least 2026-09-26 fails with "The job was not started
  because your account is locked due to a billing issue" (the CI checks on pull requests too).
- **A Cloudflare cron Worker**: parsing the 595 KB sitemap and comparing it costs about 12 ms of CPU on a fresh
  isolate, over the Free plan's 10 ms, and it grows with the site.

How the backend decides what to send (the backend README has the details):

- Every 10 minutes it reads the sitemap it keeps in memory, which also rebuilds it once its hour is up.
- With each new complete sitemap it sends the pages added, those whose `lastmod` moved, and those removed (they now
  answer 404 or 301) since the last sitemap it sent.
- The first sitemap after the app starts sends only the pages whose `lastmod` is in the two hours before the start,
  never the whole site: IndexNow asks sites not to.
- A partial sitemap is skipped. A change too large for an ordinary hour (more than 5% of pages gone, 10% of dates
  moved, or half the site new) is logged as an error and not sent. A failed send is retried an hour later.
- It runs only in Production.

## The key file (this repository)

The key is `1f34d58021d047e0b78cca4c843db9c3`, served from `public/1f34d58021d047e0b78cca4c843db9c3.txt` at
`https://www.sardnovels.com/1f34d58021d047e0b78cca4c843db9c3.txt` (Pages serves it as a static file; no worker route
covers it). The key is public on purpose: the engines check that the file on the site holds it, which proves the
sender controls the site. The backend has the same key in `appsettings.json` (`IndexNow:Key`).

Without this file every submission fails with 403 (the backend logs it). Check:
`curl -s https://www.sardnovels.com/1f34d58021d047e0b78cca4c843db9c3.txt` prints the key. To rotate the key, add the
new file here first, then change `IndexNow:Key` in the backend, and remove the old file a few weeks later.

## Checking it works

- The backend log: «IndexNow: sent N URLs (added a, changed c, removed r)» and «IndexNow answered 200 (received)»;
  202 means received while the engines check the key, which happens on the first submissions.
- Once the owner has a Bing Webmaster Tools account for the site: Configuration, IndexNow lists the URLs received.
