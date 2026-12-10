import test from 'node:test';
import assert from 'node:assert/strict';
import { createController } from '../../extension/background/reconcile.js';
import { matchPins } from '../../extension/core/matching.js';

function fixture({ grants = ['app.test'], tabs = [], windows = [{ id: 1, type: 'normal', incognito: false, focused: true }], session, children } = {}) {
  let time = 0, next = 100;
  const copy = value => structuredClone(value);
  const data = { local: { schemaVersion: 1, folderId: 'folder' }, session: session ? { pinsterState: copy(session) } : {} };
  const calls = [], messages = [], executions = [], liveTabs = copy(tabs), liveWindows = copy(windows), access = new Set(grants);
  let registered = [];
  const entries = children || [{ id: 'a', title: 'App A', url: 'https://app.test/a' }];
  const chrome = {
    runtime: { id: 'extension' },
    storage: Object.fromEntries(['local', 'session'].map(area => [area, {
      get: async () => copy(data[area]),
      set: async values => Object.assign(data[area], copy(values)),
    }])),
    bookmarks: {
      get: async id => { if (id !== 'folder') throw new Error('Missing folder'); return [{ id, title: 'Apps' }]; },
      getChildren: async () => copy(entries),
    },
    permissions: { contains: async ({ origins }) => access.has(new URL(origins[0]).hostname) },
    scripting: {
      getRegisteredContentScripts: async () => copy(registered),
      registerContentScripts: async list => { registered = copy(list); },
      updateContentScripts: async list => { registered = copy(list); },
      unregisterContentScripts: async () => { registered = []; },
      executeScript: async details => {
        executions.push({ target: copy(details.target), files: details.files ? copy(details.files) : null });
        if (details.files) return [];
        const tab = liveTabs.find(t => t.id === details.target.tabId);
        return [{ frameId: 0, documentId: 'document', result: tab?.url || 'https://app.test/a' }];
      },
    },
    windows: { getAll: async () => copy(liveWindows) },
    tabs: {
      get: async id => copy(liveTabs.find(t => t.id === id)),
      sendMessage: async (tabId, message) => { messages.push([tabId, copy(message)]); },
      query: async ({ windowId }) => copy(liveTabs.filter(tab => windowId === undefined || tab.windowId === windowId)),
      create: async options => {
        calls.push(['create', copy(options)]);
        const tab = { id: next++, index: liveTabs.filter(t => t.windowId === options.windowId && t.pinned).length, ...options };
        liveTabs.push(tab);
        return copy(tab);
      },
      move: async (id, { index }) => {
        calls.push(['move', id, index]);
        const tab = liveTabs.find(t => t.id === id);
        const inWindow = liveTabs.filter(t => t.windowId === tab.windowId).sort((a, b) => a.index - b.index);
        inWindow.splice(inWindow.indexOf(tab), 1);
        inWindow.splice(index, 0, tab);
        inWindow.forEach((t, i) => { t.index = i; });
        return copy(tab);
      },
    },
  };
  let scheduled;
  const make = () => createController(chrome, { now: () => time, schedule: delay => { scheduled = delay; } });
  return { chrome, data, calls, messages, executions, liveTabs, liveWindows, access, make, setTime: value => { time = value; }, get scheduled() { return scheduled; } };
}

test('Issue A: opening a second normal window must keep pins only in the primary window', async () => {
  const f = fixture();
  const c = f.make();
  await c.dispatch('BOOT');
  f.setTime(2000);
  await c.dispatch('TIMER');
  assert.equal(f.liveTabs.filter(t => t.windowId === 1 && t.pinned).length, 1);

  f.liveWindows.push({ id: 2, type: 'normal', incognito: false, focused: true });
  await c.dispatch('WINDOW_CREATED', { windowId: 2 });
  assert.equal(f.scheduled, null, 'Opening a secondary normal window must not schedule a timer');
  await c.dispatch('TAB_ACTIVITY', { windowId: 2 });
  assert.equal(f.scheduled, null, 'Secondary window tab activity must not schedule a timer');
  f.setTime(5000);
  await c.dispatch('TIMER');

  assert.equal(f.liveTabs.filter(t => t.windowId === 2 && t.pinned).length, 0, 'Secondary normal window must not receive automatic app pins');
  assert.equal(f.calls.filter(call => call[0] === 'create').length, 1, 'Only the primary window should have created pins');
});

