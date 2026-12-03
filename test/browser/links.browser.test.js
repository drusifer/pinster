import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { mkdtemp, rm, cp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { root, packageHash } from '../../tools/build.mjs';

test('Phase2 links: trusted routing, native exclusions, current-document recovery and preserved source state', { timeout: 45000 }, async context => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-links-'));
  let browser;
  context.signal.addEventListener('abort', () => browser?.close().catch(() => browser.process()?.kill('SIGTERM')), { once: true });
  const server = createServer((req, res) => {
    if (req.url === '/redirect') { res.writeHead(302, { Location: `${external}/auth` }); res.end(); return; }
    res.setHeader('Content-Type', 'text/html');
    if (req.url === '/frame') { res.end(`<!doctype html><a id="frame-link" href="${external}/frame-destination">Frame link</a>`); return; }
    res.end(`<!doctype html><title>Controlled link app</title><input id="draft" value="initial">
      <a id="external" href="${external}/destination">External link</a>
      <a id="same" href="/internal">Internal link</a>
      <a id="blank" href="${external}/blank" target="_blank">Blank</a>
      <a id="named" href="${external}/named" target="named-fixture">Named</a>
      <a id="download" href="${external}/download" download>Download</a>
      <a id="script" href="javascript:void(window.scriptActivated=true)">Script</a>
      <a id="redirect" href="/redirect">Same-host redirect</a>
      <iframe src="/frame"></iframe>
      <form id="form" action="${external}/form"><button id="submit">Submit</button></form>
      <script>window.navigationCount=1; document.addEventListener('click',e=>{window.lastNativeClick={trusted:e.isTrusted,prevented:e.defaultPrevented};});</script>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`, external = `http://localhost:${server.address().port}`;
  try {
    const extensionPath = path.join(scratch, 'extension'); await cp(path.join(root, 'build/extension'), extensionPath, { recursive: true });
    const manifest = JSON.parse(await readFile(path.join(extensionPath, 'manifest.json'), 'utf8'));
    manifest.host_permissions = ['http://127.0.0.1/*', 'https://127.0.0.1/*'];
    await writeFile(path.join(extensionPath, 'manifest.json'), `${JSON.stringify(manifest)}\n`);
    browser = await puppeteer.launch({ headless: true, protocolTimeout: 10000, enableExtensions: [extensionPath], userDataDir: path.join(scratch, 'profile') });
    let target = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js'));
    let worker = await target.worker(); const id = new URL(target.url()).host;
    const options = await browser.newPage(); await options.goto(`chrome-extension://${id}/ui/options.html`);
    const folderId = await worker.evaluate(async url => {
      const f = await chrome.bookmarks.create({ title: 'Link apps' }); await chrome.bookmarks.create({ parentId: f.id, title: 'Controlled app', url }); return f.id;
    }, `${base}/app`);
    await options.waitForFunction(() => document.querySelector('#folder').options.length > 1);
    await options.click('#refresh'); await options.waitForFunction(id => [...document.querySelector('#folder').options].some(o => o.value === id), {}, folderId);
    await options.select('#folder', folderId); await options.click('#apply');
    await options.waitForFunction(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows[0]?.apps[0]?.state === 'available', { timeout: 15000 });
    const binding = await options.evaluate(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows[0].apps[0]);
    const tabId = binding.tabId;
    const appTarget = await browser.waitForTarget(t => t.type() === 'page' && t.url() === `${base}/app`);
    const app = await appTarget.page();
    app.on('pageerror', error => console.log('Controlled app error:', error.message));
    const ready = () => options.waitForFunction(async tabId => {
      try { const [r] = await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, func: () => Boolean(globalThis.__pinsterLinks?.authorization) }); return r.result; } catch { return false; }
    }, { timeout: 3000, polling: 100 }, tabId);
    await ready();
    const tabs = () => worker.evaluate(() => chrome.tabs.query({}));
    const ledger = () => worker.evaluate(async () => Object.values((await chrome.storage.session.get('pinsterState')).pinsterState.linkRequests));
    const sentinel = () => app.evaluate(() => [window.keepApp, document.querySelector('#draft').value, location.href, window.navigationCount]);
    await app.bringToFront(); await app.evaluate(() => { window.keepApp = 'preserved'; document.querySelector('#draft').value = 'working draft'; });
    const before = await sentinel(), start = (await tabs()).length;
    await app.click('#external');
    await options.waitForFunction(async count => (await chrome.tabs.query({})).length === count, { timeout: 5000, polling: 100 }, start + 1);
    await browser.waitForTarget(t => t.type() === 'page' && t.url() === `${external}/destination`);
    const opened = (await ledger()).find(record => record.state === 'opened').openedTabId;
    let destinations = (await tabs()).filter(t => t.id === opened);
    assert.equal(destinations.length, 1); assert.equal(destinations[0].pinned, false); assert.equal(destinations[0].active, true);
    const originalTab = (await tabs()).find(t => t.id === tabId); assert.equal(destinations[0].windowId, originalTab.windowId);
    assert.deepEqual(await sentinel(), before);
    await app.bringToFront(); await app.focus('#blank'); await app.keyboard.press('Enter');
    await browser.waitForTarget(t => t.type() === 'page' && t.url() === `${external}/blank`);
    assert.deepEqual(await sentinel(), before); assert.equal((await ledger()).length, 2);
    // Actual modified and middle input stays native and never enters the ledger.
    await app.bringToFront(); await app.keyboard.down('Control'); await app.click('#external'); await app.keyboard.up('Control');
    await app.click('#external', { button: 'middle' });
    await app.click('#named');
    assert.equal((await ledger()).length, 2); assert.deepEqual(await sentinel(), before);
    await app.bringToFront(); await app.click('#script'); await app.waitForFunction(() => window.scriptActivated === true, { timeout: 3000 });
    const frame = app.frames().find(f => f.url() === `${base}/frame`); await frame.click('#frame-link');
    await frame.waitForNavigation({ timeout: 1000 }).catch(() => {});
    assert.equal((await ledger()).length, 2); assert.deepEqual(await sentinel(), before);
    // Lost content reply must query the same ledger entry, not issue another create.
    await worker.evaluate(async tabId => chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, func: () => {
      const send = chrome.runtime.sendMessage.bind(chrome.runtime); let lose = true;
      chrome.runtime.sendMessage = async message => { const value = await send(message); if (message.type === 'OPEN_LINK' && lose) { lose = false; throw new Error('Fixture lost reply'); } return value; };
    } }), tabId);
    const lostCount = (await tabs()).length; await app.bringToFront(); await app.click('#external');
    await options.waitForFunction(async count => (await chrome.tabs.query({})).length === count, { polling: 100 }, lostCount + 1);
    assert.deepEqual(await sentinel(), before); assert.equal((await ledger()).length, 3);
    // Reject a probe before issuance, then exercise keyboard Retry on the same gesture.
    await worker.evaluate(() => {
      globalThis.fixtureExecute = chrome.scripting.executeScript.bind(chrome.scripting); let reject = true;
      chrome.scripting.executeScript = async options => { if (options.func && reject) { reject = false; throw new Error('Fixture pre-issuance refusal'); } return globalThis.fixtureExecute(options); };
    });
    await app.bringToFront(); await app.click('#external');
    await app.waitForSelector('pierce/[data-pinster-retry]');
    await (await app.$('pierce/[data-pinster-retry]')).focus(); await app.keyboard.press('Enter');
    await options.waitForFunction(async () => Object.values((await chrome.storage.session.get('pinsterState')).pinsterState.linkRequests).filter(r => r.state === 'opened').length === 4, { polling: 100 });
    assert.deepEqual(await sentinel(), before);
    // Error after issuance stays unknown, shows check/copy/dismiss and has no Retry.
    await worker.evaluate(() => { globalThis.fixtureCreate = chrome.tabs.create.bind(chrome.tabs); chrome.tabs.create = async options => { if (!options.pinned) throw new Error('Fixture lost create result'); return globalThis.fixtureCreate(options); }; });
    await app.bringToFront(); await app.click('#external');
    await app.waitForSelector('pierce/[data-pinster-copy]');
    assert.equal(await app.$('pierce/[data-pinster-retry]'), null);
    assert.match(await app.$eval('pierce/[data-pinster-notice]', e => e.textContent), /check your tabs/i);
    assert.equal(await app.$eval('pierce/#pinster-copy-url', e => e.value), `${external}/destination`);
    await app.locator('pierce/[data-pinster-dismiss]').click();
    await worker.evaluate(() => { chrome.tabs.create = globalThis.fixtureCreate; chrome.scripting.executeScript = globalThis.fixtureExecute; });
    assert.deepEqual(await sentinel(), before);
    console.log('Phase2 fixture: primary/keyboard/native exclusions/lost reply/Retry/unknown recovery PASS');
    // Same-host native navigation, off-host redirect and app return keep the binding.
    await app.bringToFront(); await Promise.all([app.waitForNavigation(), app.click('#same')]); assert.equal(app.url(), `${base}/internal`); await ready();
    console.log('Phase2 fixture: same-host navigation/reauthorization PASS');
    await Promise.all([app.waitForNavigation(), app.click('#redirect')]); assert.equal(app.url(), `${external}/auth`);
    const offHost = await options.evaluate(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status.windows[0].apps[0]); assert.equal(offHost.tabId, tabId); assert.equal(offHost.offHost, true);
    console.log('Phase2 fixture: redirect/off-host binding PASS');
    await app.goto(`${base}/app`); await ready();
    console.log('Phase2 fixture: return-to-host authorization PASS');
    // A same-host unmanaged page receives registration but cannot divert its links.
    const ordinary = await browser.newPage(); await ordinary.goto(`${base}/ordinary`);
    await Promise.all([ordinary.waitForNavigation(), ordinary.click('#external')]); assert.equal(ordinary.url(), `${external}/destination`);
    console.log('Phase2 fixture: unmanaged native navigation PASS');
    // Supported worker termination keeps ledger and authorization viable after wake.
    await worker.close(); console.log('Phase2 fixture: worker closed'); await options.bringToFront(); await options.click('#refresh'); target = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js'), { timeout: 5000 }); worker = await target.worker(); await ready();
    console.log(JSON.stringify({ browser: await browser.version(), os: `${os.platform()} ${os.arch()}`, packageHash: await packageHash(path.join(root, 'build/extension')), grants: 'Scratch manifest exact loopback host grants only; NOT native prompt UX', gmail: 'NOT RUN' }));
  } finally {
    if (browser) await browser.close().catch(() => browser.process()?.kill('SIGTERM'));
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await rm(scratch, { recursive: true, force: true });
  }
});
