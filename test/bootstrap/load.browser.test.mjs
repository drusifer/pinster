import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { root, packageHash } from '../../tools/build.mjs';

test('full pinned CFT loads built MV3 package, worker and options in isolated profile', { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'pinster-bootstrap-'));
  const expected = JSON.parse(await readFile(path.join(root, 'tools/browser.json'), 'utf8'));
  let browser;
  try {
    browser = await puppeteer.launch({ headless: true, enableExtensions: [path.join(root, 'build/extension')], userDataDir: profile });
    const version = await browser.version();
    assert(version.endsWith(`/${expected.version}`), `Unexpected browser: ${version}`);
    const workerTarget = await browser.waitForTarget(target => target.type() === 'service_worker' && target.url().endsWith('/background/worker.js'));
    const worker = await workerTarget.worker();
    const extensions = await browser.extensions();
    assert.equal(extensions.size, 1);
    const [id, extension] = [...extensions][0];
    assert.equal(extension.name, 'Pinster');
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.manifest_version, 3);
    assert.equal(manifest.minimum_chrome_version, expected.version.split('.')[0]);
    const page = await browser.newPage();
    await page.goto(`chrome-extension://${id}/ui/options.html`);
    assert.equal(await page.title(), 'Pinster');
    assert.equal(await page.$eval('h1', element => element.textContent), 'Pinster');
    console.log(JSON.stringify({ os: `${os.platform()} ${os.arch()}`, browser: version, channel: `CFT ${expected.channel}`, extensionVersion: manifest.version, minimum: manifest.minimum_chrome_version, packageHash: await packageHash(path.join(root, 'build/extension')) }));
    console.log('Bootstrap loading only; product behavior, native Stable lifecycle/prompts and Gmail NOT TESTED');
  } finally {
    if (browser) await browser.close();
    await rm(profile, { recursive: true, force: true });
  }
});
