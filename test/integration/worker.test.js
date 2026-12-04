import test from 'node:test';
import assert from 'node:assert/strict';

const event = () => { const listeners = []; return { listeners, addListener: listener => listeners.push(listener) }; };
const events = (...names) => Object.fromEntries(names.map(name => [name, event()]));
const settle = () => new Promise(resolve => setImmediate(resolve));

// Evaluates a fresh copy of worker.js, as Chrome does on each service-worker wake.
async function wake(existing) {
  const calls = { alarms: [], saves: 0, messages: [] };
  const area = () => ({ setAccessLevel: async () => {}, get: async () => ({}), set: async () => {} });
  const chrome = {
    storage: { local: area(), session: { ...area(), set: async () => { calls.saves++; } } },
    runtime: { id: 'extension', ...events('onStartup', 'onInstalled', 'onMessage'), sendMessage: async message => { calls.messages.push(message); }, getURL: path => path },
    alarms: { onAlarm: event(), get: async () => existing, create: async (...args) => { calls.alarms.push(args); } },
    webNavigation: events('onBeforeNavigate', 'onCommitted', 'onHistoryStateUpdated', 'onReferenceFragmentUpdated', 'onErrorOccurred'),
    windows: { ...events('onCreated', 'onRemoved'), getAll: async () => [] },
    tabs: events('onCreated', 'onRemoved', 'onDetached', 'onAttached', 'onMoved', 'onUpdated', 'onReplaced'),
    permissions: events('onAdded', 'onRemoved'),
    bookmarks: events('onCreated', 'onRemoved', 'onMoved', 'onChildrenReordered', 'onChanged'),
    action: events('onClicked'),
    scripting: { getRegisteredContentScripts: async () => [] },
  };
  globalThis.chrome = chrome;
  await import(`../../extension/background/worker.js?wake=${Math.random()}`);
  await settle(); await settle();
  return { chrome, calls };
}

test('worker creates the 30-second sweep alarm only when missing, so wakes never postpone it', async () => {
  assert.deepEqual((await wake(undefined)).calls.alarms, [['pinster-sweep', { periodInMinutes: 0.5 }]]);
  assert.deepEqual((await wake({ name: 'pinster-sweep', periodInMinutes: 0.5 })).calls.alarms, []);
});

test('only the sweep alarm runs a sweep, and a sweep publishes no status', async () => {
  const { chrome, calls } = await wake({ name: 'pinster-sweep' });
  const [listener] = chrome.alarms.onAlarm.listeners, saves = calls.saves, messages = calls.messages.length;
  listener({ name: 'other' }); await settle(); await settle();
  assert.equal(calls.saves, saves);
  listener({ name: 'pinster-sweep' }); await settle(); await settle();
  assert(calls.saves > saves);
  assert.equal(calls.messages.length, messages);
});
