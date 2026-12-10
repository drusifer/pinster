import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { mkdtemp, rm, cp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { root } from '../../tools/build.mjs';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// Real Chrome navigation classification and a real alarm wake. CDP's
// `address_bar` transition emulates the omnibox; nothing is typed into Chrome UI.
test('address-bar entry, restore by reload, sign-in hold and alarm sweep after worker termination', { timeout: 240000 }, async context => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-recovery-'));
  let browser;
  context.signal.addEventListener('abort', () => browser?.close().catch(() => browser.process()?.kill('SIGTERM')), { once: true });
  const server = createServer((req, res) => {
    const external = `http://localhost:${server.address().port}`;
    const redirect = { '/signin': '/auth', '/protected': '/auth', '/hop': '/landed', '/enter': '/idp' }[req.url];
    if (redirect) { res.writeHead(302, { Location: `${external}${redirect}` }); res.end(); return; }
    if (req.url === '/password') { res.writeHead(303, { Location: '/mfa' }); res.end(); return; }
    if (req.url === '/token') { res.writeHead(303, { Location: `http://127.0.0.1:${server.address().port}/home` }); res.end(); return; }
    res.setHeader('Content-Type', 'text/html');
    // Destinations that rewrite their own address while loading, and a password step.
    const body = {
      '/replace': `<script>history.replaceState({}, '', '?r=1')</script>`,
      '/hash': `<script>location.replace('#top')</script>`,
      '/meta': `<meta http-equiv="refresh" content="0;url=/meta-done">`,
      '/password-page': `<form method="post" action="/password"><button>Next</button></form>`,
      '/idp': `<form method="post" action="/token"><button>Sign in</button></form>`,
      // Leaves once, by script, with no user gesture: Chrome's Back skips such a page.
      '/home': `<script>if (!sessionStorage.left) { sessionStorage.left = 1; setTimeout(() => location.assign('${external}/expired'), 1500); }</script>`,
    }[req.url] || (/^\/race\d+$/.test(req.url) && `<script>setTimeout(() => location.assign('/raced'), ${req.url.slice(5)})</script>`);
    if (body) { res.end(`<!doctype html><title>Recovery fixture</title>${body}`); return; }
    res.end(`<!doctype html><title>Recovery fixture</title><form method="post" action="${external}/form-auth"><button>Sign in</button></form>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port, base = `http://127.0.0.1:${port}`, external = `http://localhost:${port}`;
  try {
    const extensionPath = path.join(scratch, 'extension');
    await cp(path.join(root, 'build/extension'), extensionPath, { recursive: true });
    const manifestPath = path.join(extensionPath, 'manifest.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    // Scratch grant for the app host only; the external host is never granted.
    manifest.host_permissions = ['http://127.0.0.1/*', 'https://127.0.0.1/*'];
    await writeFile(manifestPath, JSON.stringify(manifest));
    browser = await puppeteer.launch({ headless: true, protocolTimeout: 10000, enableExtensions: [extensionPath], userDataDir: path.join(scratch, 'profile') });
    const isWorker = t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js');
    const target = await browser.waitForTarget(isWorker);
    const worker = await target.worker(), id = new URL(target.url()).host;

    const pins = {};
    for (const name of ['typed', 'script', 'form', 'mfa', 'expired']) {
      const page = await browser.newPage(); await page.goto(`${base}/${name}`);
      const tabId = await worker.evaluate(async url => {
        const tab = (await chrome.tabs.query({})).find(t => t.url === url);
        await chrome.tabs.update(tab.id, { pinned: true }); return tab.id;
      }, `${base}/${name}`);
      pins[name] = { page, tabId };
    }
    const folder = await worker.evaluate(async origin => {
      const created = await chrome.bookmarks.create({ title: 'Recovery fixture' });
      for (const name of ['typed', 'script', 'form', 'mfa', 'expired', 'protected']) await chrome.bookmarks.create({ parentId: created.id, title: name, url: `${origin}/${name}` });
      return created.id;
    }, base);
    const options = await browser.newPage(); await options.goto(`chrome-extension://${id}/ui/options.html`);
    await options.waitForFunction(folderId => [...document.querySelector('#folder').options].some(o => o.value === folderId), {}, folder);
    await options.select('#folder', folder); await options.click('#apply');

    // Observed from the options page's own Chrome APIs, which do not wake the worker.
    const frameURL = tabId => options.evaluate(async tabId => (await chrome.webNavigation.getFrame({ tabId, frameId: 0 }))?.url, tabId);
    const ordinary = url => options.evaluate(async url => {
      const tabs = await chrome.tabs.query({ pinned: false });
      const frames = await Promise.all(tabs.map(t => chrome.webNavigation.getFrame({ tabId: t.id, frameId: 0 }).catch(() => null)));
      return frames.filter(frame => frame?.url === url).length;
    }, url);
    const until = async (check, message, timeout = 8000) => {
      const deadline = Date.now() + timeout;
      while (!await check()) { assert(Date.now() < deadline, message); await delay(100); }
    };
    const tabCount = () => options.evaluate(async () => (await chrome.tabs.query({})).length);
    const closeRecovered = () => options.evaluate(async prefix => {
      const tabs = await chrome.tabs.query({ pinned: false });
      const ids = [];
      for (const tab of tabs) {
        const frame = await chrome.webNavigation.getFrame({ tabId: tab.id, frameId: 0 }).catch(() => null);
        if ((frame?.url || tab.url || '').startsWith(prefix)) ids.push(tab.id);
      }
      if (ids.length) await chrome.tabs.remove(ids);
    }, `${external}/`);

    // The last pin is opened by Pinster and its app URL redirects to sign-in.
    let protectedId;
    await until(async () => {
      const status = await options.evaluate(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status);
      const apps = status.windows[0]?.apps || [];
      protectedId = apps.find(app => app.title === 'protected')?.tabId;
      return apps.length === 6 && apps.every(app => app.state === 'available') && await frameURL(protectedId) === `${external}/auth`;
    }, 'Six managed pins, one redirected to sign-in at opening', 15000);

    const addressBar = async url => {
      const session = await pins.typed.page.createCDPSession();
      await session.send('Page.navigate', { url, transitionType: 'address_bar' });
      await session.detach();
    };
    const recovered = (pin, destination) => until(async () => await ordinary(destination) === 1 && await frameURL(pin.tabId) === `${base}/${pin.name}`, `Recovery of ${destination}`);
    pins.typed.name = 'typed';

    await pins.typed.page.evaluate(() => { window.draft = 'unsaved'; });
    await addressBar(`${external}/page`);
    await recovered(pins.typed, `${external}/page`);
    assert.equal(await pins.typed.page.evaluate(() => window.draft ?? null), null, 'Restore reloads the app address');
    await closeRecovered();
    console.log('Recovery fixture: address-bar external URL recovered PASS (CDP-emulated from_address_bar)');

    let before = await tabCount();
    await addressBar(`${base}/signin`);
    await until(async () => await frameURL(pins.typed.tabId) === `${external}/auth`, 'App-host entry redirected to sign-in');
    await delay(1500);
    assert.equal(await tabCount(), before); assert.equal(await frameURL(pins.typed.tabId), `${external}/auth`);
    console.log('Recovery fixture: entered app URL redirecting to sign-in stays PASS');

    await pins.typed.page.goto(`${base}/typed`); await delay(500);
    await addressBar(`${external}/hop`);
    await recovered(pins.typed, `${external}/landed`);
    await closeRecovered();
    console.log('Recovery fixture: entered external URL with server redirect recovered PASS');

    for (const [path, destination] of [['/replace', '/replace?r=1'], ['/hash', '/hash#top'], ['/meta', '/meta-done']]) {
      await pins.typed.page.goto(`${base}/typed`); await delay(500);
      before = await tabCount();
      await addressBar(`${external}${path}`);
      await recovered(pins.typed, `${external}${destination}`);
      assert.equal(await tabCount(), before + 1, `One tab for ${path}`);
      await closeRecovered();
    }
    console.log('Recovery fixture: destinations rewriting their own address recovered PASS (replaceState, fragment replace, meta refresh)');

    // A destination that moves itself again while recovery is in flight.
    const stranded = [];
    let raced = 0;
    for (const wait of [25, 28, 30, 32, 35, 38, 40, 45, 50]) {
      await pins.typed.page.goto(`${base}/typed`); await delay(500);
      before = await tabCount();
      await addressBar(`${external}/race${wait}`);
      await delay(2000);
      const made = await tabCount() - before, url = await frameURL(pins.typed.tabId);
      assert(made <= 1, `At most one tab for /race${wait}`);
      raced += made;
      if (made && url !== `${base}/typed`) stranded.push(`race${wait}: ${url}`);
      await closeRecovered();
    }
    assert(raced > 0, 'At least one raced destination was opened');
    console.log(`Recovery fixture: ${raced} self-navigating destinations opened`);

    await pins.form.page.bringToFront();
    await Promise.all([pins.form.page.waitForNavigation(), pins.form.page.click('button')]);
    // A script-opened sign-in with no return address, then a password POST and redirect.
    await pins.mfa.page.evaluate(url => { setTimeout(() => location.assign(url), 100); }, `${external}/password-page`);
    await until(async () => await frameURL(pins.mfa.tabId) === `${external}/password-page`, 'Script-opened password page');
    await pins.mfa.page.bringToFront();
    await Promise.all([pins.mfa.page.waitForNavigation(), pins.mfa.page.click('button')]);
    assert.equal(await frameURL(pins.mfa.tabId), `${external}/mfa`);
    // Signed in by form, then the idle app page leaves by script.
    await pins.expired.page.goto(`${base}/enter`);
    await pins.expired.page.bringToFront();
    before = await tabCount();
    await Promise.all([pins.expired.page.waitForNavigation(), pins.expired.page.click('button')]);
    await until(async () => await frameURL(pins.expired.tabId) === `${external}/expired`, 'Idle signed-in page left by script');
    await pins.script.page.evaluate(url => { setTimeout(() => location.assign(url), 100); }, `${external}/script`);
    await until(async () => await frameURL(pins.script.tabId) === `${external}/script`, 'Script departure');
    await delay(1000);
    assert.equal(await tabCount(), before, 'A script departure is left for the sweep');
    const left = Date.now();
    const alarm = await worker.evaluate(() => chrome.alarms.get('pinster-sweep'));
    assert.equal(alarm.periodInMinutes, 0.5);
    await worker.close();
    assert.equal(await ordinary(`${external}/script`), 0);
    console.log('Recovery fixture: worker closed; waiting for the real alarm');

    pins.script.name = 'script';
    await until(async () => await ordinary(`${external}/script`) === 1 && await ordinary(`${external}/expired`) === 1, 'Alarm sweep opened both destinations', 120000);
    await delay(3000);
    for (const [pin, url] of [[pins.script, `${base}/script`], [pins.expired, `${base}/home`]]) {
      const actual = await frameURL(pin.tabId);
      if (actual !== url) stranded.push(`sweep: ${actual}`);
    }
    assert.deepEqual(stranded, [], 'Every pin whose destination was opened is back on its app');
    // The restoring load is not mistaken for the user acting.
    const session = await options.evaluate(async () => (await chrome.storage.session.get('pinsterState')).pinsterState);
    assert(pins.script.tabId in session.latches && pins.expired.tabId in session.swept);
    console.log(`Recovery fixture: alarm woke the worker and recovered after ${Math.round((Date.now() - left) / 1000)}s PASS`);
    assert(browser.targets().some(isWorker));
    assert.equal(await options.evaluate(async url => {
      const tabs = await chrome.tabs.query({ pinned: false });
      for (const tab of tabs) if ((await chrome.webNavigation.getFrame({ tabId: tab.id, frameId: 0 }).catch(() => null))?.url === url) return tab.active;
    }, `${external}/script`), false, 'A sweep tab does not take focus');

    // Held pins were settled longer than the recovered one, so that sweep saw them.
    assert.equal(await frameURL(pins.form.tabId), `${external}/form-auth`);
    assert.equal(await frameURL(pins.mfa.tabId), `${external}/mfa`);
    assert.equal(await frameURL(protectedId), `${external}/auth`);
    assert.equal(await tabCount(), before + 2);
    console.log(`Recovery fixture: form, password-redirect and sign-in-at-opening pins held through the sweep PASS; ${await browser.version()}`);
  } finally {
    if (browser) await browser.close().catch(() => browser.process()?.kill('SIGTERM'));
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await rm(scratch, { recursive: true, force: true });
  }
});
