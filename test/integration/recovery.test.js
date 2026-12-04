import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecovery } from '../../extension/background/recovery.js';

const restored = ['update', 7, { url: 'https://app.test/work' }];

function fixture(saved) {
  const state = saved || {}, calls = [], snapshots = [];
  let binding = { tabId: 7, windowId: 1, definitionKey: 'app', epoch: 3, host: 'app.test', url: 'https://app.test/start' };
  let frame = { documentId: 'app-doc', url: 'https://app.test/work', documentLifecycle: 'active' };
  let tab = { id: 7, windowId: 1, pinned: true, incognito: false, status: 'complete' }, granted = true, time = 0;
  const chrome = {
    tabs: { get: async () => structuredClone(tab), create: async options => { calls.push(['create', options]); return { id: 99 }; }, update: async (id, options) => { calls.push(['update', id, options]); tab.status = 'loading'; } },
    windows: { getAll: async () => [{ id: 1, type: 'normal', incognito: false }] },
    permissions: { contains: async () => granted }, webNavigation: { getFrame: async () => structuredClone(frame) },
  };
  const env = { state: () => state, binding: id => binding?.tabId === id ? binding : null, save: async () => { snapshots.push(structuredClone(state)); }, now: () => time };
  const make = () => createRecovery(chrome, env);
  let recovery = make();
  const commit = (overrides = {}) => ({ tabId: 7, frameId: 0, documentId: 'destination-doc', documentLifecycle: 'active', url: 'https://external.test/bookmark', transitionType: 'auto_bookmark', transitionQualifiers: [], ...overrides });
  const navigate = async (detail = commit()) => {
    frame = { documentId: detail.documentId, url: detail.url, documentLifecycle: 'active' }; tab.status = 'complete';
    recovery.invalidate('NAV_COMMITTED', detail); await recovery.observe('NAV_COMMITTED', detail);
    // The controller reconciles, and so checks, after every navigation event.
    await recovery.check();
  };
  const start = async url => {
    const detail = { tabId: 7, frameId: 0, url };
    recovery.invalidate('NAV_START', detail); await recovery.observe('NAV_START', detail);
  };
  return { state, chrome, calls, snapshots, get recovery() { return recovery; }, restart: () => { recovery = make(); }, start, make, commit, navigate, seed: () => recovery.seed([binding]), tick: value => { time = value; }, frame: value => { frame = value; }, tab: value => { tab = { ...tab, ...value }; }, revoke: () => { granted = false; }, release: () => { binding = null; }, epoch: () => { binding = { ...binding, epoch: 4 }; } };
}

test('direct external bookmark persists each issuance, opens once in source window and reloads the app in the pin', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  assert.deepEqual(f.calls, [['create', { windowId: 1, url: 'https://external.test/bookmark', pinned: false, active: true }], restored]);
  assert(f.snapshots.some(s => Object.values(s.recoveries)[0]?.phase === 'create-issued'));
  assert(f.snapshots.some(s => Object.values(s.recoveries)[0]?.phase === 'reload-issued'));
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

test('worker restart restores known opened work once and never repeats an issued reload', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  const record = Object.values(f.state.recoveries)[0];
  record.phase = 'opened'; await f.make().check(); await f.make().check();
  assert.equal(f.calls.filter(c => c[0] === 'update').length, 2);
});

test('an issued reload is undecided while loading, then done on the app or unknown, never repeated', async () => {
  const phase = f => Object.values(f.state.recoveries)[0].phase;
  const f = fixture(); await f.seed(); await f.navigate();
  await f.recovery.check(); assert.equal(phase(f), 'reload-issued');
  f.tab({ status: 'complete' }); f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 });
  await f.recovery.check(); assert.equal(phase(f), 'reload-issued');
  f.frame({ documentId: 'restored-doc', url: 'https://app.test/work', documentLifecycle: 'active' });
  await f.recovery.check(); assert.equal(phase(f), 'done');
  const g = fixture(); await g.seed(); await g.navigate(); g.tab({ status: 'complete' });
  await g.recovery.check(); await g.recovery.check(); assert.equal(phase(g), 'unknown');
  assert.equal(f.calls.length, 2); assert.equal(g.calls.length, 2);
});

// The tab exists; the pin moves again before it can be restored.
async function interrupted(first = f => f.commit(), during = () => {}) {
  const f = fixture(); await f.seed(); const create = f.chrome.tabs.create;
  f.chrome.tabs.create = async options => {
    f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 }); during(f);
    return create(options);
  };
  await f.navigate(first(f));
  assert.deepEqual(f.calls.map(c => c[0]), ['create']);
  return f;
}