test('Primary window auto-failover (Option A) prefers matching pins, then focused, then lowest ID, and observes before creating', async t => {
  await t.test('prefers remaining normal window with the most matching pins (including pendingUrl)', async () => {
    const f = fixture({
      windows: [
        { id: 1, type: 'normal', incognito: false, focused: true },
        { id: 2, type: 'normal', incognito: false, focused: true },
        { id: 3, type: 'normal', incognito: false, focused: false },
      ],
      tabs: [
        { id: 30, windowId: 3, index: 0, pinned: true, url: '', pendingUrl: 'https://app.test/a', status: 'loading' },
      ],
    });
    const c = f.make();
    // Initial selection prefers window 3 because it already holds a matching pin.
    const initial = await c.dispatch('BOOT');
    assert.equal(initial.primaryWindowId, 3);
    // Switch primary to window 1 explicitly, then close window 1.
    await c.dispatch('SET_PRIMARY_WINDOW', { windowId: 1 });
    assert.equal((await c.status()).primaryWindowId, 1);
    f.liveWindows.shift();
    f.liveTabs.splice(0, f.liveTabs.length, ...f.liveTabs.filter(tab => tab.windowId !== 1));
    const afterClose = await c.dispatch('WINDOW_REMOVED', { windowId: 1 });
    assert.equal(afterClose.primaryWindowId, 3, 'Auto-failover should promote window with matching pin over focused lower-ID window');
    assert.equal(afterClose.windows.length, 1);
    assert.equal(afterClose.windows[0].apps[0].tabId, 30);
  });

  await t.test('prefers focused window over lowest ID when no remaining window has matching pins, and waits quiet period before creating', async () => {
    const f = fixture({
      windows: [
        { id: 1, type: 'normal', incognito: false, focused: true },
        { id: 2, type: 'normal', incognito: false, focused: false },
        { id: 3, type: 'normal', incognito: false, focused: true },
      ],
    });
    const c = f.make();
    await c.dispatch('BOOT');
    f.setTime(2000);
    await c.dispatch('TIMER');
    assert.equal((await c.status()).primaryWindowId, 1);
    assert.equal(f.calls.filter(call => call[0] === 'create').length, 1);

    // Primary window begins closing via TAB_REMOVED isWindowClosing.
    const tab1 = f.liveTabs.find(tab => tab.windowId === 1);
    f.liveTabs.splice(f.liveTabs.indexOf(tab1), 1);
    const duringClose = await c.dispatch('TAB_REMOVED', { tabId: tab1.id, windowId: 1, isWindowClosing: true });
    assert.equal(duringClose.primaryWindowId, 3, 'Should promote focused remaining normal window');
    assert.equal(duringClose.windows[0].observing, true, 'Promoted window must observe quiet period before creating missing pins');
    assert.equal(f.calls.filter(call => call[0] === 'create').length, 1);
    assert.equal(f.scheduled, 2000);

    f.liveWindows.shift();
    await c.dispatch('WINDOW_REMOVED', { windowId: 1 });
    f.setTime(4000);
    await c.dispatch('TIMER');
    assert.equal(f.liveTabs.filter(tab => tab.windowId === 3 && tab.pinned).length, 1);
    assert.equal(f.liveTabs.filter(tab => tab.windowId === 2 && tab.pinned).length, 0);
  });

  await t.test('falls back to lowest windowId when no remaining window is focused or has matching pins', async () => {
    const f = fixture({
      windows: [
        { id: 10, type: 'normal', incognito: false, focused: true },
        { id: 7, type: 'normal', incognito: false, focused: false },
        { id: 4, type: 'normal', incognito: false, focused: false },
      ],
    });
    const c = f.make();
    await c.dispatch('BOOT');
    assert.equal((await c.status()).primaryWindowId, 10);
    f.liveWindows.shift();
    const afterClose = await c.dispatch('WINDOW_REMOVED', { windowId: 10 });
    assert.equal(afterClose.primaryWindowId, 4, 'Should fall back to lowest normal windowId');
  });
});

