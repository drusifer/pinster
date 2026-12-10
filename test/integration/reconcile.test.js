import test from 'node:test';
import assert from 'node:assert/strict';
import { createController } from '../../extension/background/reconcile.js';

function fixture({ grants = ['app.test'], tabs = [], windows = [{ id: 1, type: 'normal', incognito: false }], session, children } = {}) {
  let time = 0, next = 100;
  const copy = value => structuredClone(value);
  const data = { local: { schemaVersion: 1, folderId: 'folder' }, session: session ? { pinsterState: copy(session) } : {} };
  const calls = [], liveTabs = copy(tabs), liveWindows = copy(windows), access = new Set(grants);
  let entries = children || [{ id: 'a', title: 'App', url: 'https://app.test/a' }];
  const chrome = {
    runtime: { id: 'extension' },
    storage: Object.fromEntries(['local', 'session'].map(area => [area, {
      get: async () => copy(data[area]), set: async values => Object.assign(data[area], copy(values)),
    }])),
    bookmarks: {
      get: async id => { if (id !== 'folder') throw new Error('Missing folder'); return [{ id, title: 'Apps' }]; },
      getChildren: async () => copy(entries),
    },
    permissions: { contains: async ({ origins }) => access.has(new URL(origins[0]).hostname) },
    scripting: {
      getRegisteredContentScripts: async () => [], registerContentScripts: async () => {}, updateContentScripts: async () => {}, unregisterContentScripts: async () => {},
      executeScript: async () => [{ frameId: 0, documentId: 'document', result: 'https://app.test/a' }],
    },
    windows: { getAll: async () => copy(liveWindows) },
    tabs: {
      get: async id => copy(liveTabs.find(t => t.id === id)), sendMessage: async () => {},
      query: async ({ windowId }) => copy(liveTabs.filter(tab => windowId === undefined || tab.windowId === windowId)),
      create: async options => { calls.push(['create', copy(options)]); const tab = { id: next++, index: liveTabs.filter(t => t.windowId === options.windowId && t.pinned).length, ...options }; liveTabs.push(tab); return copy(tab); },
      move: async (id, { index }) => {
        calls.push(['move', id, index]); const tab = liveTabs.find(t => t.id === id);
        const inWindow = liveTabs.filter(t => t.windowId === tab.windowId).sort((a, b) => a.index - b.index);
        inWindow.splice(inWindow.indexOf(tab), 1); inWindow.splice(index, 0, tab);
        inWindow.forEach((t, i) => { t.index = i; }); return copy(tab);
      },
    },
  };
  let scheduled;
  const make = () => createController(chrome, { now: () => time, schedule: delay => { scheduled = delay; } });
  return { chrome, data, calls, liveTabs, liveWindows, access, make, setTime: value => { time = value; }, setChildren: value => { entries = value; }, get scheduled() { return scheduled; } };
}

test('hydration observes quiet startup, persists deadline, adopts before create and serializes overlapping events', async () => {
  const f = fixture(); const c = f.make();
  await c.dispatch('BOOT'); assert.equal(f.calls.length, 0); assert.equal(f.scheduled, 2000);
  f.setTime(1500);
  f.liveTabs.push({ id: 7, windowId: 1, index: 0, pinned: true, url: 'https://app.test/account' });
  await c.dispatch('TAB_ACTIVITY', { windowId: 1 });
  assert.equal((await c.status()).windows[0].apps[0].reused, true);
  f.setTime(4000);
  await Promise.all([c.dispatch('TIMER'), c.dispatch('PERMISSIONS'), c.dispatch('TABS')]);
  assert.equal(f.calls.filter(call => call[0] === 'create').length, 0);
  assert.equal(f.liveTabs[0].url, 'https://app.test/account');
});

