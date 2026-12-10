import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { mkdtemp, rm, cp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { root, packageHash } from '../../tools/build.mjs';

async function launch(extensionPath, profile) {
  const browser = await puppeteer.launch({ headless: true, enableExtensions: [extensionPath], userDataDir: profile });
  const target = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js'));
  return { browser, worker: await target.worker(), id: new URL(target.url()).host };
}

async function bounded(promise) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Broad CDP stop diagnostic: UI message did not respond in 5000ms')), 5000); })]); }
  finally { clearTimeout(timer); }
}

test('shipped optional-grant setup uses real input, reports exclusions and waits without creating/adopting', { timeout: 45000 }, async () => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-optional-'));
  let browser;
  try {
    const fixture = await launch(path.join(root, 'build/extension'), scratch); browser = fixture.browser;
    const folder = await fixture.worker.evaluate(async () => {
      const f = await chrome.bookmarks.create({ title: 'Fixture apps' });
      await chrome.bookmarks.create({ parentId: f.id, title: '<App title>', url: 'https://example.invalid/app' });
      await chrome.bookmarks.create({ parentId: f.id, title: 'Duplicate', url: 'https://example.invalid/app' });
      await chrome.bookmarks.create({ parentId: f.id, title: 'Nested' });
      await chrome.bookmarks.create({ parentId: f.id, title: 'Unsupported', url: 'file:///fixture' });
      return f.id;
    });
    const page = await browser.newPage(); await page.goto(`chrome-extension://${fixture.id}/ui/options.html`);
    await page.waitForSelector('#folder', { timeout: 1500 });
    await page.select('#folder', folder); await page.click('#apply');
    await page.waitForFunction(() => document.querySelector('#apps').textContent.includes('Waiting for site access'));
    assert.equal(await page.$$eval('#exclusions li', nodes => nodes.length), 3);
    assert.match(await page.$eval('#apps', e => e.textContent), /<App title>/);
    assert.equal(await page.$('script[src="https://example.invalid/app"]'), null);
    assert.equal(await fixture.worker.evaluate(async () => (await chrome.tabs.query({ pinned: true })).length), 0);
    assert.match(await page.$eval('body', e => e.textContent), /site-wide/i);
    assert.match(await page.$eval('body', e => e.textContent), /Supported link protection/i);
    await page.focus('#restore'); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#summary').textContent.includes('Waiting'));
    assert.equal(await fixture.worker.evaluate(async () => (await chrome.tabs.query({ pinned: true })).length), 0);
    console.log('Production optional manifest: real folder/Restore input and waiting/exclusions PASS. Native allow/deny/revoke prompt UX NOT RUN.');
  } finally { if (browser) await browser.close(); await rm(scratch, { recursive: true, force: true }); }
});