test('SET_PRIMARY_WINDOW switches primary window without touching tabs in the old primary window', async () => {
  const f = fixture({
    windows: [
      { id: 1, type: 'normal', incognito: false, focused: true },
      { id: 2, type: 'normal', incognito: false, focused: false },
    ],
    tabs: [
      { id: 20, windowId: 2, index: 0, pinned: true, url: 'https://other.test/' },
    ],
  });
  const c = f.make();
  await c.dispatch('BOOT');
  f.setTime(2000);
  await c.dispatch('TIMER');
  const oldPrimaryTab = structuredClone(f.liveTabs.find(tab => tab.windowId === 1));
  assert.ok(oldPrimaryTab);

  const switched = await c.dispatch('SET_PRIMARY_WINDOW', { windowId: 2 });
  assert.equal(switched.primaryWindowId, 2);
  assert.equal(switched.windows.length, 1);
  assert.equal(switched.windows[0].id, 2);
  assert.equal(switched.windows[0].apps[0].state, 'available');
  // Old primary window tab must remain completely untouched and unsuppressed.
  assert.deepEqual(f.liveTabs.find(tab => tab.id === oldPrimaryTab.id), oldPrimaryTab);
  assert.equal(Object.keys(f.data.session.pinsterState.suppressions).length, 0);
  // New primary window orders managed pin after unrelated pin.
  assert.deepEqual(
    f.liveTabs.filter(tab => tab.windowId === 2 && tab.pinned).sort((a, b) => a.index - b.index).map(tab => tab.id),
    [20, switched.windows[0].apps[0].tabId],
  );
  // Switching back adopts the untouched pin in window 1 without creating another tab.
  const createsBeforeSwitchBack = f.calls.filter(call => call[0] === 'create').length;
  const back = await c.dispatch('SET_PRIMARY_WINDOW', { windowId: 1 });
  assert.equal(back.primaryWindowId, 1);
  assert.equal(back.windows[0].apps[0].tabId, oldPrimaryTab.id);
  assert.equal(f.calls.filter(call => call[0] === 'create').length, createsBeforeSwitchBack);
});

test('Issue B1: matchPins and reconcile must adopt a loading/restored pinned tab with pendingUrl and empty url', async t => {
  await t.test('matchPins recognizes candidate.pendingUrl when candidate.url is empty', () => {
    const loadingTab = { id: 7, windowId: 1, index: 0, pinned: true, url: '', pendingUrl: 'https://app.test/a', status: 'loading' };
    const app = { id: 'a', key: JSON.stringify(['a', 'https://app.test/a']), title: 'App A', url: 'https://app.test/a', host: 'app.test' };
    const matched = matchPins([app], [loadingTab]);
    assert.equal(matched.get(app.key)?.id, 7, 'matchPins must recognize candidate.pendingUrl when candidate.url is empty');
  });

  await t.test('reconcile adopts pendingUrl pinned tab instead of creating a duplicate', async () => {
    const loadingTab = { id: 7, windowId: 1, index: 0, pinned: true, url: '', pendingUrl: 'https://app.test/a', status: 'loading' };
    const f = fixture({ tabs: [loadingTab] });
    const c = f.make();
    await c.dispatch('BOOT');
    f.setTime(2000);
    await c.dispatch('TIMER');

    assert.equal(f.calls.filter(call => call[0] === 'create').length, 0, 'Reconcile must adopt the pendingUrl pin instead of duplicating it');
    assert.equal(f.liveTabs.filter(t => t.pinned).length, 1);
    assert.equal((await c.status()).windows[0].apps[0].offHost, false);
  });
});

