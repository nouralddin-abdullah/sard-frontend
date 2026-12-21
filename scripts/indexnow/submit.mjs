#!/usr/bin/env node
// Tells the IndexNow engines (Bing, Yandex, ...) which pages of the live sitemap were added, changed or removed since
// the copy saved by the last run, then saves the new copy. Run hourly by .github/workflows/indexnow.yml.
//
//   node scripts/indexnow/submit.mjs --state <file> [--mode submit|dry-run|record-only]
//
// submit       send the difference, then save (default). With no saved copy it only saves: IndexNow asks not to send
//              changes from before it was set up, nor the whole site at once.
// dry-run      print what would be sent; send and save nothing.
// record-only  save the sitemap as it is now and send nothing (to accept a change this script found too large).
//
// Exit 1, with nothing sent or saved, when the sitemap or IndexNow fails or the change is too large to send without a
// person looking (unusualChange). A sitemap the worker built without some of its data (X-Sard-Partial) sends nothing,
// keeps the saved copy and warns: the next run compares against the same copy, so nothing is lost.
// In GitHub Actions it sets the step output save=true when it wrote the state file, and writes a job summary.

import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import {
  ENDPOINT,
  KEY,
  KEY_LOCATION,
  SITE,
  SITEMAP_URL,
  STATUS_MEANING,
  USER_AGENT,
  accepted,
  diffSitemaps,
  fromState,
  parseSitemap,
  submissionBodies,
  toState,
  unusualChange,
  urlsToSend,
} from './indexnow.mjs';

const MODES = ['submit', 'dry-run', 'record-only'];
const ATTEMPTS = 3;
const RETRY_MS = 20_000;
const TIMEOUT_MS = 60_000;

const { values } = parseArgs({
  options: { state: { type: 'string' }, mode: { type: 'string', default: 'submit' } },
});
if (!values.state || !MODES.includes(values.mode)) {
  console.error(`usage: submit.mjs --state <file> [--mode ${MODES.join('|')}]`);
  process.exit(2);
}
const { state: statePath, mode } = values;

const inActions = Boolean(process.env.GITHUB_ACTIONS);
const notice = (level, text) => console.log(inActions ? `::${level}::${text}` : `${level}: ${text}`);
const summary = async (markdown) => {
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  }
};
const readable = (url) => {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** fetch with a timeout, retried on network errors and 5xx (not on 4xx: those don't get better by waiting). */
async function request(url, init = {}) {
  for (let attempt = 1; ; attempt++) {
    let failure;
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': USER_AGENT, ...init.headers },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status < 500) {
        return res;
      }
      failure = `HTTP ${res.status}`;
    } catch (error) {
      failure = error.cause?.message || error.message;
    }
    if (attempt >= ATTEMPTS) {
      throw new Error(`${url}: ${failure} (${ATTEMPTS} attempts)`);
    }
    console.log(`${url}: ${failure}; trying again in ${RETRY_MS / 1000} s`);
    await sleep(RETRY_MS);
  }
}

async function getSitemap(url) {
  const res = await request(url, { headers: { Accept: 'application/xml' } });
  if (!res.ok) {
    throw new Error(`${url}: HTTP ${res.status}`);
  }
  return { parsed: parseSitemap(await res.text()), partial: res.headers.get('x-sard-partial') === '1' };
}

/** The live sitemap's pages (every part of an index), and whether any of it was built without all its data. */
async function liveSitemap() {
  const root = await getSitemap(SITEMAP_URL);
  if (!root.parsed.parts) {
    return { urls: root.parsed.urls, partial: root.partial };
  }
  const urls = new Map();
  let partial = root.partial;
  for (const partUrl of root.parsed.parts) {
    if (!partUrl.startsWith(`${SITE}/`)) {
      throw new Error(`sitemap part not on the site: ${partUrl}`);
    }
    const part = await getSitemap(partUrl);
    if (part.parsed.parts) {
      throw new Error(`sitemap part is itself an index: ${partUrl}`);
    }
    for (const [url, lastmod] of part.parsed.urls) {
      urls.set(url, lastmod);
    }
    partial ||= part.partial;
  }
  return { urls, partial };
}