test('real packaged source preserves reused app state and respects windows, suppression, ordering and folder release [worker-stop-full-diagnostic]', { timeout: 90000 }, async () => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-granted-'));
  const server = createServer((_req, res) => { res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><title>Fixture app</title><input id="draft" value="unchanged"><a href="/internal">Internal</a>'); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    const extensionPath = path.join(scratch, 'extension'); await cp(path.join(root, 'build/extension'), extensionPath, { recursive: true });
    const manifestPath = path.join(extensionPath, 'manifest.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    manifest.host_permissions = ['http://127.0.0.1/*', 'https://127.0.0.1/*'];
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    const fixture = await launch(extensionPath, path.join(scratch, 'profile')); browser = fixture.browser;
    let worker = fixture.worker;
    const source = await browser.newPage(); await source.goto(`${base}/b`);
    await source.evaluate(() => { window.appSentinel = 'preserve-this'; document.querySelector('#draft').value = 'in-progress'; });
    const sourceTab = await worker.evaluate(async url => (await chrome.tabs.query({})).find(t => t.url === url), `${base}/b`);
    await worker.evaluate(async id => chrome.tabs.update(id, { pinned: true }), sourceTab.id);
    const unrelated = await worker.evaluate(async windowId => chrome.tabs.create({ windowId, pinned: true, active: false, url: 'about:blank' }), sourceTab.windowId);
    const ordinary = await worker.evaluate(async url => chrome.tabs.create({ pinned: false, active: false, url }), `${base}/a`);
    const folder = await worker.evaluate(async baseURL => {
      const f = await chrome.bookmarks.create({ title: 'Controlled apps' });
      await chrome.bookmarks.create({ parentId: f.id, title: 'App A', url: `${baseURL}/a` });
      await chrome.bookmarks.create({ parentId: f.id, title: 'App B', url: `${baseURL}/b` });
      return f.id;
    }, base);
    const page = await browser.newPage(); await page.goto(`chrome-extension://${fixture.id}/ui/options.html?window=${sourceTab.windowId}`);
    await page.waitForSelector('#folder', { timeout: 1500 }); await page.select('#folder', folder); await page.click('#apply');
    await page.waitForFunction(async () => {
      const s = await chrome.runtime.sendMessage({ type: 'GET_STATUS' }); return s.ok && s.status.windows[0]?.apps.every(a => a.state === 'available');
    }, { timeout: 15000 });
    const status = () => page.evaluate(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status);
    let s = await status(); const current = s.windows.find(w => w.id === sourceTab.windowId);
    assert.equal(current.apps[1].tabId, sourceTab.id); assert.equal(current.apps[1].reused, true);
    assert.notEqual(current.apps[0].tabId, ordinary.id);
    assert.deepEqual(await source.evaluate(() => [window.appSentinel, document.querySelector('#draft').value, location.pathname]), ['preserve-this', 'in-progress', '/b']);
    await page.click('#restore');
    await page.waitForFunction(() => document.querySelector('#summary').textContent.includes('available'));
    let pins = await worker.evaluate(async id => (await chrome.tabs.query({ windowId: id, pinned: true })).map(t => t.id), sourceTab.windowId);
    assert.deepEqual(pins, [unrelated.id, current.apps[0].tabId, sourceTab.id]);
    await worker.evaluate(async id => chrome.tabs.update(id, { pinned: false }), sourceTab.id);
    await page.waitForFunction(async id => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows.find(w => w.id === id)?.apps[1].state === 'suppressed', {}, sourceTab.windowId);
    assert.equal(await source.evaluate(() => window.appSentinel), 'preserve-this');
    // Official Chrome/Puppeteer termination method; wake using actual page input.
    // https://developer.chrome.com/docs/extensions/how-to/test/test-serviceworker-termination-with-puppeteer
    if (process.execArgv.some(arg => arg.includes('--test-name-pattern=worker-stop-full-diagnostic'))) {
      // Preserve the original broader-stop experiment with its real pin/suppression
      // setup, as an explicitly selected diagnostic rather than normal acceptance.
      const session = await page.createCDPSession(); await session.send('ServiceWorker.enable');
      await session.send('ServiceWorker.stopAllWorkers');
      await bounded(status()); await session.detach();
    } else await worker.close();
    await page.$eval('#summary', node => { node.textContent = 'Awaiting worker'; });
    await page.click('#refresh');
    await page.waitForFunction(() => document.querySelector('#summary').textContent.includes('suppressed'), { timeout: 5000 });
    const resumed = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js'), { timeout: 5000 });
    worker = await resumed.worker();
    s = await status(); assert.equal(s.windows.find(w => w.id === sourceTab.windowId).apps[1].state, 'suppressed');
    assert.equal(await source.evaluate(() => window.appSentinel), 'preserve-this');
    const otherWindow = await worker.evaluate(() => chrome.windows.create({ type: 'normal', focused: false, url: 'about:blank' }));
    await new Promise(resolve => setTimeout(resolve, 2500));
    s = await status();
    assert.equal(s.primaryWindowId, sourceTab.windowId);
    assert.equal(s.windows.length, 1);
    assert.equal(s.windows[0].apps[1].state, 'suppressed');
    assert.equal(await worker.evaluate(async id => (await chrome.tabs.query({ windowId: id, pinned: true })).length, otherWindow.id), 0);
    const movedId = s.windows[0].apps[0].tabId;
    await worker.evaluate(async ({ id, windowId }) => chrome.tabs.move(id, { windowId, index: -1 }), { id: movedId, windowId: otherWindow.id });
    await page.waitForFunction(async id => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows.find(w => w.id === id)?.apps[0].state === 'suppressed', {}, sourceTab.windowId);
    assert.equal(await worker.evaluate(async id => (await chrome.tabs.get(id)).windowId, movedId), otherWindow.id);
    // Switch primary window via Options opened from the secondary window, then switch back without closing old pins.
    const otherOptions = await browser.newPage();
    await otherOptions.goto(`chrome-extension://${fixture.id}/ui/options.html?window=${otherWindow.id}`);
    await otherOptions.waitForFunction(() => !document.querySelector('#set-primary').hidden && !document.querySelector('#set-primary').disabled);
    await otherOptions.click('#set-primary');
    await otherOptions.waitForFunction(async id => {
      const r = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
      return r.ok && r.status.primaryWindowId === id && r.status.windows[0]?.apps.every(a => a.state === 'available') && document.querySelector('#set-primary').hidden;
    }, { timeout: 10000 }, otherWindow.id);
    assert.deepEqual(await otherOptions.evaluate(() => [document.activeElement?.tagName, document.activeElement?.id]), ['BUTTON', 'restore']);
    assert.equal(await otherOptions.$eval('#feedback', node => node.textContent), `Primary window set to window ${otherWindow.id}.`);
    assert.equal(await source.evaluate(() => window.appSentinel), 'preserve-this');
    await otherOptions.close();
    await page.waitForFunction(() => !document.querySelector('#set-primary').hidden && !document.querySelector('#set-primary').disabled);
    await page.focus('#set-primary');
    await page.keyboard.press('Enter');
    await page.waitForFunction(async id => {
      const r = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
      return r.ok && r.status.primaryWindowId === id && r.status.windows[0]?.apps.every(a => a.state === 'available') && document.querySelector('#set-primary').hidden;
    }, { timeout: 10000 }, sourceTab.windowId);
    assert.deepEqual(await page.evaluate(() => [document.activeElement?.tagName, document.activeElement?.id]), ['BUTTON', 'restore']);
    assert.equal(await page.$eval('#feedback', node => node.textContent), `Primary window set to window ${sourceTab.windowId}.`);
    assert.equal(await source.evaluate(() => window.appSentinel), 'preserve-this');
    s = await status(); const created = s.windows.find(w => w.id === sourceTab.windowId).apps[1].tabId;
    assert.notEqual(created, sourceTab.id); // intentional unpin remains open and ordinary
    await worker.evaluate(async id => chrome.tabs.remove(id), created);
    await page.waitForFunction(async id => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows.find(w => w.id === id)?.apps[1].state === 'suppressed', {}, sourceTab.windowId);
    await page.focus('#restore'); await page.keyboard.press('Enter');
    await page.waitForFunction(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows.every(w => w.apps.every(a => a.state === 'available')));
    const popup = await worker.evaluate(() => chrome.windows.create({ type: 'popup', focused: false, url: 'about:blank' }));
    await page.click('#restore');
    assert.equal(await worker.evaluate(async id => (await chrome.tabs.query({ windowId: id, pinned: true })).length, popup.id), 0);
    const before = await worker.evaluate(async () => (await chrome.tabs.query({})).map(t => [t.id, t.pinned]));
    await worker.evaluate(async id => chrome.bookmarks.removeTree(id), folder);
    await page.waitForFunction(async () => Boolean((await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.configurationError));
    assert.deepEqual(await worker.evaluate(async () => (await chrome.tabs.query({})).map(t => [t.id, t.pinned])), before);
    assert.equal(await source.evaluate(() => window.appSentinel), 'preserve-this');
    console.log(JSON.stringify({ browser: await browser.version(), os: `${os.platform()} ${os.arch()}`, packageHash: await packageHash(path.join(root, 'build/extension')), fixture: 'Same built executable source; scratch manifest adds exact loopback host grants. This tests browser side effects, NOT production permission prompt UX/native session restore.' }));
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
    await rm(scratch, { recursive: true, force: true });
  }
});
