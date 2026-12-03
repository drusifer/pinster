import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookmarkRecovery } from '../../extension/background/bookmarks.js';

function fixture(saved) {
  const state = saved || { navigation: {}, bookmarkRecoveries: {} }, calls = [], snapshots = [];
  let binding = { tabId: 7, windowId: 1, definitionKey: 'app', epoch: 3, host: 'app.test' };
  let frame = { documentId: 'app-doc', url: 'https://app.test/work', documentLifecycle: 'active' };
  let tab = { id: 7, windowId: 1, pinned: true, incognito: false }, granted = true, time = 0;
  const chrome = {
    tabs: { get: async () => structuredClone(tab), create: async options => { calls.push(['create', options]); return { id: 99 }; }, goBack: async id => { calls.push(['back', id]); }, update: async (id, options) => { calls.push(['update', id, options]); } },
    windows: { getAll: async () => [{ id: 1, type: 'normal', incognito: false }] },
    permissions: { contains: async () => granted }, webNavigation: { getFrame: async () => structuredClone(frame) },
  };
  const env = { state: () => state, binding: id => binding?.tabId === id ? binding : null, save: async () => { snapshots.push(structuredClone(state)); }, now: () => time };
  const make = () => createBookmarkRecovery(chrome, env);
  const recovery = make();
  const commit = (overrides = {}) => ({ tabId: 7, frameId: 0, documentId: 'destination-doc', documentLifecycle: 'active', url: 'https://external.test/bookmark', transitionType: 'auto_bookmark', transitionQualifiers: [], ...overrides });
  const navigate = async (detail = commit()) => {
    frame = { documentId: detail.documentId, url: detail.url, documentLifecycle: 'active' };
    recovery.invalidate('NAV_COMMITTED', detail); await recovery.observe('NAV_COMMITTED', detail);
  };
  return { state, chrome, calls, snapshots, recovery, make, commit, navigate, seed: () => recovery.seed([binding]), tick: value => { time = value; }, frame: value => { frame = value; }, tab: value => { tab = { ...tab, ...value }; }, revoke: () => { granted = false; }, release: () => { binding = null; }, epoch: () => { binding = { ...binding, epoch: 4 }; } };
}

test('direct external bookmark persists each issuance, opens once in source window and backs original pin', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  assert.deepEqual(f.calls, [['create', { windowId: 1, url: 'https://external.test/bookmark', pinned: false, active: true }], ['back', 7]]);
  assert(f.snapshots.some(s => Object.values(s.bookmarkRecoveries)[0]?.phase === 'create-issued'));
  assert(f.snapshots.some(s => Object.values(s.bookmarkRecoveries)[0]?.phase === 'back-issued'));
  await f.navigate(); assert.equal(f.calls.length, 2);
});

test('same-host, redirects, history, nonbookmark, subframe, inactive and nonweb commits stay native', async () => {
  for (const override of [{ url: 'https://app.test/other' }, { transitionQualifiers: ['server_redirect'] }, { transitionQualifiers: ['client_redirect'] }, { transitionQualifiers: ['forward_back'] }, { transitionType: 'link' }, { transitionType: 'typed' }, { frameId: 2 }, { documentLifecycle: 'prerender' }, { url: 'chrome://settings/' }]) {
    const f = fixture(); await f.seed(); await f.navigate(f.commit(override)); assert.equal(f.calls.length, 0, JSON.stringify(override));
  }
});

test('offhost authentication source cannot recover using a historical app URL', async () => {
  const f = fixture(); await f.seed(); await f.navigate(f.commit({ url: 'https://signin.test/', transitionType: 'link' }));
  await f.navigate(f.commit({ documentId: 'second', url: 'https://external.test/other' })); assert.deepEqual(f.calls, []);
});

test('unpin, move, incognito, revoke, release and epoch change cancel recovery', async () => {
  for (const change of [f => f.tab({ pinned: false }), f => f.tab({ windowId: 2 }), f => f.tab({ incognito: true }), f => f.revoke(), f => f.release(), f => f.epoch()]) {
    const f = fixture(); await f.seed(); change(f); await f.navigate(); assert.deepEqual(f.calls, []);
  }
});

test('newer navigation or control event during permission/frame/storage await forbids the next mutation', async () => {
  for (const stage of ['permission', 'frame', 'save']) {
    const f = fixture(); await f.seed();
    const invalidate = () => f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 });
    if (stage === 'permission') f.chrome.permissions.contains = async () => { invalidate(); return true; };
    if (stage === 'frame') f.chrome.webNavigation.getFrame = async () => { invalidate(); return { documentId: 'destination-doc', url: 'https://external.test/bookmark' }; };
    if (stage === 'save') {
      // Save is outside Chrome; make a newer navigation happen during the queued create's live-tab check.
      let count = 0; const get = f.chrome.tabs.get; f.chrome.tabs.get = async () => { if (++count === 2) invalidate(); return get(); };
    }
    await f.navigate(); assert.deepEqual(f.calls, [], stage);
  }
});

test('lost create reply is never retried after duplicate event or worker restart', async () => {
  const f = fixture(); await f.seed(); f.chrome.tabs.create = async options => { f.calls.push(['create', options]); throw new Error('lost reply'); };
  await f.navigate(); await f.navigate(); await f.make().check(); assert.equal(f.calls.length, 1);
});