test('Issue B2: STARTUP after BOOT must not wipe live bindings/mutations and duplicate a redirected or in-flight pin', async () => {
  const f = fixture();
  const c = f.make();
  // BOOT finishes observation and creates the pin, which immediately redirects to an SSO sign-in host.
  await c.dispatch('BOOT');
  f.setTime(2000);
  await c.dispatch('TIMER');
  assert.equal(f.liveTabs.length, 1);
  f.liveTabs[0].url = 'https://accounts.example.test/signin';

  // Late or racing chrome.runtime.onStartup dispatches STARTUP.
  await c.dispatch('STARTUP');
  f.setTime(5000);
  await c.dispatch('TIMER');

  assert.equal(f.calls.filter(call => call[0] === 'create').length, 1, 'STARTUP must not forget the live bound pin and create a duplicate');
  assert.equal(f.liveTabs.filter(t => t.pinned).length, 1);
});

test('Issue B3: reconcile must re-read tabs before creating each missing app to avoid duplicating late-restored pins', async () => {
  const f = fixture({
    children: [
      { id: 'a', title: 'App A', url: 'https://app.test/a' },
      { id: 'b', title: 'App B', url: 'https://app.test/b' },
    ],
  });
  const baseCreate = f.chrome.tabs.create;
  f.chrome.tabs.create = async options => {
    const created = await baseCreate(options);
    // Simulate Chrome finishing session restore of App B's pinned tab while App A's create awaited.
    if (options.url === 'https://app.test/a') {
      f.liveTabs.push({ id: 88, windowId: 1, index: 1, pinned: true, url: 'https://app.test/b' });
    }
    return created;
  };
  const c = f.make();
  await c.dispatch('BOOT');
  f.setTime(2000);
  await c.dispatch('TIMER');

  const appBTabs = f.liveTabs.filter(t => t.pinned && t.url === 'https://app.test/b');
  assert.equal(appBTabs.length, 1, 'Reconcile must re-query tabs before creating App B and adopt the newly appeared pin');
});

