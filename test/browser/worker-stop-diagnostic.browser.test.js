import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { root } from '../../tools/build.mjs';

// Opt-in reproduction of the failed broad CDP stop experiment. The regular suite
// tests the documented worker.close() operation instead. Run this intentionally:
// bobp make test-browser ARGS="--test-name-pattern=worker-stop-diagnostic"
const selected = process.execArgv.some(arg => arg.includes('worker-stop-diagnostic'));
async function bounded(promise, label) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label}: no response after 5000ms`)), 5000); })]); }
  finally { clearTimeout(timer); }
}
test('worker-stop-diagnostic: broad CDP stopAllWorkers then message', { skip: selected ? false : 'Opt-in failed CDP experiment; normal suite uses documented worker.close()', timeout: 20000 }, async () => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-stop-diagnostic-')); let browser;
  try {
    browser = await puppeteer.launch({ headless: true, enableExtensions: [path.join(root, 'build/extension')], userDataDir: scratch });
    const target = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js'), { timeout: 5000 });
    const page = await browser.newPage(); await page.goto(`chrome-extension://${new URL(target.url()).host}/ui/options.html`);
    const status = () => page.evaluate(() => chrome.runtime.sendMessage({ type: 'GET_STATUS' }));
    assert.equal((await bounded(status(), 'Before stop')).ok, true);
    const session = await page.createCDPSession(); await session.send('ServiceWorker.enable');
    await bounded(session.send('ServiceWorker.stopAllWorkers'), 'CDP stop');
    console.log('Targets after broad stop', browser.targets().map(t => t.type()));
    assert.equal((await bounded(status(), 'After broad CDP stop')).ok, true);
  } finally {
    if (browser) await bounded(browser.close(), 'Browser teardown').catch(() => browser.process()?.kill('SIGTERM'));
    await rm(scratch, { recursive: true, force: true });
  }
});