test('a page that moves itself again is restored once its next document is observed, without a second tab', async () => {
  for (const step of [{ transitionType: 'link' }, { transitionQualifiers: ['forward_back'] }]) {
    const f = await interrupted();
    await f.recovery.check(); assert.equal(f.calls.length, 1, 'Not while a navigation is pending');
    await f.navigate(f.commit({ documentId: 'next-doc', url: 'https://external.test/next', ...step }));
    assert.deepEqual(f.calls.slice(1), [restored], JSON.stringify(step));
  }
  const g = await interrupted();
  g.frame({ documentId: 'unobserved', url: 'https://external.test/next', documentLifecycle: 'active' });
  g.recovery.invalidate('NAV_COMMITTED', { tabId: 7, frameId: 0 });
  await g.recovery.check(); assert.equal(g.calls.length, 1, 'Not before its commit is classified');
});

test('restore never overwrites a newer user entry or a sign-in step', async () => {
  for (const step of [{ transitionType: 'typed', transitionQualifiers: ['from_address_bar'] }, { transitionType: 'auto_bookmark' },
    { transitionType: 'typed', transitionQualifiers: ['from_address_bar'], url: 'https://app.test/chosen' },
    { transitionType: 'form_submit' }, { transitionType: 'link', transitionQualifiers: ['server_redirect'] }]) {
    const f = await interrupted(g => typed(g));
    await f.navigate(f.commit({ documentId: 'next-doc', url: 'https://signin.test/', transitionType: 'link', ...step }));
    await wait(f, 600000);
    assert.deepEqual(f.calls.filter(c => c[0] === 'update'), [], JSON.stringify(step));
  }
});

test('restore is withdrawn by a tab or configuration change while the tab was being created', async () => {
  for (const change of [f => f.recovery.invalidate('PERMISSIONS'), f => f.recovery.invalidate('BOOKMARKS'),
    f => f.recovery.invalidate('TABS', { tabId: 7 }), f => f.tab({ pinned: false }), f => f.revoke(), f => f.epoch()]) {
    const f = await interrupted(undefined, change);
    await f.navigate(f.commit({ documentId: 'next-doc', url: 'https://external.test/next', transitionType: 'link' }));
    assert.equal(f.calls.length, 1);
  }
});

test('a navigation starting while the restore is persisted defers it instead of racing it', async () => {
  const f = fixture(); await f.seed(); let once = true;
  const create = f.chrome.tabs.create;
  f.chrome.tabs.create = async options => {
    const tab = await create(options);
    let reads = 0;
    const tabGet = f.chrome.tabs.get;
    // The read inside the restore guard happens, then a navigation starts.
    f.chrome.tabs.get = async id => { const result = await tabGet(id); if (++reads === 1 && once) { once = false; queueMicrotask(() => f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 })); } return result; };
    return tab;
  };
  await f.navigate(); assert.equal(f.calls.length, 1);
  await f.navigate(f.commit({ documentId: 'next-doc', url: 'https://external.test/next', transitionType: 'link' }));
  assert.deepEqual(f.calls.slice(1), [restored]);
});

test('queued intermediate offhost commit cannot leave stale onhost recovery authority', async () => {
  const f = fixture(); await f.seed();
  f.frame({ documentId: 'latest', url: 'https://external.test/latest' });
  await f.recovery.observe('NAV_COMMITTED', f.commit({ documentId: 'auth', url: 'https://signin.test/', transitionType: 'link' }));
  await f.navigate(f.commit({ documentId: 'latest', url: 'https://external.test/latest' }));
  assert.deepEqual(f.calls, []);
});

test('history route observation is the app URL the restore loads', async () => {
  const f = fixture(); await f.seed();
  const route = f.commit({ documentId: 'app-doc', url: 'https://app.test/new-route', transitionType: 'link' });
  f.frame({ documentId: route.documentId, url: route.url });
  f.recovery.invalidate('NAV_ROUTE', route); await f.recovery.observe('NAV_ROUTE', route);
  await f.navigate();
  assert.deepEqual(f.calls.at(-1), ['update', 7, { url: route.url }]);
});