test('worker restart resumes known opened work but never repeats issued Back or reload', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  const record = Object.values(f.state.bookmarkRecoveries)[0];
  record.phase = 'opened'; await f.make().check(); assert.equal(f.calls.filter(c => c[0] === 'back').length, 2);
  f.tick(1500); await f.make().check(); assert.equal(f.calls.filter(c => c[0] === 'update').length, 1);
  await f.make().check(); assert.equal(f.calls.filter(c => c[0] === 'update').length, 1);
});

test('Back return completes recovery without reload; Back failure falls back once to last app route', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  f.frame({ documentId: 'app-doc', url: 'https://app.test/work', documentLifecycle: 'active' });
  await f.recovery.check(); assert.equal(Object.values(f.state.bookmarkRecoveries)[0].phase, 'done'); assert.equal(f.calls.length, 2);
  const g = fixture(); await g.seed(); g.chrome.tabs.goBack = async () => { throw new Error('no history'); }; await g.navigate();
  assert.deepEqual(g.calls.at(-1), ['update', 7, { url: 'https://app.test/work' }]);
});

test('new destination document cancels pending reload instead of overwriting later user navigation', async () => {
  const f = fixture(); await f.seed(); await f.navigate(); f.tick(1500);
  f.frame({ documentId: 'newer', url: 'https://external.test/newer' }); await f.recovery.check(); assert.equal(f.calls.length, 2);
});

test('queued intermediate offhost commit cannot leave stale onhost recovery authority', async () => {
  const f = fixture(); await f.seed();
  f.frame({ documentId: 'latest', url: 'https://external.test/latest' });
  await f.recovery.observe('NAV_COMMITTED', f.commit({ documentId: 'auth', url: 'https://signin.test/', transitionType: 'link' }));
  await f.navigate(f.commit({ documentId: 'latest', url: 'https://external.test/latest' }));
  assert.deepEqual(f.calls, []);
});

test('history route observation is the last verified app URL used for reload fallback', async () => {
  const f = fixture(); await f.seed();
  const route = f.commit({ documentId: 'app-doc', url: 'https://app.test/new-route', transitionType: 'link' });
  f.frame({ documentId: route.documentId, url: route.url });
  f.recovery.invalidate('NAV_ROUTE', route); await f.recovery.observe('NAV_ROUTE', route);
  f.chrome.tabs.goBack = async () => { throw new Error('no history'); }; await f.navigate();
  assert.deepEqual(f.calls.at(-1), ['update', 7, { url: route.url }]);
});

test('new navigation after destination create permits the confirmed tab but forbids Back', async () => {
  const f = fixture(); await f.seed();
  f.chrome.tabs.create = async options => { f.calls.push(['create', options]); f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 }); return { id: 99 }; };
  await f.navigate(); assert.equal(f.calls.length, 1);
});

test('unknown persisted issuance never repeats create, Back or reload on worker wake', async () => {
  for (const phase of ['create-issued', 'back-issued', 'reload-issued']) {
    const f = fixture(); await f.seed(); await f.navigate();
    const record = Object.values(f.state.bookmarkRecoveries)[0]; record.phase = phase; record.checkAt = 1000;
    const before = f.calls.length; await f.make().check();
    assert.equal(f.calls.length, before, phase);
  }
});

test('recovery records expire and stale binding records prune without new browser mutations', async () => {
  const f = fixture(); await f.seed(); await f.navigate(); f.tick(600001); await f.recovery.check();
  assert.equal(Object.keys(f.state.bookmarkRecoveries).length, 0); assert.equal(f.calls.length, 2);
});

test('unmanaged navigation is discarded without browser calls or retained URL state', async () => {
  const f = fixture(); await f.seed(); const before = structuredClone(f.state);
  f.chrome.webNavigation.getFrame = async () => { throw new Error('Unmanaged frames must not be inspected'); };
  for (let id = 100; id < 1100; id++) {
    const detail = f.commit({ tabId: id });
    f.recovery.invalidate('NAV_START', detail); f.recovery.invalidate('NAV_COMMITTED', detail);
    await f.recovery.observe('NAV_COMMITTED', detail);
  }
  assert.deepEqual(f.state, before); assert.deepEqual(f.calls, []);
});

test('failed provisional navigation drops source eligibility rather than trusting its old app URL', async () => {
  const f = fixture(); await f.seed();
  await f.recovery.observe('NAV_ERROR', { tabId: 7, frameId: 0 });
  await f.navigate(); assert.deepEqual(f.calls, []);
});

test('failed current-frame probe cannot leave historical app eligibility for a later offhost bookmark', async () => {
  const f = fixture(); await f.seed(); const getFrame = f.chrome.webNavigation.getFrame;
  f.chrome.webNavigation.getFrame = async () => { throw new Error('frame unavailable'); };
  await f.navigate(f.commit({ documentId: 'auth', url: 'https://signin.test/', transitionType: 'link' }));
  f.chrome.webNavigation.getFrame = getFrame;
  await f.navigate(f.commit({ documentId: 'later' })); assert.deepEqual(f.calls, []);
});
