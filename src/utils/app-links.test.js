import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

// Android reads this file when the app is installed or updated. While it is wrong or missing, a shared link to a novel opens
// the website instead of the app, and nothing says why.
test('assetlinks.json lets the Android app open the links to the website', async () => {
  const statements = JSON.parse(await readFile(new URL('../../public/.well-known/assetlinks.json', import.meta.url), 'utf8'));
  assert.equal(statements.length, 1);
  const [{ relation, target }] = statements;
  assert.deepEqual(relation, ['delegate_permission/common.handle_all_urls']);
  assert.equal(target.namespace, 'android_app');
  assert.equal(target.package_name, 'com.sardnovels.app');
  // Google Play's signing key, which every phone's copy has, and the upload key.
  assert.equal(target.sha256_cert_fingerprints.length, 2);
  for (const fingerprint of target.sha256_cert_fingerprints) assert.match(fingerprint, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
});