async function savedSitemap() {
  let text;
  try {
    text = await readFile(statePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
  try {
    return fromState(JSON.parse(text));
  } catch (error) {
    throw new Error(`${statePath} is damaged (${error.message}); run the workflow by hand with mode record-only to start over`);
  }
}

async function save(urls) {
  await mkdir(dirname(statePath), { recursive: true });
  await writeFile(statePath, JSON.stringify(toState(urls, new Date().toISOString())));
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, 'save=true\n');
  }
  console.log(`saved ${urls.size} pages to ${statePath}`);
}

/** The engines fetch this file to check the key; a missing or wrong one makes every submission fail with 403. */
async function checkKeyFile() {
  const res = await request(KEY_LOCATION);
  const body = res.ok ? (await res.text()).trim() : '';
  if (body !== KEY) {
    throw new Error(`${KEY_LOCATION} does not hold the key (HTTP ${res.status}); is public/${KEY}.txt deployed?`);
  }
}

async function send(urls) {
  for (const body of submissionBodies(urls)) {
    const res = await request(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(body),
    });
    const meaning = STATUS_MEANING[res.status] || 'unexpected answer';
    if (!accepted(res.status)) {
      const detail = (await res.text()).slice(0, 300);
      throw new Error(`IndexNow answered ${res.status} (${meaning}) for ${body.urlList.length} URLs: ${detail}`);
    }
    console.log(`IndexNow: ${res.status} (${meaning}) for ${body.urlList.length} URLs`);
  }
}

async function main() {
  const { urls: current, partial } = await liveSitemap();
  console.log(`live sitemap: ${current.size} pages${partial ? ' (partial)' : ''}; mode ${mode}`);
  if (partial) {
    if (mode === 'record-only') {
      throw new Error('the sitemap was built without some of its data (X-Sard-Partial); not recording it');
    }
    notice('warning', 'The sitemap was built without some of its data (X-Sard-Partial): nothing sent, the saved copy is kept, the next run tries again.');
    await summary(`## IndexNow\n\nThe sitemap was partial: nothing sent; the next run compares against the same copy.`);
    return;
  }

  const previous = await savedSitemap();
  if (!previous) {
    if (mode !== 'dry-run') {
      await save(current);
    }
    const text = `No saved copy: ${mode === 'dry-run' ? 'a real run records' : 'recorded'} ${current.size} pages and sends nothing (IndexNow asks not to send changes from before it was set up). From the next run on, only what changes is sent.`;
    notice('notice', text);
    await summary(`## IndexNow\n\n${text}`);
    return;
  }

  const diff = diffSitemaps(previous, current);
  const urls = urlsToSend(diff);
  const counts = `added ${diff.added.length}, changed ${diff.changed.length}, removed ${diff.removed.length}`;
  console.log(`since the saved copy (${previous.size} pages): ${counts}`);
  for (const [label, list] of Object.entries(diff)) {
    for (const url of list) {
      console.log(`  ${label}: ${readable(url)}`);
    }
  }
  const list = urls.length
    ? `\n\n<details><summary>URLs</summary>\n\n${urls.map((url) => `- ${readable(url)}`).join('\n')}\n\n</details>`
    : '';

  if (mode === 'record-only') {
    await save(current);
    await summary(`## IndexNow\n\nRecorded ${current.size} pages without sending (${counts}).${list}`);
    return;
  }
  if (urls.length === 0) {
    console.log('nothing to send');
    await summary(`## IndexNow\n\nNo page changed since the saved copy (${current.size} pages).`);
    return;
  }
  const unusual = unusualChange(diff, previous.size, current.size);
  if (unusual && mode === 'submit') {
    throw new Error(`${unusual}: too large to send without a person looking; nothing sent or saved. If the sitemap is right, run the IndexNow workflow by hand with mode record-only to accept it as it is now.`);
  }
  if (mode === 'dry-run') {
    if (unusual) {
      notice('warning', `${unusual}: submit would refuse this`);
    }
    await summary(`## IndexNow (dry run)\n\nWould send ${urls.length} URLs (${counts}).${list}`);
    return;
  }

  await checkKeyFile();
  await send(urls);
  await save(current);
  await summary(`## IndexNow\n\nSent ${urls.length} URLs (${counts}).${list}`);
}

main().catch(async (error) => {
  notice('error', error.message);
  await summary(`## IndexNow failed\n\n${error.message}`).catch(() => {});
  process.exit(1);
});
