import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { mkdtemp, rm, cp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { root } from '../../tools/build.mjs';

test('bookmark recovery: browser-UI intent must not leave the destination as the managed pin', { timeout: 30000 }, async context => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-bookmark-'));
  let browser;
  context.signal.addEventListener('abort', () => browser?.close().catch(() => browser.process()?.kill('SIGTERM')), { once: true });
  const server = createServer((req, res) => {
    if (req.url === '/signin') { res.writeHead(302, { Location: `http://localhost:${server.address().port}/auth` }); res.end(); return; }
    res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><title>Bookmark fixture</title><input id="draft" value="initial">');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`, destination = `http://localhost:${server.address().port}/bookmark`;
  try {
    const extensionPath = path.join(scratch, 'extension');
    await cp(path.join(root, 'build/extension'), extensionPath, { recursive: true });
    const manifestPath = path.join(extensionPath, 'manifest.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    manifest.host_permissions = ['http://127.0.0.1/*', 'https://127.0.0.1/*'];
    await writeFile(manifestPath, JSON.stringify(manifest));
    browser = await puppeteer.launch({ headless: true, protocolTimeout: 10000, enableExtensions: [extensionPath], userDataDir: path.join(scratch, 'profile') });
    const target = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js'));
    const worker = await target.worker(), id = new URL(target.url()).host;
    const source = await browser.newPage(); await source.goto(`${base}/app`);
    const tab = await worker.evaluate(async url => (await chrome.tabs.query({})).find(t => t.url === url), `${base}/app`);
    await worker.evaluate(async tabId => chrome.tabs.update(tabId, { pinned: true }), tab.id);
    const folder = await worker.evaluate(async url => {
      const f = await chrome.bookmarks.create({ title: 'Bookmark recovery fixture' });
      await chrome.bookmarks.create({ parentId: f.id, title: 'App', url }); return f.id;
    }, `${base}/app`);
    const options = await browser.newPage(); await options.goto(`chrome-extension://${id}/ui/options.html`);
    await options.waitForFunction(folderId => [...document.querySelector('#folder').options].some(o => o.value === folderId), {}, folder);
    await options.select('#folder', folder); await options.click('#apply');
    await options.waitForFunction(async tabId => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows[0]?.apps[0]?.tabId === tabId, {}, tab.id);
    await source.evaluate(() => { window.appSentinel = 'working'; document.querySelector('#draft').value = 'draft'; });
    await worker.evaluate(() => {
      globalThis.bookmarkProbe = []; globalThis.frameProbe = [];
      for (const api of ['onBeforeNavigate', 'onCommitted', 'onHistoryStateUpdated', 'onReferenceFragmentUpdated', 'onErrorOccurred']) chrome.webNavigation[api].addListener(d => { if (d.frameId === 0) globalThis.bookmarkProbe.push({ api, ...d }); });
      const get = chrome.webNavigation.getFrame.bind(chrome.webNavigation);
      chrome.webNavigation.getFrame = async detail => {
        try { const result = await get(detail); globalThis.frameProbe.push({ detail, result }); return result; }
        catch (error) { globalThis.frameProbe.push({ detail, error: error.message }); throw error; }
      };
    });
    const beforeGesture = await worker.evaluate(async () => (await chrome.storage.session.get('pinsterState')).pinsterState.navigation);
    const session = await source.createCDPSession();
    // CDP emulates bookmark intent; this is not an actual click in Chrome's UI.
    await session.send('Page.navigate', { url: destination, transitionType: 'auto_bookmark' });
    await options.waitForFunction(async ({ tabId, url }) => {
      const frame = await chrome.webNavigation.getFrame({ tabId, frameId: 0 });
      return frame?.url === url && (await chrome.tabs.query({})).filter(t => !t.pinned).length === 3;
    }, { timeout: 5000, polling: 50 }, { tabId: tab.id, url: `${base}/app` }).catch(async error => {
      console.log(JSON.stringify({ failure: 'Bookmark recovery timeout', beforeGesture, probe: await worker.evaluate(async () => ({ events: globalThis.bookmarkProbe, frames: globalThis.frameProbe, state: (await chrome.storage.session.get('pinsterState')).pinsterState, tabs: await chrome.tabs.query({}) })) })); throw error;
    });
    await browser.waitForTarget(t => t.type() === 'page' && t.url() === destination);
    const evidence = await worker.evaluate(async () => ({ events: globalThis.bookmarkProbe, state: (await chrome.storage.session.get('pinsterState')).pinsterState, tabs: await chrome.tabs.query({}) }));
    const status = await options.evaluate(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status);
    console.log(JSON.stringify({ browser: await browser.version(), intent: 'CDP-emulated auto_bookmark, not native UI', sourceTabId: tab.id, events: evidence.events, managedApp: status.windows[0].apps[0], visibleTabs: evidence.tabs.map(t => ({ id: t.id, pinned: t.pinned, url: t.url })), actualDestination: source.url(), sentinel: await source.evaluate(() => window.appSentinel ?? null) }));
    assert(evidence.events.some(e => e.tabId === tab.id && e.transitionType === 'auto_bookmark' && e.url === destination), 'Chrome must expose emulated bookmark intent');
    // Restore loads the recorded app address, so unsaved in-page state is gone.
    assert.deepEqual(await source.evaluate(() => [window.appSentinel ?? null, document.querySelector('#draft').value]), [null, 'initial']);
    assert.equal(status.windows[0].apps[0].tabId, tab.id);
    assert.equal(evidence.tabs.find(t => t.id === tab.id).pinned, true);
    const record = Object.values(evidence.state.recoveries)[0];
    const ordinary = evidence.tabs.find(t => t.id === record.openedTabId);
    assert.equal(ordinary.pinned, false); assert.equal(ordinary.active, true); assert.equal(ordinary.windowId, tab.windowId);
    await worker.evaluate(() => { globalThis.bookmarkProbe = []; });
    await session.send('Page.navigate', { url: `${base}/signin`, transitionType: 'auto_bookmark' });
    await source.waitForFunction(url => location.href === url, {}, `http://localhost:${server.address().port}/auth`);
    console.log(JSON.stringify({ authProbe: 'App-host bookmark redirects to offhost sign-in; must remain native', events: await worker.evaluate(() => globalThis.bookmarkProbe) }));
    assert.equal((await worker.evaluate(() => chrome.tabs.query({}))).length, evidence.tabs.length);
    assert.equal(await source.url(), `http://localhost:${server.address().port}/auth`);
    assert.equal(status.windows[0].apps[0].offHost, false, 'App pin should recover after explicit off-host bookmark navigation');
    await session.detach();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
    await rm(scratch, { recursive: true, force: true });
  }
});
