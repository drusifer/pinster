import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateManifest, validate, root } from '../../tools/build.mjs';
import path from 'node:path';

test('packaged scaffold has valid local MV3 worker/options and explicit host grants', async () => {
  const { manifest, files } = await validate();
  assert(files.length >= 3);
  assert.equal(manifest.name, 'Pinster');
});

test('manifest gate rejects broad tabs access, remote worker, unsafe CSP and mismatched minimum', async () => {
  const manifest = JSON.parse(await readFile(path.join(root, 'extension/manifest.json'), 'utf8'));
  for (const mutate of [
    m => m.permissions.push('tabs'),
    m => { m.background.service_worker = 'https://example.com/worker.js'; },
    m => { m.background.service_worker = '../worker.js'; },
    m => { m.content_security_policy.extension_pages = "script-src 'self' 'unsafe-eval'"; },
    m => { m.minimum_chrome_version = '106'; },
    m => { m.host_permissions = ['<all_urls>']; },
  ]) {
    const invalid = structuredClone(manifest);
    mutate(invalid);
    assert.throws(() => validateManifest(invalid, 158));
  }
});