test('worker restart keeps suppression; primary Restore and browser startup clear it while secondary stays untouched', async () => {
  const f = fixture({ windows: [{ id: 1, type: 'normal' }, { id: 2, type: 'normal' }] }); let c = f.make();
  await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  assert.equal(f.calls.filter(call => call[0] === 'create').length, 1);
  assert.equal(f.liveTabs.filter(t => t.windowId === 2).length, 0);
  const first = f.liveTabs.find(t => t.windowId === 1);
  f.liveTabs.splice(f.liveTabs.indexOf(first), 1);
  await c.dispatch('TAB_REMOVED', { tabId: first.id, windowId: 1 });
  c = f.make(); await c.dispatch('BOOT');
  assert.equal((await c.status()).windows.find(w => w.id === 1).apps[0].state, 'suppressed');
  await c.dispatch('RESTORE', { scope: 'primary' }); assert.equal(f.liveTabs.length, 1);
  const pin = f.liveTabs.find(t => t.windowId === 1); pin.pinned = false;
  await c.dispatch('TAB_UPDATED', { tabId: pin.id, change: { pinned: false }, tab: pin });
  assert.equal(f.liveTabs.length, 1);
  await c.dispatch('STARTUP'); f.setTime(4000); await c.dispatch('TIMER');
  assert.equal(f.liveTabs.length, 2); assert.equal(pin.pinned, false);
  assert.equal(f.liveTabs.filter(t => t.windowId === 2).length, 0);
});

test('denied hosts defer adoption/creation, revoked known off-host binding stays available', async () => {
  const f = fixture({ grants: [], tabs: [{ id: 8, windowId: 1, index: 0, pinned: true, url: 'https://app.test/account' }] });
  const c = f.make(); await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  assert.equal((await c.status()).windows[0].apps[0].state, 'waiting-access'); assert.equal(f.calls.length, 0);
  f.access.add('app.test'); await c.dispatch('PERMISSIONS');
  f.liveTabs[0].url = 'https://login.test/'; f.access.clear(); await c.dispatch('PERMISSIONS');
  const app = (await c.status()).windows[0].apps[0]; assert.equal(app.tabId, 8); assert.equal(app.access, false);
  assert.equal(f.calls.length, 0);
});

test('two-pass reuse, unrelated pins, correct creation window, inactive pins and configuration-only order', async () => {
  const f = fixture({
    tabs: [{ id: 1, windowId: 1, index: 0, pinned: true, url: 'https://app.test/b' }, { id: 2, windowId: 1, index: 1, pinned: true, url: 'https://other.test' }, { id: 3, windowId: 1, index: 2, pinned: true, url: 'https://app.test/account' }, { id: 4, windowId: 1, index: 3, pinned: false, url: 'https://app.test/c' }],
    children: [{ id: 'a', url: 'https://app.test/a' }, { id: 'b', url: 'https://app.test/b' }, { id: 'c', url: 'https://app.test/c' }],
    windows: [{ id: 1, type: 'normal' }, { id: 2, type: 'popup' }, { id: 3, type: 'normal', incognito: true }],
  });
  const c = f.make(); await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  const apps = (await c.status()).windows[0].apps;
  assert.deepEqual(apps.map(a => a.tabId), [3, 1, 100]);
  assert.deepEqual(f.calls.find(call => call[0] === 'create')[1], { windowId: 1, url: 'https://app.test/c', pinned: true, active: false });
  await c.dispatch('RESTORE', { scope: 'primary' });
  assert.deepEqual(f.liveTabs.filter(t => t.pinned).sort((a, b) => a.index - b.index).map(t => t.id), [2, 3, 1, 100]);
  const moves = f.calls.filter(call => call[0] === 'move').length;
  await c.dispatch('TAB_ACTIVITY', { windowId: 1 }); assert.equal(f.calls.filter(call => call[0] === 'move').length, moves);
  assert.equal(f.liveTabs.find(t => t.id === 4).pinned, false);
});

