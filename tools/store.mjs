import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { root, filesIn, packageHash } from './build.mjs';

const artwork = path.join(root, 'assets/webstore');
const sizes = [16, 32, 48, 128];
const screenshotNames = ['screenshot-01-setup.png', 'screenshot-02-ready.png', 'screenshot-03-app.png'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
async function json(file) { return JSON.parse(await readFile(file, 'utf8')); }
async function pngSize(file) {
  const bytes = await readFile(file);
  assert(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), `Not PNG: ${file}`);
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

async function icons() {
  await mkdir(path.join(root, 'extension/icons'), { recursive: true });
  await mkdir(artwork, { recursive: true });
  const svg = await readFile(path.join(root, 'assets/pinster.svg'), 'utf8');
  const browser = await puppeteer.launch({ headless: true });
  try {
    const page = await browser.newPage();
    for (const size of sizes) {
      const output = await page.evaluate(async ({ source, edge }) => {
        const image = new Image();
        image.src = `data:image/svg+xml;base64,${btoa(source)}`;
        await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = edge; canvas.height = edge;
        const context = canvas.getContext('2d'); context.drawImage(image, 0, 0, edge, edge);
        if (edge === 128) {
          const pixels = context.getImageData(0, 0, edge, edge).data;
          for (let y = 0; y < edge; y++) for (let x = 0; x < edge; x++) {
            if (x < 16 || x >= 112 || y < 16 || y >= 112) {
              if (pixels[(y * edge + x) * 4 + 3] !== 0) throw new Error('Icon artwork exceeds 96-square padded area');
            }
          }
        }
        return canvas.toDataURL('image/png').split(',')[1];
      }, { source: svg, edge: size });
      await writeFile(path.join(root, `extension/icons/icon-${size}.png`), Buffer.from(output, 'base64'));
    }
    await cp(path.join(root, 'extension/icons/icon-128.png'), path.join(artwork, 'icon-128.png'));
    console.log(`Original SVG rasterized with ${await browser.version()}; PNG16/32/48/128, 128 has96-square art/16px transparent padding`);
  } finally { await browser.close(); }
}

// Real local web content for the captured managed app; it is not a mock Pinster UI.
const demoHTML = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Writing desk — local demo</title><style>
body{margin:0;background:#edf3f5;color:#18384b;font:20px/1.6 system-ui,sans-serif}main{max-width:900px;margin:70px auto;background:white;padding:45px;border-radius:18px}h1{font-size:42px;margin:0}p{max-width:720px}label{display:block;font-weight:bold}textarea{box-sizing:border-box;width:100%;height:190px;font:20px/1.6 system-ui;padding:20px;border:1px solid #8ba6b0;border-radius:10px}a{color:#08717d}.note{font-size:15px;color:#50636d}</style><main><h1>Writing desk</h1><p>A local demonstration page kept available as a Pinster app.</p><label for="draft">Project notes</label><textarea id="draft">Plan the next release\nKeep the app available while opening reference links.</textarea><p><a id="external" href="http://localhost:PORT/reference">Open a reference in another tab</a></p><p class="note">Public demonstration content only. No account, mail or private data.</p></main></html>`;

async function screenshots() {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'pinster-store-'));
  let browser;
  const server = createServer((_request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(demoHTML.replace('PORT', String(server.address().port)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const captures = [];
  try {
    await mkdir(artwork, { recursive: true });
    const capture = async (page, name, detail) => {
      await page.bringToFront();
      await page.screenshot({ path: path.join(artwork, name), type: 'png' });
      captures.push({ file: name, detail, sha256: sha256(await readFile(path.join(artwork, name))) });
    };
    async function launch(granted) {
      const extension = path.join(scratch, granted ? 'granted-extension' : 'optional-extension');
      await cp(path.join(root, 'build/extension'), extension, { recursive: true });
      if (granted) {
        const file = path.join(extension, 'manifest.json');
        const manifest = await json(file);
        // Fixture grants only; no production permission changes or simulated prompt screenshot.
        manifest.host_permissions = ['http://127.0.0.1/*', 'https://127.0.0.1/*'];
        await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`);
      }
      browser = await puppeteer.launch({ headless: true, protocolTimeout: 10000, defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 1 }, enableExtensions: [extension], userDataDir: path.join(scratch, granted ? 'granted-profile' : 'optional-profile') });
      const target = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('/background/worker.js'), { timeout: 10000 });
      const worker = await target.worker();
      const folder = await worker.evaluate(async url => {
        const folder = await chrome.bookmarks.create({ title: 'Everyday tools — demo' });
        await chrome.bookmarks.create({ parentId: folder.id, title: 'Writing desk', url: `${url}/notes` });
        await chrome.bookmarks.create({ parentId: folder.id, title: 'Project board', url: `${url}/board` });
        return folder.id;
      }, base);
      const page = await browser.newPage();
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
      await page.goto(`chrome-extension://${new URL(target.url()).host}/ui/options.html`);
      await page.waitForSelector('#folder'); await page.select('#folder', folder); await page.click('#apply');
      return { worker, page };
    }
    let { page } = await launch(false);
    await page.waitForFunction(() => document.querySelector('#summary').textContent.includes('Waiting for site access'), { polling: 100 });
    await capture(page, screenshotNames[0], 'Actual production optional-permission setup; demo bookmarks waiting for access. No prompt is shown.');
    await browser.close(); browser = null;
    const granted = await launch(true); page = granted.page;
    await page.waitForFunction(() => document.querySelector('#summary').textContent.startsWith('2 of 2 apps available'), { polling: 100, timeout: 15000 });
    await capture(page, screenshotNames[1], 'Actual shipped settings after fixture-only exact loopback grants; two managed apps available. Native permission prompt not represented.');
    const status = await page.evaluate(async () => (await chrome.runtime.sendMessage({ type: 'GET_STATUS' })).status);
    const binding = status.windows[0].apps[0];
    const tab = await granted.worker.evaluate(async id => chrome.tabs.get(id), binding.tabId);
    assert.equal(tab.pinned, true);
    const app = (await browser.pages()).find(candidate => candidate.url() === `${base}/notes`);
    assert(app, 'Managed demonstration app did not load');
    await app.bringToFront();
    await app.waitForFunction(() => document.querySelector('#draft'), { polling: 100 });
    await page.waitForFunction(async tabId => {
      try { const [result] = await chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, func: () => Boolean(globalThis.__pinsterLinks?.authorization) }); return result.result; }
      catch { return false; }
    }, { polling: 100, timeout: 5000 }, binding.tabId);
    const before = await app.$eval('#draft', field => field.value);
    await app.click('#external');
    const destination = await browser.waitForTarget(target => target.type() === 'page' && target.url() === `http://localhost:${port}/reference`, { timeout: 5000 });
    assert(destination, 'Supported external link did not open');
    assert.equal(app.url(), `${base}/notes`);
    assert.equal(await app.$eval('#draft', field => field.value), before);
    assert.equal((await granted.worker.evaluate(async id => chrome.tabs.get(id), binding.tabId)).pinned, true);
    await capture(app, screenshotNames[2], 'Actual pinned demo app after trusted external-link click opened a separate ordinary tab; source URL/draft/pin retained. Page content only, no fabricated native tab strip.');
    const manifest = await json(path.join(root, 'extension/manifest.json'));
    await writeFile(path.join(artwork, 'provenance.json'), `${JSON.stringify({ generatedAt: new Date().toISOString(), version: manifest.version, sourceHash: await packageHash(path.join(root, 'build/extension')), browser: await browser.version(), viewport: [1280, 800], fixtures: 'Local demonstration data; scratch-only host grants for ready capture; no private profile/Gmail; unchanged executable extension source.', captures }, null, 2)}\n`);
    console.log(`Captured ${captures.length} real1280x800 PNGs; provenance assets/webstore/provenance.json`);
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await rm(scratch, { recursive: true, force: true });
  }
}

async function check() {
  const manifest = await json(path.join(root, 'extension/manifest.json'));
  const pkg = await json(path.join(root, 'package.json'));
  assert.equal(manifest.version, pkg.version, 'Package/manifest versions differ');
  assert.deepEqual([...manifest.permissions].sort(), ['alarms', 'bookmarks', 'scripting', 'storage', 'webNavigation']);
  assert.deepEqual([...manifest.optional_host_permissions].sort(), ['http://*/*', 'https://*/*']);
  assert(!manifest.host_permissions?.length, 'Production must retain per-host optional access');
  assert.equal(manifest.content_security_policy.extension_pages, "script-src 'self'; object-src 'self'");
  for (const size of sizes) {
    const relative = `icons/icon-${size}.png`;
    assert.equal(manifest.icons?.[String(size)], relative, `Manifest missing icon${size}`);
    assert.deepEqual(await pngSize(path.join(root, 'extension', relative)), [size, size]);
  }
  assert.deepEqual(await pngSize(path.join(artwork, 'icon-128.png')), [128, 128]);
  assert((await readFile(path.join(artwork, 'icon-128.png'))).equals(await readFile(path.join(root, 'extension/icons/icon-128.png'))), 'Store/package128 icons differ');
  for (const name of screenshotNames) assert.deepEqual(await pngSize(path.join(artwork, name)), [1280, 800]);
  const listing = await readFile(path.join(root, 'docs/webstore/LISTING.md'), 'utf8');
  const listingVersion = listing.match(/Version \/ minimum \|[^\n]*?(\d+\.\d+\.\d+)/)?.[1];
  assert.equal(listingVersion, manifest.version, 'Update listing version against final package');
  const archive = path.join(root, `dist/pinster-${manifest.version}.zip`);
  const archivedManifest = JSON.parse(execFileSync('unzip', ['-p', archive, 'manifest.json'], { encoding: 'utf8' }));
  assert.deepEqual(archivedManifest, manifest, 'ZIP manifest is stale');
  const names = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n').sort();
  const sourceFiles = (await filesIn(path.join(root, 'extension'))).map(file => path.relative(path.join(root, 'extension'), file)).sort();
  assert.deepEqual(names, sourceFiles, 'ZIP has missing or extra files');
  for (const name of names) assert(execFileSync('unzip', ['-p', archive, name]).equals(await readFile(path.join(root, 'extension', name))), `ZIP source mismatch: ${name}`);
  const provenance = await json(path.join(artwork, 'provenance.json'));
  assert.equal(provenance.version, manifest.version, 'Screenshots use stale package version');
  assert.equal(provenance.sourceHash, await packageHash(path.join(root, 'extension')), 'Screenshots use stale runtime source');
  const pinnedBrowser = await json(path.join(root, 'tools/browser.json'));
  assert(provenance.browser.endsWith(`/${pinnedBrowser.version}`), 'Capture browser differs from pinned CFT');
  assert.deepEqual(provenance.captures.map(capture => capture.file), screenshotNames, 'Missing screenshot provenance');
  for (const capture of provenance.captures) assert.equal(capture.sha256, sha256(await readFile(path.join(artwork, capture.file))), `Screenshot bytes changed: ${capture.file}`);
  const zipHash = sha256(await readFile(archive));
  assert((await readFile(`${archive}.sha256`, 'utf8')).startsWith(zipHash), 'ZIP checksum sidecar stale');
  console.log(`Web Store preparation checks PASS: v${manifest.version}, icons/dimensions/manifest/listing/ZIP/source/screenshots; ZIP SHA256${zipHash}`);
  console.log('Publisher registration/authentication, privacy URL/certifications, actual upload/review/publication are separate dashboard steps; not claimed here.');
}

const command = process.argv[2];
if (command === 'icons') await icons();
else if (command === 'screenshots') await screenshots();
else if (command === 'check') await check();
else throw new Error('Use icons, screenshots or check');