test('unknown persisted issuance never repeats create or reload on worker wake', async () => {
  for (const phase of ['create-issued', 'reload-issued']) {
    const f = fixture(); await f.seed(); await f.navigate();
    const record = Object.values(f.state.recoveries)[0]; record.phase = phase;
    const before = f.calls.length; await f.make().check();
    assert.equal(f.calls.length, before, phase);
  }
});

test('recovery records expire and stale binding records prune without new browser mutations', async () => {
  const f = fixture(); await f.seed(); await f.navigate(); f.tick(600001); await f.recovery.check();
  assert.equal(Object.keys(f.state.recoveries).length, 0); assert.equal(f.calls.length, 2);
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

// The restore was issued while the destination was starting its own next navigation.
async function overtaken({ landed = false, step = {}, before = () => {} } = {}) {
  const f = fixture(); await f.seed(); await f.navigate();
  const url = 'https://external.test/next';
  const begin = async target => { const d = { tabId: 7, frameId: 0, url: target }; f.recovery.invalidate('NAV_START', d); await f.recovery.observe('NAV_START', d); };
  await begin('https://app.test/work');
  if (!landed) {
    const abort = { tabId: 7, frameId: 0, url: 'https://app.test/work', error: 'net::ERR_ABORTED' };
    await begin(url); before(f);
    f.frame({ documentId: 'next-doc', url, documentLifecycle: 'active' });
    f.recovery.invalidate('NAV_ERROR', abort); await f.recovery.observe('NAV_ERROR', abort); await f.recovery.check();
  } else {
    await begin(url); before(f);
    await f.navigate(f.commit({ documentId: 'app-again', url: 'https://app.test/work', transitionType: 'link' }));
  }
  await f.navigate(f.commit({ documentId: 'next-doc', url, transitionType: 'link', ...step }));
  return { f, begin, url };
}

test('a restore overtaken by a navigation already under way is issued once more, and only once', async () => {
  for (const landed of [false, true]) {
    const { f, begin, url } = await overtaken({ landed });
    assert.deepEqual(f.calls.slice(1), [restored, restored], `landed=${landed}`);
    await begin('https://app.test/work'); await begin(url);
    await f.navigate(f.commit({ documentId: 'third', url, transitionType: 'link' })); await wait(f, 600000);
    assert.equal(f.calls.length, 3, `landed=${landed}`);
  }
});

test('an overtaking user entry or sign-in step, an unacknowledged restore and a later departure are never reissued', async () => {
  for (const step of [{ transitionType: 'typed', transitionQualifiers: ['from_address_bar'] }, { transitionType: 'form_submit' }, { transitionQualifiers: ['server_redirect'] }]) {
    for (const landed of [false, true]) {
      const { f } = await overtaken({ landed, step });
      // Typed from the landed app is a new recovery: one restore for each opened tab.
      const expected = landed && step.transitionType === 'typed' ? 2 : 1;
      assert.equal(creates(f).length, expected, JSON.stringify([step, landed]));
      assert.equal(f.calls.filter(c => c[0] === 'update').length, expected, JSON.stringify([step, landed]));
    }
  }
  const g = fixture(); await g.seed(); g.chrome.tabs.update = async (id, options) => { g.calls.push(['update', id, options]); throw new Error('lost reply'); };
  await g.navigate();
  const d = { tabId: 7, frameId: 0, url: 'https://external.test/next' };
  g.recovery.invalidate('NAV_START', d); await g.recovery.observe('NAV_START', d);
  await g.navigate(g.commit({ documentId: 'next-doc', url: d.url, transitionType: 'link' }));
  assert.equal(g.calls.filter(c => c[0] === 'update').length, 1);
  // The restore landed first, then the app left again by itself: a new departure, not a retry.
  const h = fixture(); await h.seed(); await h.navigate();
  await h.navigate(h.commit({ documentId: 'app-again', url: 'https://app.test/work', transitionType: 'link' }));
  await h.start('https://external.test/later');
  await h.navigate(h.commit({ documentId: 'later', url: 'https://external.test/later', transitionType: 'link' }));
  assert.equal(h.calls.filter(c => c[0] === 'update').length, 1);
});

test('an issued reload stays undecided during check() while an overtaking commit is still queued', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  const url = 'https://external.test/raced';
  const startDetail = { tabId: 7, frameId: 0, url };
  const commitDetail = f.commit({ documentId: 'raced-doc', url, transitionType: 'link' });
  // Chrome fires NAV_START and NAV_COMMITTED and finishes loading before the queued handlers run.
  f.recovery.invalidate('NAV_START', startDetail);
  f.recovery.invalidate('NAV_COMMITTED', commitDetail);
  f.frame({ documentId: 'raced-doc', url, documentLifecycle: 'active' });
  f.tab({ status: 'complete' });
  await f.recovery.check();
  assert.equal(Object.values(f.state.recoveries)[0].phase, 'reload-issued');
  // Now the queued handlers drain in order.
  await f.recovery.observe('NAV_START', startDetail);
  await f.recovery.check();
  assert.equal(Object.values(f.state.recoveries)[0].phase, 'reload-issued');
  await f.recovery.observe('NAV_COMMITTED', commitDetail);
  await f.recovery.check();
  assert.deepEqual(f.calls.slice(1), [restored, restored]);
});

test('an unknown restore never revives or repeats on a later off-host navigation', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  f.tab({ status: 'complete' }); await f.recovery.check();
  assert.equal(Object.values(f.state.recoveries)[0].phase, 'unknown');
  f.tick(120000);
  await f.start('https://external.test/next');
  await f.navigate(away(f, { documentId: 'next-doc', url: 'https://external.test/next' }));
  assert.equal(Object.values(f.state.recoveries)[0].phase, 'unknown');
  assert.equal(f.calls.filter(c => c[0] === 'update').length, 1);
});