test('unknown create is persisted before issue, reobserved after restart and never blindly replayed', async () => {
  const f = fixture(); let c = f.make(); const create = f.chrome.tabs.create;
  f.chrome.tabs.create = async options => { assert.equal(Object.values(f.data.session.pinsterState.mutations)[0].state, 'issued'); await create(options); throw new Error('Lost reply'); };
  await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  c = f.make(); await c.dispatch('BOOT'); await c.dispatch('RESTORE', { scope: 'primary' });
  assert.equal(f.liveTabs.length, 1); assert.equal((await c.status()).windows[0].apps[0].tabId, 100);
  const g = fixture(); const d = g.make(); g.chrome.tabs.create = async () => { throw new Error('Unknown failure'); };
  await d.dispatch('BOOT'); g.setTime(2000); await d.dispatch('TIMER');
  const state = (await d.status()).windows[0].apps[0].state; assert.equal(state, 'uncertain');
  await d.dispatch('RESTORE', { scope: 'primary' }); assert.equal((await d.status()).windows[0].apps[0].state, 'uncertain');
});

test('bookmark removal/edit/missing folder release ownership without changing existing tabs or suppression', async () => {
  const f = fixture(); const c = f.make(); await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  const original = structuredClone(f.liveTabs[0]);
  f.setChildren([{ id: 'a', url: 'https://app.test/new' }]); await c.dispatch('BOOKMARKS');
  assert.equal(f.liveTabs.length, 1); assert.deepEqual(f.liveTabs[0], original); // new definition may reuse the intact old pin
  f.chrome.bookmarks.get = async () => { throw new Error('Missing folder'); };
  await c.dispatch('BOOKMARKS'); assert.equal((await c.status()).configurationError, 'Source folder is missing. Select another folder.');
  assert.equal(Object.keys(f.data.session.pinsterState.bindings).length, 0); assert.deepEqual(f.liveTabs[0], original);
});

test('move out of primary suppresses primary and leaves secondary untouched; promoted-window observation has fixed maximum', async () => {
  const f = fixture(); const c = f.make(); await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  const tab = f.liveTabs[0]; f.liveWindows.push({ id: 2, type: 'normal' });
  tab.windowId = 2;
  await c.dispatch('TAB_DETACHED', { tabId: tab.id, windowId: 1 });
  await c.dispatch('WINDOW_CREATED', { windowId: 2 });
  const s = await c.status();
  assert.equal(s.windows.length, 1);
  assert.equal(s.windows[0].id, 1);
  assert.equal(s.windows[0].apps[0].state, 'suppressed');
  assert.equal(f.liveTabs.filter(t => t.windowId === 2).length, 1);
  assert.equal(f.liveTabs.filter(t => t.windowId === 1).length, 0);
  // Closing primary promotes window 3 (when window 2 is closed too) with a fixed 10s maximum observation deadline.
  f.liveWindows.splice(0, f.liveWindows.length, { id: 3, type: 'normal' });
  f.liveTabs.length = 0;
  await c.dispatch('WINDOW_REMOVED', { windowId: 1 });
  for (let time = 3500; time <= 11000; time += 1500) { f.setTime(time); await c.dispatch('TAB_ACTIVITY', { windowId: 3 }); }
  f.setTime(12000); await c.dispatch('TIMER'); assert.equal(f.liveTabs.filter(t => t.windowId === 3).length, 1);
});

test('delayed-source-detach preserves a moved pin already adopted after primary switch', async () => {
  const f = fixture(); const c = f.make();
  await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  const tab = f.liveTabs[0];
  f.liveWindows.push({ id: 2, type: 'normal' }); tab.windowId = 2;
  await c.dispatch('SET_PRIMARY_WINDOW', { windowId: 2 });
  assert.equal((await c.status()).windows[0].apps[0].tabId, tab.id);
  await c.dispatch('TAB_DETACHED', { tabId: tab.id, windowId: 1 });
  const status = await c.status();
  assert.equal(status.primaryWindowId, 2);
  assert.equal(status.windows[0].apps[0].tabId, tab.id);
  assert.equal(status.windows[0].apps[0].state, 'available');
  assert.equal(f.liveTabs.length, 1);
});

