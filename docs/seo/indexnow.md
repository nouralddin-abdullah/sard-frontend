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

## How it works

`.github/workflows/indexnow.yml` runs `scripts/indexnow/submit.mjs` every hour (at :23). Each run:

1. Reads the live `https://www.sardnovels.com/sitemap.xml`, all parts of it once it is an index. The sitemap is the
   list of pages we want indexed (canonical, no `noindex`, no drafts), whoever builds it: the worker today, the
   backend later, at the same address.
2. Compares it with the copy the last run saved in the Actions cache.
3. Sends every page that is new, whose `<lastmod>` moved, or that left the sitemap (it now answers 404 or 301, which
   the engines want to hear about too) in one `POST https://api.indexnow.org/indexnow`, at most 10,000 URLs each.
4. Saves the new copy only when the engines answered 200 or 202.

A normal hour sends 0 to 10 URLs. Between 2026-12-15 and 2026-12-21 the sitemap gained 156 pages, moved 12 dates and
lost 9 chapters; `lastmod` doesn't move on views or comments.

**The key** is `1f34d58021d047e0b78cca4c843db9c3`, served from `public/1f34d58021d047e0b78cca4c843db9c3.txt` at
`https://www.sardnovels.com/1f34d58021d047e0b78cca4c843db9c3.txt`. The key is public on purpose: the engines check
that the file on the site holds it, which proves the submitter controls the site. To rotate it, add a new file,
change `KEY` in `scripts/indexnow/indexnow.mjs`, and remove the old file a few weeks later. A test checks that the
file and the constant agree.

## What it refuses to do

The protocol asks sites not to send the whole site at once, not to send changes from before IndexNow was set up, and
not to resend unchanged pages. So:

- **The first run sends nothing.** With no saved copy it only saves the sitemap; sending starts with the next change.
- **A partial sitemap is skipped.** When the worker built the sitemap without some of its data (`X-Sard-Partial: 1`),
  the run sends and saves nothing and warns; the next run compares against the same copy, so nothing is lost.
- **A change too large for an ordinary hour stops the run** (exit 1, nothing sent or saved):
  more than 5% of the pages (at least 50) gone, more than 10% (at least 200) with a moved date, or more than half of
  the sitemap new. New pages alone never stop it below that: a writer posting 400 chapters at once is real news.
- A failure (the sitemap or IndexNow unreachable after 3 tries, or a 4xx answer) fails the run and saves nothing.

## When a run fails

Open the run in GitHub (Actions, IndexNow): the job summary and the error line say what happened.

- **Too large a change that is right** (for example, the backend took over the sitemap and writes dates differently,
  or many novels were removed on purpose): run the workflow by hand (Actions, IndexNow, Run workflow) with mode
  `record-only`. It accepts the sitemap as it is now and sends nothing.
- **403 from IndexNow:** the key file isn't served. Check
  `curl -s https://www.sardnovels.com/1f34d58021d047e0b78cca4c843db9c3.txt` prints the key.
- **429:** too many requests; the next hour retries the same difference.
- **A damaged saved copy:** run once with `record-only` to start over.

`dry-run` prints what a run would send and changes nothing. Pull requests that touch the script run it in that mode.
Locally: `node scripts/indexnow/submit.mjs --state /tmp/indexnow/sitemap.json --mode dry-run` (behind a proxy, with
`NODE_USE_ENV_PROXY=1`).

## Checking it works

- The run summaries list each URL sent and IndexNow's answer (200, or 202 while the key is being checked).
- Once the owner has a Bing Webmaster Tools account for the site: Configuration, IndexNow shows the URLs received.

To stop it: disable the workflow (Actions, IndexNow, the "..." menu, Disable workflow). Nothing else depends on it.