test('stale overtakenBy on a done record is cleared on abort, later on-host commit, or other off-host commit', async () => {
  const racing = 'https://external.test/other';
  const cases = [
    { name: 'abort-and-on-host', abort: true, onHost: true, otherOffHost: false },
    { name: 'abort-only', abort: true, onHost: false, otherOffHost: false },
    { name: 'second-on-host-only', abort: false, onHost: true, otherOffHost: false },
    { name: 'different-off-host', abort: false, onHost: false, otherOffHost: true },
  ];
  for (const c of cases) {
    const f = fixture(); await f.seed(); await f.navigate();
    await f.start(racing);
    await f.navigate(home(f, 'app-again'));
    assert.equal(Object.values(f.state.recoveries)[0].phase, 'done', c.name);
    if (c.abort) {
      const err = { tabId: 7, frameId: 0, url: racing, error: 'net::ERR_ABORTED' };
      f.recovery.invalidate('NAV_ERROR', err); await f.recovery.observe('NAV_ERROR', err); await f.recovery.check();
    }
    f.tick(120000);
    if (c.onHost) await f.navigate(f.commit({ documentId: 'compose', url: 'https://app.test/compose', transitionType: 'link' }));
    if (c.otherOffHost) await f.navigate(away(f, { documentId: 'other-site', url: 'https://different.test/page' }));
    await f.navigate(away(f, { documentId: 'later-other', url: racing }));
    assert.equal(Object.values(f.state.recoveries)[0].phase, 'done', c.name);
    assert.equal(f.calls.filter(c => c[0] === 'update').length, 1, c.name);
  }
});

test('a user entry retires prior reload-issued records so they cannot re-arm after worker restart', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  const [firstKey] = Object.keys(f.state.recoveries);
  // User entry commits while the tab is still loading (as in Chrome onCommitted) and its create fails.
  f.chrome.tabs.create = async options => { f.calls.push(['create', options]); throw new Error('lost reply'); };
  const chosen = typed(f, { documentId: 'chosen-doc', url: 'https://external.test/chosen' });
  f.frame({ documentId: chosen.documentId, url: chosen.url, documentLifecycle: 'active' });
  f.tab({ status: 'loading' });
  f.recovery.invalidate('NAV_COMMITTED', chosen); await f.recovery.observe('NAV_COMMITTED', chosen);
  await f.recovery.check();
  assert.equal(f.state.recoveries[firstKey].phase, 'cancelled');
  f.restart();
  await f.start('https://external.test/later');
  await f.navigate(away(f, { documentId: 'later-doc', url: 'https://external.test/later' }));
  assert.equal(f.calls.filter(c => c[0] === 'update').length, 1);
});

// --- Address bar, sign-in rule and catch-all sweep (0.1.2) ---

const typed = (f, overrides = {}) => f.commit({ transitionType: 'typed', transitionQualifiers: ['from_address_bar'], ...overrides });
const away = (f, overrides = {}) => f.commit({ transitionType: 'link', ...overrides });
const home = (f, documentId = 'home-doc') => f.commit({ documentId, url: 'https://app.test/work', transitionType: 'link' });
const wait = async (f, time) => { f.tick(time); await f.recovery.sweep(); };