test('session loss starts new observation, while saved deadlines expire without restarting after worker wake', async () => {
  const f = fixture(); let c = f.make(); await c.dispatch('BOOT');
  f.setTime(15000); c = f.make(); await c.dispatch('BOOT'); assert.equal(f.liveTabs.length, 1);
  assert.equal(f.data.local.folderId, 'folder'); assert.equal('bindings' in f.data.local, false);
});

test('configuration ordering survives quiet observation when missing first app is created later', async () => {
  const f = fixture({ tabs: [{ id: 8, windowId: 1, index: 0, pinned: true, url: 'https://app.test/b' }], children: [{ id: 'a', url: 'https://app.test/a' }, { id: 'b', url: 'https://app.test/b' }] });
  const c = f.make(); await c.dispatch('SELECT_FOLDER', { folderId: 'folder' });
  f.setTime(2000); await c.dispatch('TIMER');
  assert.deepEqual(f.liveTabs.filter(t => t.pinned).sort((a, b) => a.index - b.index).map(t => t.id), [100, 8]);
});

test('queued revoke invalidates an awaiting content probe before controller can process the release', async () => {
  const f = fixture({ tabs: [{ id: 7, windowId: 1, pinned: true, index: 0, url: 'https://app.test/a' }] }), c = f.make();
  await c.dispatch('BOOT');
  let resume, started;
  const paused = new Promise(resolve => { started = resolve; });
  f.chrome.scripting.executeScript = async options => {
    if (options.files) return [];
    started(); await new Promise(resolve => { resume = resolve; });
    return [{ frameId: 0, documentId: 'document', result: 'https://app.test/a' }];
  };
  const message = c.content({ type: 'OPEN_LINK', requestId: 'race', destination: 'https://external.test/', bindingEpoch: f.data.session.pinsterState.bindings[Object.keys(f.data.session.pinsterState.bindings)[0]].epoch }, { id: 'extension', tab: { id: 7 }, frameId: 0, documentId: 'document' });
  await paused;
  const revoke = c.dispatch('PERMISSIONS'); resume();
  assert.equal((await message).state, 'rejected'); await revoke;
  assert.equal(f.calls.filter(call => call[0] === 'create').length, 0);
});

test('unrelated ordinary-tab navigation does not clear working app content authorization', async () => {
  const f = fixture({ tabs: [{ id: 7, windowId: 1, pinned: true, index: 0, url: 'https://app.test/a' }] }), c = f.make(), invalidated = [];
  await c.dispatch('BOOT'); f.chrome.tabs.sendMessage = async id => { invalidated.push(id); };
  await c.dispatch('TAB_UPDATED', { tabId: 99, change: { url: 'https://external.test/' }, tab: { id: 99, windowId: 1, url: 'https://external.test/' } });
  assert.deepEqual(invalidated, []);
});

test('managed navigation remains relevant while configuration APIs are awaited', async () => {
  const f = fixture({ tabs: [{ id: 7, windowId: 1, pinned: true, index: 0, url: 'https://app.test/a' }] }), c = f.make();
  await c.dispatch('BOOT');
  let entered, resume;
  const paused = new Promise(resolve => { entered = resolve; });
  const get = f.chrome.bookmarks.get;
  f.chrome.bookmarks.get = async id => { entered(); await new Promise(resolve => { resume = resolve; }); return get(id); };
  const status = c.status(); await paused;
  try { assert.equal(c.navigationRelevant(7), true, 'A config read must not temporarily hide a managed pin'); }
  finally { resume(); await status; }
});

