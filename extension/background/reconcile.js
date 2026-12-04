import { readApps } from '../core/apps.js';
import { matchPins } from '../core/matching.js';
import { hostPatterns, hostname } from '../core/policy.js';
import { bindingKey, emptySession, loadState } from './state.js';
import { createLinkHandler } from './links.js';
import { createScriptSync } from './scripts.js';
import { createRecovery } from './recovery.js';

// All browser mutations, hydration and persistence share one queue. Event handlers
// never mutate state outside it, including timers and UI commands.
export function createController(chrome, { now = Date.now, schedule = () => {} } = {}) {
  let queue = Promise.resolve(), loaded = false, state, folderId;
  let view = { apps: [], exclusions: [], windows: [], configurationError: null }, apps = [];
  let error = null;
  let revision = 0;
  const tabRevisions = new Map();
  const scripts = createScriptSync(chrome);
  const save = () => chrome.storage.session.set({ pinsterState: state });
  const ownsTab = tabId => Object.values(state?.bindings || {}).some(value => value.tabId === tabId);
  const binding = tabId => {
    const bound = Object.values(state?.bindings || {}).find(value => value.tabId === tabId);
    const app = bound && apps.find(app => app.key === bound.definitionKey);
    return app ? { ...bound, host: app.host, url: app.url } : null;
  };
  const links = createLinkHandler(chrome, { state: () => state, binding, revision: tabId => `${revision}:${tabRevisions.get(tabId) || 0}`, now, save });
  const recovery = createRecovery(chrome, { state: () => state, binding, ownsTab, now, save });
  function invalidate(event, detail = {}) {
    recovery.invalidate(event, detail);
    const changed = ['STARTUP', 'SELECT_FOLDER', 'BOOKMARKS', 'PERMISSIONS', 'TAB_REMOVED', 'TAB_DETACHED', 'TAB_REPLACED', 'WINDOW_REMOVED'].includes(event)
      || event.startsWith('NAV_') || (event === 'TAB_UPDATED' && ('url' in detail.change || 'pinned' in detail.change || detail.change.status === 'loading'));
    if (!changed) return;
    const tabId = event === 'TAB_REPLACED' ? detail.oldId : detail.tabId;
    const affected = Object.values(state?.bindings || {}).filter(value => tabId === undefined || (value.tabId === tabId && (event !== 'TAB_DETACHED' || value.windowId === detail.windowId)));
    if (tabId === undefined) { revision++; scripts.invalidate(); }
    else if (affected.length) { tabRevisions.set(tabId, (tabRevisions.get(tabId) || 0) + 1); scripts.invalidate(tabId); }
    for (const value of affected) chrome.tabs.sendMessage(value.tabId, { type: 'PINSTER_INVALIDATE' }, { frameId: 0 }).catch(() => {});
  }
  const release = (key, suppress = false) => {
    if (state.bindings[key]) { delete state.bindings[key]; state.epoch++; }
    if (suppress) state.suppressions[key] = true;
  };
  const observe = windowId => {
    const key = String(windowId);
    if (!state.startupObservation[key]) state.startupObservation[key] = { start: now(), lastChange: now(), deadline: now() + 10000 };
  };
  const bind = (key, app, windowId, tab, reused) => {
    state.bindings[key] = { tabId: tab.id, windowId, definitionKey: app.key, epoch: ++state.epoch, reused };
    delete state.mutations[key];
  };

  async function readConfiguration() {
    let folderTitle = null, exclusions = [], configurationError = null, nextApps = [];
    if (folderId) {
      try {
        const [folder] = await chrome.bookmarks.get(folderId);
        if (!folder || folder.url) throw new Error('Not a folder');
        folderTitle = folder.title;
        ({ apps: nextApps, exclusions } = readApps(await chrome.bookmarks.getChildren(folderId)));
      } catch { configurationError = 'Source folder is missing. Select another folder.'; }
    }
    // Event callbacks need a coherent binding/host snapshot during API awaits.
    apps = nextApps;
    const keys = new Set(apps.map(app => app.key));
    for (const [key, binding] of Object.entries(state.bindings)) if (!keys.has(binding.definitionKey)) release(key);
    for (const key of Object.keys(state.suppressions)) if (!keys.has(JSON.parse(key)[1])) delete state.suppressions[key];
    for (const key of Object.keys(state.mutations)) if (!keys.has(JSON.parse(key)[1])) delete state.mutations[key];
    view = { folderId, folderTitle, apps, exclusions, windows: [], configurationError, error: null, linkProtection: true };
  }

  async function reconcile(orderScope = new Set()) {
    await readConfiguration();
    const normalWindows = (await chrome.windows.getAll()).filter(win => win.type === 'normal' && !win.incognito);
    const windows = normalWindows.filter(win => !state.startupObservation[String(win.id)]?.closing);
    const liveWindows = new Set(normalWindows.map(win => win.id));
    const access = new Map();
    for (const host of new Set(apps.map(app => app.host))) access.set(host, await chrome.permissions.contains({ origins: hostPatterns(host) }));
    for (const key of Object.keys(state.startupObservation)) if (!liveWindows.has(Number(key))) delete state.startupObservation[key];
    for (const [key, binding] of Object.entries(state.bindings)) if (!liveWindows.has(binding.windowId)) release(key);
    for (const collection of [state.suppressions, state.mutations]) for (const key of Object.keys(collection)) if (!liveWindows.has(JSON.parse(key)[0])) delete collection[key];
    let nextDelay = Infinity;
    const targets = [];
    for (const win of windows) {
      observe(win.id);
      const observation = state.startupObservation[String(win.id)];
      if (orderScope.has(win.id)) observation.orderRequested = true;
      let tabs = await chrome.tabs.query({ windowId: win.id });
      const reserved = new Set();
      for (const app of apps) {
        const key = bindingKey(win.id, app.key), binding = state.bindings[key];
        if (!binding) continue;
        const tab = tabs.find(tab => tab.id === binding.tabId && tab.pinned && !tab.incognito);
        if (!tab || reserved.has(tab.id)) release(key, true);
        else reserved.add(tab.id);
      }
      const eligible = apps.filter(app => {
        const key = bindingKey(win.id, app.key);
        return !state.bindings[key] && !state.suppressions[key] && access.get(app.host);
      });
      for (const [definitionKey, tab] of matchPins(eligible, tabs, reserved)) {
        const app = apps.find(app => app.key === definitionKey);
        bind(bindingKey(win.id, app.key), app, win.id, tab, true);
      }
      const due = Math.min(observation.lastChange + 2000, observation.deadline);
      const observing = !observation.done && now() < due;
      if (observing) nextDelay = Math.min(nextDelay, due - now());
      else observation.done = true;
      const appViews = [];
      for (const app of apps) {
        const key = bindingKey(win.id, app.key);
        if (!state.bindings[key] && !state.suppressions[key] && access.get(app.host) && !observing && !state.mutations[key]) {
          // Persist before issuance: a lost response must never lead to blind replay.
          state.mutations[key] = { state: 'issued', windowId: win.id, definitionKey: app.key };
          await save();
          try {
            const tab = await chrome.tabs.create({ windowId: win.id, url: app.url, pinned: true, active: false });
            if (!Number.isInteger(tab?.id)) throw new Error('Missing tab result');
            bind(key, app, win.id, tab, false);
            tabs.push(tab);
          } catch {
            state.mutations[key].state = 'unknown';
          }
          await save();
        }
        const binding = state.bindings[key];
        if (binding) targets.push({ ...binding, host: app.host, url: tabs.find(tab => tab.id === binding.tabId)?.url });
        appViews.push({ ...app, access: access.get(app.host), tabId: binding?.tabId ?? null, reused: binding?.reused ?? false,
          offHost: binding ? hostname(tabs.find(tab => tab.id === binding.tabId)?.url) !== app.host : false,
          state: binding ? 'available' : state.suppressions[key] ? 'suppressed' : !access.get(app.host) ? 'waiting-access' : state.mutations[key] ? 'uncertain' : observing ? 'observing' : 'missing' });
      }
      if (observation.orderRequested) {
        tabs = await chrome.tabs.query({ windowId: win.id });
        const managed = apps.map(app => state.bindings[bindingKey(win.id, app.key)]?.tabId).filter(id => id !== undefined);
        const managedSet = new Set(managed);
        const unrelated = tabs.filter(tab => tab.pinned && !managedSet.has(tab.id)).sort((a, b) => a.index - b.index).map(tab => tab.id);
        const desired = [...unrelated, ...managed];
        // Moving every desired pin left-to-right preserves unrelated relative order.
        const current = tabs.filter(tab => tab.pinned).sort((a, b) => a.index - b.index).map(tab => tab.id);
        for (let index = 0; index < desired.length; index++) {
          if (current[index] === desired[index]) continue;
          try {
            await chrome.tabs.move(desired[index], { index });
            current.splice(current.indexOf(desired[index]), 1); current.splice(index, 0, desired[index]);
          } catch { error = 'Pin order could not be applied. Check your tabs, then use Restore.'; break; }
        }
        if (!observing) observation.orderRequested = false;
      }
      view.windows.push({ id: win.id, apps: appViews, observing });
    }
    view.error = error;
    await recovery.seed(targets);
    await recovery.check();
    await links.prune();
    try { await scripts.sync(apps, access, targets); }
    catch { view.error = 'Link protection could not be enabled. Check site access, then refresh status.'; }
    await save();
    schedule(Number.isFinite(nextDelay) ? nextDelay : null);
    return structuredClone(view);
  }

  async function handle(event, detail) {
    if (!loaded) { ({ state, folderId } = await loadState(chrome)); loaded = true; invalidate(event, detail); }
    error = null;
    if (event === 'STARTUP') state = emptySession();
    if (event.startsWith('NAV_')) { await readConfiguration(); await recovery.observe(event, detail); }
    if (event === 'SWEEP') {
      // The periodic catch-all only revisits managed pins; it does not reconcile.
      await readConfiguration();
      await recovery.sweep();
      await save();
      return;
    }
    if (event === 'SELECT_FOLDER') {
      folderId = detail.folderId;
      await chrome.storage.local.set({ schemaVersion: 1, folderId });
    }
    if (['TAB_REMOVED', 'TAB_DETACHED'].includes(event) || (event === 'TAB_UPDATED' && detail.change.pinned === false)) {
      for (const [key, binding] of Object.entries(state.bindings)) {
        if (binding.tabId === detail.tabId && (event !== 'TAB_DETACHED' || binding.windowId === detail.windowId)) release(key, true);
      }
    }
    if (event === 'WINDOW_REMOVED') {
      for (const [key, binding] of Object.entries(state.bindings)) if (binding.windowId === detail.windowId) release(key);
      delete state.startupObservation[String(detail.windowId)];
    }
    if (event === 'RESTORE') {
      for (const key of Object.keys(state.suppressions)) if (detail.scope === 'all' || JSON.parse(key)[0] === detail.windowId) delete state.suppressions[key];
      recovery.reset(Object.values(state.bindings).filter(value => detail.scope === 'all' || value.windowId === detail.windowId).map(value => value.tabId));
    }
    if (event === 'WINDOW_CREATED') observe(detail.windowId);
    if (event === 'TAB_REMOVED' && detail.isWindowClosing) {
      observe(detail.windowId); state.startupObservation[String(detail.windowId)].closing = true;
    }
    if (event === 'TAB_REPLACED') {
      for (const binding of Object.values(state.bindings)) if (binding.tabId === detail.oldId) {
        binding.tabId = detail.newId; binding.epoch = ++state.epoch;
      }
    }
    // Only relevant lifecycle/URL/pin events extend the quiet period; titles do not.
    if (['TAB_ACTIVITY', 'TAB_REMOVED', 'TAB_DETACHED', 'TAB_REPLACED'].includes(event) || (event === 'TAB_UPDATED' && ('url' in detail.change || 'pinned' in detail.change || detail.change.status === 'loading'))) {
      const id = detail.windowId ?? detail.tab?.windowId;
      const observation = state.startupObservation[String(id)];
      if (observation && !observation.done) observation.lastChange = now();
    }
    await save();
    const sourceChanged = event === 'BOOKMARKS' && (!detail.id || detail.id === folderId || detail.parentId === folderId || detail.oldParentId === folderId);
    const order = event === 'SELECT_FOLDER' || sourceChanged || (event === 'RESTORE' && detail.scope === 'all')
      ? new Set((await chrome.windows.getAll()).filter(win => win.type === 'normal' && !win.incognito).map(win => win.id))
      : event === 'RESTORE' ? new Set([detail.windowId]) : new Set();
    return reconcile(order);
  }

  function dispatch(event, detail = {}) {
    invalidate(event, detail);
    const work = queue.then(() => handle(event, detail));
    queue = work.catch(() => {});
    return work;
  }
  function content(message, sender) {
    const work = queue.then(async () => {
      if (!loaded) { ({ state, folderId } = await loadState(chrome)); loaded = true; await readConfiguration(); }
      return links.handle(message, sender);
    });
    queue = work.catch(() => {}); return work;
  }
  return { dispatch, content, invalidate, navigationRelevant: tabId => !loaded || ownsTab(tabId), status: () => dispatch('STATUS') };
}