test('user-entered off-host address recovers from an on-host pin, whatever the omnibox transition type', async () => {
  for (const transitionType of ['typed', 'generated', 'keyword', 'keyword_generated', 'link']) {
    const f = fixture(); await f.seed(); await f.navigate(typed(f, { transitionType }));
    assert.deepEqual(f.calls, [['create', { windowId: 1, url: 'https://external.test/bookmark', pinned: false, active: true }], restored], transitionType);
  }
});

test('entered external address that server-redirects still recovers; entered app host or unknown entry stays', async () => {
  const redirected = f => typed(f, { transitionQualifiers: ['from_address_bar', 'server_redirect'], url: 'https://www.external.test/' });
  const f = fixture(); await f.seed(); await f.start('http://external.test/'); await f.navigate(redirected(f));
  assert.equal(f.calls[0][1].url, 'https://www.external.test/');
  for (const entered of ['https://app.test/signin', null]) {
    const g = fixture(); await g.seed(); if (entered) await g.start(entered); await g.navigate(redirected(g)); await wait(g, 90000);
    assert.deepEqual(g.calls, [], String(entered));
  }
  const h = fixture(); await h.seed(); await h.start('https://external.test/');
  await h.navigate(typed(h, { transitionQualifiers: ['from_address_bar', 'client_redirect'] })); await wait(h, 90000);
  assert.deepEqual(h.calls, []);
});

test('entered URL survives a worker restart between start and commit', async () => {
  const f = fixture(); await f.seed(); await f.start('http://external.test/');
  f.restart(); await f.navigate(typed(f, { transitionQualifiers: ['from_address_bar', 'server_redirect'] }));
  assert.equal(f.calls[0][0], 'create');
});

test('Back or Forward to a once-typed address is not a new entry', async () => {
  const f = fixture(); await f.seed(); await f.navigate(typed(f, { transitionQualifiers: ['forward_back', 'from_address_bar'] }));
  assert.deepEqual(f.calls, []);
});

test('same-host and non-web entries stay native, immediately and on later sweeps', async () => {
  for (const url of ['https://app.test/other', 'chrome://settings/', 'file:///tmp/a']) {
    const f = fixture(); await f.seed(); await f.navigate(typed(f, { url })); await wait(f, 90000);
    assert.deepEqual(f.calls, [], url);
  }
});

test('leaving by redirect or form submission is a sign-in: held for the whole off-host trip, across worker restart', async () => {
  for (const leave of [{ transitionQualifiers: ['server_redirect'] }, { transitionQualifiers: ['client_redirect'] }, { transitionType: 'form_submit' }, { transitionType: 'auto_bookmark', transitionQualifiers: ['server_redirect'] }]) {
    const f = fixture(); await f.seed(); await f.navigate(away(f, { url: 'https://signin.test/', ...leave }));
    await wait(f, 60000);
    await f.navigate(away(f, { documentId: 'step-2', url: 'https://signin.test/2fa' }));
    await f.navigate(typed(f, { documentId: 'step-3', url: 'https://help.test/' }));
    f.restart(); await wait(f, 600000);
    assert.deepEqual(f.calls, [], JSON.stringify(leave));
    // Back on its host, the pin is eligible again.
    await f.navigate(home(f)); await f.navigate(typed(f, { documentId: 'later' }));
    assert.equal(f.calls[0][0], 'create');
  }
});

test('pin first seen off-host, or whose opening redirects to sign-in, is left alone', async () => {
  const f = fixture(); f.frame({ documentId: 'seen', url: 'https://signin.test/', documentLifecycle: 'active' });
  await f.seed(); await wait(f, 90000);
  await f.navigate(away(f, { documentId: 'next', url: 'https://signin.test/next' })); await wait(f, 200000);
  assert.deepEqual(f.calls, []);
  const g = fixture(); g.frame({ documentId: 'blank', url: 'about:blank', documentLifecycle: 'active' });
  await g.seed(); await g.start('https://app.test/work');
  await g.navigate(away(g, { url: 'https://signin.test/', transitionQualifiers: ['server_redirect'] })); await wait(g, 90000);
  assert.deepEqual(g.calls, []);
});