test('navigation during hydrated configuration read defers a persisted restore', async () => {
  const f = fixture({ tabs: [{ id: 7, windowId: 1, pinned: true, index: 0, url: 'https://app.test/a' }] });
  await f.make().dispatch('BOOT');
  const binding = Object.values(f.data.session.pinsterState.bindings)[0];
  f.data.session.pinsterState.recoveries.test = { tabId: 7, windowId: 1, definitionKey: binding.definitionKey, bindingEpoch: binding.epoch,
    documentId: 'destination', url: 'https://external.test/', returnURL: 'https://app.test/a', phase: 'opened', createdAt: 0 };
  f.chrome.webNavigation = { getFrame: async () => ({ documentId: 'destination', url: 'https://external.test/', documentLifecycle: 'active' }) };
  f.chrome.tabs.update = async id => { f.calls.push(['update', id]); };
  let entered, resume;
  const paused = new Promise(resolve => { entered = resolve; }); const get = f.chrome.bookmarks.get;
  f.chrome.bookmarks.get = async id => { entered(); await new Promise(resolve => { resume = resolve; }); return get(id); };
  const c = f.make(), status = c.status(); await paused;
  c.invalidate('NAV_START', { tabId: 7, frameId: 0 }); resume(); await status;
  assert.deepEqual(f.calls, []);
});

test('permission revocation waking a suspended worker invalidates the hydrated content binding', async () => {
  const f = fixture({ tabs: [{ id: 7, windowId: 1, pinned: true, index: 0, url: 'https://app.test/a' }] });
  await f.make().dispatch('BOOT'); f.access.clear(); const invalidated = [];
  f.chrome.tabs.sendMessage = async id => { invalidated.push(id); };
  await f.make().dispatch('PERMISSIONS'); assert.deepEqual(invalidated, [7]);
});

test('Chrome tab replacement preserves session ownership; whole-window closing never refills pins', async () => {
  const f = fixture(); const c = f.make(); await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  const oldId = f.liveTabs[0].id; f.liveTabs[0].id = 200;
  await c.dispatch('TAB_REPLACED', { oldId, newId: 200 });
  assert.equal((await c.status()).windows[0].apps[0].tabId, 200);
  f.liveTabs.length = 0;
  await c.dispatch('TAB_REMOVED', { tabId: 200, windowId: 1, isWindowClosing: true });
  assert.equal(f.liveTabs.length, 0); assert.equal((await c.status()).windows.length, 0);
});

test('unrelated bookmark events preserve manual ordering and title updates do not extend startup wait', async () => {
  const f = fixture({ tabs: [{ id: 1, windowId: 1, index: 0, pinned: true, url: 'https://app.test/a' }, { id: 2, windowId: 1, index: 1, pinned: true, url: 'about:blank' }] });
  const c = f.make(); await c.dispatch('BOOT');
  f.setTime(1500); await c.dispatch('TAB_UPDATED', { tabId: 1, change: { title: 'New title' }, tab: f.liveTabs[0] });
  f.setTime(2000); await c.dispatch('BOOKMARKS', { id: 'unrelated', parentId: 'another-folder' });
  assert.equal(f.calls.filter(call => call[0] === 'move').length, 0);
  assert.equal((await c.status()).windows[0].observing, false);
});

test('bookmark reorder keeps existing per-window suppression; regrant adopts before any new creation', async () => {
  const f = fixture({ children: [{ id: 'a', url: 'https://app.test/a' }, { id: 'b', url: 'https://app.test/b' }] });
  const c = f.make(); await c.dispatch('BOOT'); f.setTime(2000); await c.dispatch('TIMER');
  const removed = f.liveTabs.shift(); await c.dispatch('TAB_REMOVED', { tabId: removed.id, windowId: 1 });
  f.setChildren([{ id: 'b', url: 'https://app.test/b' }, { id: 'a', url: 'https://app.test/a' }]);
  await c.dispatch('BOOKMARKS');
  assert.equal((await c.status()).windows[0].apps[1].state, 'suppressed'); assert.equal(f.liveTabs.length, 1);
  f.access.clear(); await c.dispatch('PERMISSIONS');
  f.liveTabs.push({ id: 99, windowId: 1, index: 1, pinned: true, url: 'https://app.test/a' });
  await c.dispatch('RESTORE', { scope: 'primary' });
  assert.equal((await c.status()).windows[0].apps[1].state, 'waiting-access');
  f.access.add('app.test'); await c.dispatch('PERMISSIONS');
  assert.equal((await c.status()).windows[0].apps[1].tabId, 99); assert.equal(f.liveTabs.length, 2);
});