test('L1: SET_PRIMARY_WINDOW targeting a closed or closing window rejects without invalidating the live primary window', async () => {
  const f = fixture({
    windows: [
      { id: 1, type: 'normal', incognito: false, focused: true },
      { id: 2, type: 'normal', incognito: false, focused: false },
    ],
    tabs: [
      { id: 20, windowId: 2, index: 0, pinned: false, url: 'https://other.test/' },
    ],
  });
  const c = f.make();
  await c.dispatch('BOOT');
  f.setTime(2000);
  const initial = await c.dispatch('TIMER');
  const primaryTabId = initial.windows[0].apps[0].tabId;
  assert.equal(initial.primaryWindowId, 1);

  const sender = { id: 'extension', tab: { id: primaryTabId }, frameId: 0, documentId: 'document' };
  const baseExecute = f.chrome.scripting.executeScript;

  async function attemptInvalidSwitch(targetWindowId) {
    f.messages.length = 0;
    f.executions.length = 0;
    let entered, release;
    const probeEntered = new Promise(resolve => { entered = resolve; });
    const probeRelease = new Promise(resolve => { release = resolve; });
    f.chrome.scripting.executeScript = async details => {
      if (details.func) {
        entered();
        await probeRelease;
      }
      return baseExecute(details);
    };
    try {
      const authPromise = c.content({ type: 'AUTHORIZE' }, sender);
      await probeEntered;
      const switchPromise = c.dispatch('SET_PRIMARY_WINDOW', { windowId: targetWindowId });
      release();
      const auth = await authPromise;
      await assert.rejects(switchPromise, /no longer open/);
      assert.equal(auth.state, 'authorized', 'Failed SET_PRIMARY_WINDOW must not invalidate in-flight link authorization');
      assert.deepEqual(f.messages, [], 'Failed SET_PRIMARY_WINDOW must not send PINSTER_INVALIDATE to live primary tabs');
      await c.status();
      assert.deepEqual(
        f.executions.filter(details => details.files),
        [],
        'Failed SET_PRIMARY_WINDOW must not invalidate content-script injection cache',
      );
    } finally {
      f.chrome.scripting.executeScript = baseExecute;
    }
  }

  // Case 1: closed / nonexistent window ID.
  await attemptInvalidSwitch(999);

  // Case 2: secondary window already marked as closing.
  f.liveTabs.splice(f.liveTabs.findIndex(t => t.id === 20), 1);
  await c.dispatch('TAB_REMOVED', { tabId: 20, windowId: 2, isWindowClosing: true });
  await attemptInvalidSwitch(2);

  // Case 3: switching to a live normal window DOES invalidate the old primary window's tab.
  f.liveWindows.push({ id: 3, type: 'normal', incognito: false, focused: false });
  f.messages.length = 0;
  const switched = await c.dispatch('SET_PRIMARY_WINDOW', { windowId: 3 });
  assert.equal(switched.primaryWindowId, 3);
  assert.ok(
    f.messages.some(([tabId, message]) => tabId === primaryTabId && message.type === 'PINSTER_INVALIDATE'),
    'Valid SET_PRIMARY_WINDOW must invalidate the previously bound primary tab',
  );
});

test('L2: same-pass B3 adoption of an earlier unknown-create app updates returned view, targets, and scripts.sync immediately', async () => {
  const f = fixture({
    children: [
      { id: 'a', title: 'App A', url: 'https://app.test/a' },
      { id: 'b', title: 'App B', url: 'https://app.test/b' },
    ],
  });
  const seededTabs = [];
  f.chrome.webNavigation = {
    getFrame: async ({ tabId }) => {
      seededTabs.push(tabId);
      const tab = f.liveTabs.find(t => t.id === tabId);
      return tab ? { frameId: 0, documentId: `doc-${tab.id}`, url: tab.url } : null;
    },
  };
  const baseCreate = f.chrome.tabs.create;
  f.chrome.tabs.create = async options => {
    if (options.url === 'https://app.test/a') {
      // Tab is actually created in Chrome, but the reply is lost so App A enters `unknown`.
      f.liveTabs.push({ id: 101, windowId: options.windowId, index: 0, pinned: true, url: 'https://app.test/a' });
      throw new Error('Lost create reply');
    }
    return baseCreate(options);
  };
  const c = f.make();
  await c.dispatch('BOOT');
  f.setTime(2000);
  f.executions.length = 0;
  seededTabs.length = 0;

  const view = await c.dispatch('TIMER');
  const [appA, appB] = view.windows[0].apps;
  assert.equal(appA.state, 'available', 'App A adopted during App B B3 re-query must appear available in the same reconcile view');
  assert.equal(appA.tabId, 101);
  assert.equal(appA.reused, true);
  assert.equal(appA.offHost, false);
  assert.equal(appB.state, 'available');
  assert.ok(Number.isInteger(appB.tabId));

  const injectedTabs = f.executions.filter(details => details.files?.includes('content/links.js')).map(details => details.target.tabId);
  assert.ok(injectedTabs.includes(101), 'scripts.sync must receive the adopted App A tab in the same reconcile pass');
  assert.ok(injectedTabs.includes(appB.tabId), 'scripts.sync must receive App B tab in the same reconcile pass');
  assert.ok(seededTabs.includes(101), 'recovery.seed must receive the adopted App A tab in the same reconcile pass');
});