test('sweep recovers a settled non-sign-in departure once, restoring by reload', async () => {
  const f = fixture(); await f.seed(); await f.navigate(away(f)); assert.deepEqual(f.calls, []);
  await wait(f, 29999); assert.deepEqual(f.calls, []);
  f.tab({ status: 'loading' }); await wait(f, 30000); assert.deepEqual(f.calls, []);
  f.tab({ status: 'complete' }); await wait(f, 60000);
  assert.deepEqual(f.calls, [['create', { windowId: 1, url: 'https://external.test/bookmark', pinned: false, active: false }], restored]);
  await f.navigate(home(f, 'app-doc'));
  await wait(f, 90000); await wait(f, 900000); assert.equal(f.calls.length, 2);
});

test('restore loads the last good URL, else the bookmark URL', async () => {
  const route = { documentId: 'app-doc', url: 'https://app.test/route', transitionType: 'link' };
  for (const departure of ['two-steps', 'history']) {
    const f = fixture(); await f.seed(); f.frame({ documentId: 'app-doc', url: route.url });
    await f.recovery.observe('NAV_ROUTE', f.commit(route));
    if (departure === 'history') await f.navigate(away(f, { transitionQualifiers: ['forward_back'] }));
    else { await f.navigate(away(f, { documentId: 'first' })); await f.navigate(away(f)); }
    await wait(f, 60000);
    assert.deepEqual(f.calls.map(c => c[0]), ['create', 'update'], departure);
    assert.deepEqual(f.calls[1], ['update', 7, { url: route.url }]);
  }
  const g = fixture(); await g.seed(); await g.navigate(away(g, { transitionQualifiers: ['forward_back'] }));
  g.state.navigation[7].lastGoodURL = null; await wait(g, 60000);
  assert.deepEqual(g.calls.at(-1), ['update', 7, { url: 'https://app.test/start' }]);
});

test('no tab spam: after a sweep recovery the pin must be stably on-host before another', async () => {
  const f = fixture(); await f.seed(); await f.navigate(away(f)); await wait(f, 30000);
  assert.equal(f.calls.filter(c => c[0] === 'create').length, 1);
  // Bounces: back on-host only briefly, then leaves again.
  await f.navigate(home(f)); await wait(f, 40000);
  await f.navigate(away(f, { documentId: 'again' })); await wait(f, 200000);
  assert.equal(f.calls.filter(c => c[0] === 'create').length, 1);
  await f.navigate(home(f, 'stable')); await wait(f, 230000);
  await f.navigate(away(f, { documentId: 'third', url: 'https://another.test/' })); await wait(f, 260000);
  assert.equal(f.calls.filter(c => c[0] === 'create').length, 2);
});

test('sweep never replays an unconfirmed destination, even after its record expires', async () => {
  const f = fixture(); await f.seed();
  f.chrome.tabs.create = async options => { f.calls.push(['create', options]); throw new Error('lost reply'); };
  await f.navigate(typed(f)); await wait(f, 60000); f.tick(700000); await f.recovery.check(); await wait(f, 800000);
  assert.equal(f.calls.length, 1);
});

test('sweep keeps ownership guards and ignores a document it did not observe', async () => {
  for (const change of [f => f.tab({ pinned: false }), f => f.tab({ windowId: 2 }), f => f.tab({ incognito: true }), f => f.revoke(), f => f.release(), f => f.epoch(),
    f => f.frame({ documentId: 'unseen', url: 'https://external.test/unseen' }), f => f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 })]) {
    const f = fixture(); await f.seed(); await f.navigate(away(f)); change(f); await wait(f, 60000);
    assert.deepEqual(f.calls, []);
  }
});

test('navigation starts of unmanaged tabs persist no URL', async () => {
  const f = fixture(); await f.seed(); const before = structuredClone(f.state);
  await f.recovery.observe('NAV_START', { tabId: 100, frameId: 0, url: 'https://private.test/secret' });
  assert.deepEqual(f.state, before);
});

// --- Real-Chrome findings against the first 0.1.2 build ---

const route = async (f, detail) => { f.recovery.invalidate('NAV_ROUTE', detail); await f.recovery.observe('NAV_ROUTE', detail); };
const creates = f => f.calls.filter(c => c[0] === 'create').map(c => c[1].url);
const doc = (documentId, url) => ({ documentId, url, documentLifecycle: 'active' });
// The commit is processed only after the page already rewrote its own URL.
async function rewritten(f, detail, url) {
  f.frame(doc(detail.documentId, url));
  const later = { ...detail, url, transitionType: 'link', transitionQualifiers: ['client_redirect'] };
  f.recovery.invalidate('NAV_COMMITTED', detail); f.recovery.invalidate('NAV_ROUTE', later);
  await f.recovery.observe('NAV_COMMITTED', detail); await f.recovery.observe('NAV_ROUTE', later);
}

