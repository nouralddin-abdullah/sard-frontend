// Unit tests for the cover URLs (cover-image.js): npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COVER_PROXY_ENABLED, coverSources, proxiedCoverUrl } from "./cover-image.js";

const BUCKET = "https://pub-2da766ccb48c485895ae36b58be35142.r2.dev";
const KEY = "novel-covers/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/4c1d8e2f9a7b4c3d8e1f2a3b4c5d6e7f";
const SITE = "https://www.sardnovels.com/cdn/covers";

test("the proxy is on (the SEO worker serves /cdn/covers/*)", () => {
  assert.equal(COVER_PROXY_ENABLED, true);
});

test("standard covers in the bucket move to the site's /cdn/covers/ route; anything else stays as it is", () => {
  assert.equal(proxiedCoverUrl(`${BUCKET}/${KEY}/640.webp`), `${SITE}/${KEY}/640.webp`);
  // Legacy covers (any key), other hosts, look-alike hosts and odd values are left alone.
  for (const url of [
    `${BUCKET}/covers/my cover (1).jpg`,
    `${BUCKET}/${KEY}/og.jpg`,
    `https://images.test/${KEY}/640.webp`,
    `${BUCKET}.evil.test/${KEY}/640.webp`,
    `http://pub-2da766ccb48c485895ae36b58be35142.r2.dev/${KEY}/640.webp`,
    "",
    null,
  ]) {
    assert.equal(proxiedCoverUrl(url), url, String(url));
  }
});

test("coverSources: the site's srcset first, the bucket's as the fallback", () => {
  assert.deepEqual(coverSources(`${BUCKET}/${KEY}/960.webp`), {
    src: `${SITE}/${KEY}/640.webp`,
    srcSet: `${SITE}/${KEY}/320.webp 320w, ${SITE}/${KEY}/640.webp 640w, ${SITE}/${KEY}/960.webp 960w`,
    fallback: {
      src: `${BUCKET}/${KEY}/640.webp`,
      srcSet: `${BUCKET}/${KEY}/320.webp 320w, ${BUCKET}/${KEY}/640.webp 640w, ${BUCKET}/${KEY}/960.webp 960w`,
    },
  });
  // A cover stored narrower than 640 (512 here): the widths it has, and its own width as src.
  assert.deepEqual(coverSources(`${BUCKET}/${KEY}/512.webp`), {
    src: `${SITE}/${KEY}/512.webp`,
    srcSet: `${SITE}/${KEY}/320.webp 320w, ${SITE}/${KEY}/512.webp 512w`,
    fallback: { src: `${BUCKET}/${KEY}/512.webp`, srcSet: `${BUCKET}/${KEY}/320.webp 320w, ${BUCKET}/${KEY}/512.webp 512w` },
  });
});

test("coverSources: legacy covers and other hosts have one file and no fallback", () => {
  assert.deepEqual(coverSources(`${BUCKET}/covers/a b.jpg`), { src: `${BUCKET}/covers/a%20b.jpg`, srcSet: undefined });
  assert.deepEqual(coverSources(`https://images.test/${KEY}/640.webp`), {
    src: `https://images.test/${KEY}/640.webp`,
    srcSet: `https://images.test/${KEY}/320.webp 320w, https://images.test/${KEY}/640.webp 640w`,
  });
  assert.equal(coverSources(null), null);
});