// Drives the real controller the way worker.js does, with a navigable pinned app.
async function navigable() {
  const f = fixture({ tabs: [{ id: 7, windowId: 1, pinned: true, index: 0, url: 'https://app.test/a', status: 'complete' }] });
  let frame = { documentId: 'app', url: 'https://app.test/a', documentLifecycle: 'active' };
  f.chrome.webNavigation = { getFrame: async () => structuredClone(frame) };
  f.chrome.tabs.update = async id => { f.calls.push(['update', id]); };
  await f.make().dispatch('BOOT');
  const go = async (controller, url, overrides = {}, tabId = 7) => {
    await controller.dispatch('NAV_START', { tabId, frameId: 0, url });
    const detail = { tabId, frameId: 0, documentId: url, url, transitionType: 'link', transitionQualifiers: [], ...overrides };
    if (tabId === 7) frame = { documentId: detail.documentId, url, documentLifecycle: 'active' };
    await controller.dispatch('NAV_COMMITTED', detail);
  };
  // Attach rather than spread: `scheduled` is a live getter.
  return Object.assign(f, { go, created: () => f.calls.filter(call => call[0] === 'create') });
}

test('alarm sweep in a restarted worker recovers a settled departure but not a form sign-in', async () => {
  for (const [transitionType, expected] of [['link', 1], ['form_submit', 0]]) {
    const f = await navigable();
    await f.go(f.make(), 'https://external.test/', { transitionType });
    assert.equal(f.created().length, 0);
    f.setTime(30000);
    assert.equal(await f.make().dispatch('SWEEP'), undefined, 'A sweep has no status to publish');
    assert.equal(f.created().length, expected, transitionType);
    assert.equal(f.calls.filter(call => call[0] === 'update').length, expected);
    // A sweep leaves the boot observation timer alone.
    assert.equal(f.scheduled, 2000);
  }
});

test('address-bar entry recovers through the controller; unmanaged navigation URLs are never stored', async () => {
  const f = await navigable(), c = f.make();
  await f.go(c, 'https://private.test/secret', {}, 55);
  assert.doesNotMatch(JSON.stringify(f.data), /private\.test/);
  await f.go(c, 'https://external.test/', { transitionType: 'typed', transitionQualifiers: ['from_address_bar'] });
  assert.deepEqual(f.created(), [['create', { windowId: 1, url: 'https://external.test/', pinned: false, active: true }]]);
});

test('Restore lets the sweep move a pin to the same destination host again', async () => {
  const f = await navigable(), c = f.make();
  const leave = async (documentId, time) => { await f.go(c, 'https://external.test/', { documentId }); f.setTime(time); await c.dispatch('SWEEP'); };
  const home = async (documentId, time) => {
    await f.go(c, 'https://app.test/a', { documentId }); f.setTime(time); await c.dispatch('SWEEP'); f.setTime(time + 30000); await c.dispatch('SWEEP');
  };
  await leave('one', 30000); await home('home-one', 60000); await leave('two', 150000);
  assert.deepEqual(f.created().map(call => call[1].active), [false]);
  await home('home-two', 180000);
  await c.dispatch('RESTORE', { scope: 'primary' });
  await leave('three', 270000);
  assert.equal(f.created().length, 2);
});