test('a destination rewriting its URL before the commit is processed keeps its classification and current URL', async () => {
  for (const url of ['https://external.test/bookmark?r=1', 'https://external.test/bookmark#top']) {
    for (const entry of [typed, (f) => f.commit()]) {
      const f = fixture(); await f.seed(); await rewritten(f, entry(f), url);
      assert.deepEqual(f.calls, [['create', { windowId: 1, url, pinned: false, active: true }], restored], url);
    }
    const g = fixture(); await g.seed(); await rewritten(g, away(g), url); await wait(g, 30000);
    assert.deepEqual(g.calls, [['create', { windowId: 1, url, pinned: false, active: false }], restored], url);
  }
});

test('a route change during a recovery does not cancel it', async () => {
  const f = fixture(); await f.seed(); const create = f.chrome.tabs.create;
  f.chrome.tabs.create = async options => {
    f.frame(doc('destination-doc', 'https://external.test/rewritten'));
    f.recovery.invalidate('NAV_ROUTE', f.commit({ url: 'https://external.test/rewritten' }));
    return create(options);
  };
  await f.navigate(typed(f));
  assert.deepEqual(f.calls.map(c => c[0]), ['create', 'update']);
});

test('off-host route change keeps the trip classification and restarts the settling period', async () => {
  const f = fixture(); await f.seed(); await f.navigate(away(f));
  const url = 'https://external.test/spa'; f.tick(20000); f.frame(doc('destination-doc', url));
  await route(f, away(f, { url }));
  assert.equal(f.state.navigation[7].away, 'open');
  await wait(f, 40000); assert.deepEqual(f.calls, []);
  await wait(f, 50000); assert.deepEqual(f.calls, [['create', { windowId: 1, url, pinned: false, active: false }], restored]);
  const g = fixture(); await g.seed(); await g.navigate(away(g, { transitionType: 'form_submit' }));
  g.frame(doc('destination-doc', url)); await route(g, away(g, { url })); await wait(g, 90000);
  assert.equal(g.state.navigation[7].away, 'held'); assert.deepEqual(g.calls, []);
});

test('an app route change processed after the pin already left still leaves a verified departure', async () => {
  const f = fixture(); await f.seed(); const url = 'https://app.test/last-route';
  f.frame(doc('destination-doc', 'https://external.test/bookmark'));
  const late = f.commit({ documentId: 'app-doc', url, transitionType: 'link' });
  f.recovery.invalidate('NAV_ROUTE', late); await f.recovery.observe('NAV_ROUTE', late);
  await f.navigate();
  assert.deepEqual(f.calls.at(-1), ['update', 7, { url }]);
});

test('an entered or bookmarked page that instantly client-redirects before processing still recovers', async () => {
  for (const entry of [typed, (f, o) => f.commit(o)]) {
    const f = fixture(); await f.seed();
    f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 });
    f.frame(doc('next-doc', 'https://external.test/next'));
    await f.recovery.observe('NAV_COMMITTED', entry(f));
    assert.deepEqual(f.calls, []);
    await f.navigate(away(f, { documentId: 'next-doc', url: 'https://external.test/next', transitionQualifiers: ['client_redirect'] }));
    assert.deepEqual(creates(f), ['https://external.test/next']);
    assert.deepEqual(f.calls.map(c => c[0]), ['create', 'update']);
  }
});

test('a client redirect racing the destination tab restores the pin without a second tab', async () => {
  const f = fixture(); await f.seed(); const create = f.chrome.tabs.create;
  f.chrome.tabs.create = async options => { f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 }); return create(options); };
  await f.navigate(typed(f)); assert.deepEqual(f.calls.map(c => c[0]), ['create']);
  await f.navigate(away(f, { documentId: 'next-doc', url: 'https://external.test/next', transitionQualifiers: ['client_redirect'] }));
  assert.deepEqual(f.calls.map(c => c[0]), ['create', 'update']);
  await wait(f, 600000); assert.equal(creates(f).length, 1);
});

test('a form submission or redirect after an open departure holds the trip', async () => {
  for (const step of [{ transitionType: 'form_submit' }, { transitionQualifiers: ['server_redirect'] }, { transitionQualifiers: ['client_redirect'] }]) {
    const f = fixture(); await f.seed(); await f.navigate(away(f, { url: 'https://signin.test/' }));
    await f.navigate(away(f, { documentId: 'mfa', url: 'https://signin.test/mfa', ...step }));
    await wait(f, 600000);
    assert.equal(f.state.navigation[7].away, 'held', JSON.stringify(step)); assert.deepEqual(f.calls, []);
  }
});

