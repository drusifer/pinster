import puppeteer from 'puppeteer';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { root } from './build.mjs';

const profile = await mkdtemp(path.join(os.tmpdir(), 'pinster-run-'));
let browser;
try {
  browser = await puppeteer.launch({ headless: false, enableExtensions: [path.join(root, 'build/extension')], userDataDir: profile });
  console.log(`Disposable development profile; ${await browser.version()}. Close browser or Ctrl+C to exit.`);
  await browser.waitForTarget(target => target.type() === 'service_worker' && target.url().endsWith('/background/worker.js'));
  const extensions = await browser.extensions();
  const [id] = extensions.keys();
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${id}/ui/options.html`);
  await new Promise(resolve => browser.once('disconnected', resolve));
} finally {
  if (browser?.connected) await browser.close();
  await rm(profile, { recursive: true, force: true });
}