test('a departure whose query points back to the app is held, unless the user asked for that address', async () => {
  const url = `https://signin.test/authorize?client_id=x&redirect_uri=${encodeURIComponent('https://app.test/cb')}`;
  const f = fixture(); await f.seed(); await f.navigate(away(f, { url })); await wait(f, 600000);
  assert.deepEqual(f.calls, []);
  const g = fixture(); await g.seed(); await g.navigate(away(g)); await g.navigate(away(g, { documentId: 'later', url })); await wait(g, 600000);
  assert.deepEqual(g.calls, []);
  for (const entry of [typed, (h, o) => h.commit(o)]) {
    const h = fixture(); await h.seed(); await h.navigate(entry(h, { url }));
    assert.deepEqual(creates(h), [url]);
  }
});

test('the sweep moves a pin to a destination host only once until the user acts', async () => {
  const f = fixture(); await f.seed(); let time = 0, n = 0;
  const cycle = async (url = 'https://external.test/') => {
    await f.navigate(away(f, { documentId: `away-${++n}`, url })); await wait(f, time += 30000);
    await f.navigate(home(f, `home-${n}`)); await wait(f, time += 30000); await wait(f, time += 30000);
  };
  for (let i = 0; i < 4; i++) await cycle();
  assert.equal(creates(f).length, 1);
  f.restart(); await cycle(); assert.equal(creates(f).length, 1);
  await cycle('https://other.test/'); assert.equal(creates(f).length, 2);
  await f.navigate(typed(f, { documentId: 'entered', url: 'https://app.test/work' })); await cycle();
  assert.equal(creates(f).length, 3);
  await cycle(); assert.equal(creates(f).length, 3);
  f.recovery.reset([7]); await cycle(); assert.equal(creates(f).length, 4);
});

test('Forward into an already recovered document is a new departure for the sweep', async () => {
  const f = fixture(); await f.seed(); await f.navigate();
  await f.navigate(home(f, 'app-doc')); await f.recovery.check(); await wait(f, 30000);
  await f.navigate(f.commit({ transitionQualifiers: ['forward_back'] })); await wait(f, 60000);
  assert.equal(creates(f).length, 2);
});

test('sweep does nothing while a navigation is pending', async () => {
  const f = fixture(); await f.seed(); await f.navigate(away(f));
  f.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 }); await wait(f, 60000);
  assert.deepEqual(f.state.recoveries, {});
  const g = fixture(); await g.seed(); g.state.latches[7] = 3;
  g.recovery.invalidate('NAV_START', { tabId: 7, frameId: 0 }); await wait(g, 60000);
  assert.equal(g.state.latches[7], 3);
});

test('a navigation arriving while the sweep reads the tab cancels that sweep entry', async () => {
  const f = fixture(); await f.seed(); await f.navigate(away(f));
  const get = f.chrome.tabs.get; let first = true;
  f.chrome.tabs.get = async id => {
    if (first) { first = false; for (const event of ['NAV_START', 'NAV_ERROR']) f.recovery.invalidate(event, { tabId: 7, frameId: 0 }); }
    return get(id);
  };
  await wait(f, 60000); assert.deepEqual(f.calls, []);
});

test('an aborted navigation keeps an off-host trip eligible', async () => {
  const f = fixture(); await f.seed(); await f.navigate(away(f));
  await f.start('https://external.test/file.zip');
  const error = { tabId: 7, frameId: 0, url: 'https://external.test/file.zip', error: 'net::ERR_ABORTED' };
  f.recovery.invalidate('NAV_ERROR', error); await f.recovery.observe('NAV_ERROR', error);
  await wait(f, 60000); assert.deepEqual(creates(f), ['https://external.test/bookmark']);
});

test('a sweep cancelled before creating anything does not latch the pin', async () => {
  const f = fixture(); await f.seed(); await f.navigate(away(f));
  const get = f.chrome.tabs.get; let count = 0;
  f.chrome.tabs.get = async id => {
    if (++count === 3) for (const event of ['NAV_START', 'NAV_ERROR']) f.recovery.invalidate(event, { tabId: 7, frameId: 0 });
    return get(id);
  };
  await wait(f, 60000); assert.deepEqual(f.calls, []);
  await wait(f, 90000); assert.equal(creates(f).length, 1);
});
