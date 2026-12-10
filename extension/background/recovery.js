import { hostPatterns, hostname, webURL } from '../core/policy.js';

export const SWEEP_PERIOD = 30000;

// A sign-in request names where to come back to, e.g. OAuth redirect_uri.
const returnsTo = (url, host) => [...url.searchParams.values()].some(value => hostname(value) === host);

// How the pin's current document stands relative to its app host. `away` is null
// on the host, 'open' after an ordinary departure from a verified app page, and
// 'held' for sign-in, unknown history or non-web pages, which Pinster leaves
// alone until the pin returns. `now` asks for recovery without waiting; `intent`
// marks a trip the user asked for by address bar or bookmark, and `issued` that
// its destination tab was already asked for.
function departure(previous, detail, requested, host) {
  const url = webURL(detail.url), held = { away: 'held' };
  if (url?.hostname === host) return { away: null };
  const qualifiers = detail.transitionQualifiers || [];
  const clientRedirect = qualifiers.includes('client_redirect');
  const redirected = clientRedirect || qualifiers.includes('server_redirect');
  const formed = detail.transitionType === 'form_submit';
  const explicit = isUserEntry(detail);
  // Asking for the app's own host and being redirected away is a sign-in, however it started.
  if (!url || !previous || (redirected && hostname(requested) === host)) return held;
  if (previous.away === 'held') return held;
  if (previous.away) {
    // The page the user asked for is still moving itself along (meta refresh, location.replace).
    if (previous.intent && clientRedirect && !formed) return { away: 'open', now: !previous.issued, intent: true, issued: previous.issued };
    // Otherwise a later redirect, form or return address means a sign-in is under way.
    if (!explicit && (redirected || formed || returnsTo(url, host))) return held;
    return { away: 'open' };
  }
  const fresh = !qualifiers.includes('forward_back');
  if (fresh && qualifiers.includes('from_address_bar')) {
    // A server redirect of an entered external address (apex to www) is not a sign-in.
    if (clientRedirect || (redirected && !hostname(requested))) return held;
    return { away: 'open', now: true, intent: true };
  }
  if (redirected || formed) return held;
  // An address the user chose outranks what its query says.
  const bookmark = fresh && detail.transitionType === 'auto_bookmark';
  if (!bookmark && returnsTo(url, host)) return held;
  return { away: 'open', now: bookmark, intent: bookmark };
}

// An address-bar or bookmark navigation the user made, as opposed to history or the page.
function isUserEntry(detail) {
  const qualifiers = detail.transitionQualifiers || [];
  return !qualifiers.includes('forward_back') && !qualifiers.includes('client_redirect')
    && (qualifiers.includes('from_address_bar') || detail.transitionType === 'auto_bookmark');
}

// The one recovery path: open the off-host destination in an ordinary tab and
// load its app address in the pin. Navigation events and the periodic sweep only decide whether
// to enter it. It stays separate from DOM link gestures.
export function createRecovery(chrome, env) {
  // `revision` advances on every navigation or control event and gates opening the
  // destination. `claim` advances only when the user chose an address, or the tab or
  // configuration changed, and gates restoring the pin.
  let globalRevision = 0;
  const revisions = new Map(), claims = new Map(), pending = new Set(), seen = new WeakSet(), owners = new WeakMap();
  const revision = id => `${globalRevision}:${revisions.get(id) || 0}`;
  const claim = id => `${globalRevision}:${claims.get(id) || 0}`;
  const bump = (map, id) => map.set(id, (map.get(id) || 0) + 1);
  const unmoved = (id, token) => revision(id) === token && !pending.has(id);
  const recordKey = (tabId, epoch, documentId) => JSON.stringify([tabId, epoch, documentId]);
  // Same document and host: a page may rewrite its own path, query or fragment.
  const showing = (frame, record) => frame?.documentId === record.documentId && hostname(frame.url) === hostname(record.url);
  const collections = () => {
    const state = env.state();
    for (const name of ['navigation', 'recoveries', 'latches', 'started', 'swept']) state[name] ||= {};
    return state;
  };
  // The user acted, so the sweep may move these pins again.
  function reset(tabIds) {
    const state = collections();
    for (const id of tabIds) { delete state.latches[id]; delete state.swept[id]; }
  }
  function invalidate(event, detail = {}) {
    // A route change keeps its document, so it supersedes no pending work.
    if (event === 'NAV_ROUTE') return;
    if (event.startsWith('NAV_')) {
      if (detail.frameId !== 0 || !(env.ownsTab ? env.ownsTab(detail.tabId) : env.binding(detail.tabId)) || seen.has(detail)) return;
      seen.add(detail);
      bump(revisions, detail.tabId);
      if (event === 'NAV_COMMITTED' && isUserEntry(detail)) bump(claims, detail.tabId);
      if (event === 'NAV_START') pending.add(detail.tabId);
      else pending.delete(detail.tabId);
    } else if (['STARTUP', 'SELECT_FOLDER', 'BOOKMARKS', 'PERMISSIONS', 'WINDOW_REMOVED', 'SET_PRIMARY_WINDOW'].includes(event)) globalRevision++;
    else if (['TAB_REMOVED', 'TAB_DETACHED', 'TAB_REPLACED', 'TABS'].includes(event) || (event === 'TAB_UPDATED' && 'pinned' in detail.change)) {
      const id = detail.oldId ?? detail.tabId;
      bump(revisions, id); bump(claims, id);
    }
  }
  const currentBinding = record => {
    const binding = env.binding(record.tabId);
    return binding && binding.epoch === record.bindingEpoch && binding.definitionKey === record.definitionKey && binding.windowId === record.windowId ? binding : null;
  };
  async function inspect(record, unchanged = () => true) {
    const binding = currentBinding(record);
    if (!binding) return null;
    const [tab, windows, granted, frame] = await Promise.all([
      chrome.tabs.get(record.tabId), chrome.windows.getAll(), chrome.permissions.contains({ origins: hostPatterns(binding.host) }),
      chrome.webNavigation.getFrame({ tabId: record.tabId, frameId: 0 }),
    ]);
    if (!unchanged() || !currentBinding(record) || !granted
      || !tab?.pinned || tab.incognito || tab.windowId !== record.windowId
      || !windows.some(w => w.id === record.windowId && w.type === 'normal' && !w.incognito)
      || !frame || (frame.documentLifecycle && frame.documentLifecycle !== 'active')) return null;
    return { frame, binding, tab };
  }
  // Opening the destination needs the very document that was classified.
  async function verify(record, token) {
    const current = await inspect(record, () => unmoved(record.tabId, token));
    return !!current && showing(current.frame, record);
  }
  async function seed(targets) {
    const state = collections(), live = new Set(targets.map(t => String(t.tabId)));
    for (const map of [state.navigation, state.latches, state.started, state.swept]) for (const id of Object.keys(map)) if (!live.has(id)) delete map[id];
    for (const id of revisions.keys()) if (!live.has(String(id))) { revisions.delete(id); claims.delete(id); pending.delete(id); }
    for (const target of targets) {
      const known = state.navigation[target.tabId];
      if (known?.epoch === target.epoch || !chrome.webNavigation) continue;
      const token = revision(target.tabId);
      try {
        const frame = await chrome.webNavigation.getFrame({ tabId: target.tabId, frameId: 0 });
        if (token !== revision(target.tabId) || pending.has(target.tabId) || !frame?.documentId || (frame.documentLifecycle && frame.documentLifecycle !== 'active')) continue;
        // A pin first seen off its host has unknown history: leave it alone.
        const onHost = hostname(frame.url) === target.host;
        state.navigation[target.tabId] = { epoch: target.epoch, documentId: frame.documentId, url: frame.url, away: onHost ? null : 'held',
          changedAt: env.now(), onHostSince: onHost ? env.now() : null, lastGoodURL: onHost ? frame.url : null };
      } catch { /* A closing or provisional tab has no verifiable current frame. */ }
    }
  }
  // Load the recorded app address. The pin may have moved on since its destination was
  // opened; only the user, the tab, the configuration or a sign-in withdraws this.
  // While a navigation is in flight or unclassified, the check after its commit decides.
  async function restore(record) {
    // A restarted worker has no claim to compare; the persisted records and live checks remain.
    const id = record.tabId, token = revision(id), owned = owners.get(record) ?? claim(id);
    const current = await inspect(record, () => claim(id) === owned);
    if (!current) { record.phase = 'cancelled'; return; }
    const { frame, binding, tab } = current, state = collections();
    if (pending.has(id) || (state.started[id] && tab.status === 'loading')) return;
    if (hostname(frame.url) === binding.host) { record.phase = 'done'; return; }
    const cursor = state.navigation[id];
    if (cursor?.documentId !== frame.documentId) return;
    if (cursor.away !== 'open') { record.phase = 'cancelled'; return; }
    record.phase = 'reload-issued'; await env.save();
    if (claim(id) !== owned) { record.phase = 'cancelled'; return; }
    // Something started during the save and nothing was issued yet: wait for it.
    if (!unmoved(id, token)) { record.phase = 'opened'; return; }
    // No await between those checks and this one issuance.
    record.landed = false; delete record.overtakenBy;
    try { await chrome.tabs.update(id, { url: record.returnURL }); record.acknowledged = true; }
    catch { record.phase = 'unknown'; record.acknowledged = false; }
  }
  async function resume(record) {
    try {
      if (record.phase === 'classified') {
        const token = revision(record.tabId);
        const current = await inspect(record, () => unmoved(record.tabId, token));
        if (!current) { record.phase = 'cancelled'; return; }
        if (hostname(current.frame.url) === current.binding.host) { record.phase = 'done'; return; }
        if (!showing(current.frame, record)) { record.phase = 'cancelled'; return; }
        record.url = current.frame.url;
        // Persisted before issue: the sweep stays off this pin until it is stably on
        // its host again, and moves it to this destination host only once.
        const state = collections(), id = record.tabId, latch = state.latches[id], swept = state.swept[id], cursor = state.navigation[id];
        state.latches[id] = record.bindingEpoch;
        if (!record.focus) state.swept[id] = { epoch: record.bindingEpoch, hosts: [...sweptHosts(id, record.bindingEpoch), hostname(record.url)].slice(-32) };
        if (cursor) cursor.issued = true;
        record.phase = 'create-issued'; await env.save();
        if (!await verify(record, token)) {
          // Nothing was issued, so no limit applies.
          for (const [map, before] of [[state.latches, latch], [state.swept, swept]]) if (before === undefined) delete map[id]; else map[id] = before;
          if (cursor) cursor.issued = false;
          record.phase = 'cancelled'; await env.save(); return;
        }
        try {
          const tab = await chrome.tabs.create({ windowId: record.windowId, url: record.url, pinned: false, active: record.focus });
          if (!Number.isInteger(tab?.id)) throw new Error('Missing result');
          record.openedTabId = tab.id; record.phase = 'opened'; await env.save();
        } catch { record.phase = 'unknown'; await env.save(); return; }
      }
      if (record.phase === 'opened') { await restore(record); await env.save(); }
    } catch {
      // An unacknowledged issuance is never replayed after storage/API failure.
      if (['create-issued', 'reload-issued'].includes(record.phase)) record.phase = 'unknown';
    }
  }
  const sweptHosts = (tabId, epoch) => {
    const swept = collections().swept[tabId];
    return swept?.epoch === epoch ? swept.hosts : [];
  };
  // `focus` is true for what the user just did and false for the background sweep.
  async function enter(binding, cursor, token, focus) {
    const state = collections(), key = recordKey(binding.tabId, binding.epoch, cursor.documentId);
    const existing = state.recoveries[key];
    // A cancelled or completed intent may be entered again; the latch stops the sweep once anything was issued.
    if ((existing && !['cancelled', 'done'].includes(existing.phase)) || Object.keys(state.recoveries).length >= 256) return;
    const record = { focus, tabId: binding.tabId, windowId: binding.windowId, definitionKey: binding.definitionKey, bindingEpoch: binding.epoch,
      documentId: cursor.documentId, url: cursor.url, returnURL: cursor.lastGoodURL || binding.url,
      phase: 'classified', createdAt: env.now() };
    state.recoveries[key] = record; owners.set(record, claim(record.tabId)); await env.save();
    // The trigger's authorization expires if any newer navigation/control appears.
    if (token !== revision(record.tabId)) { record.phase = 'cancelled'; return; }
    await resume(record);
  }
  // Records whose one acknowledged restore may still be overtaken.
  const restoring = tabId => Object.values(collections().recoveries).filter(record =>
    record.tabId === tabId && record.acknowledged && !record.retried
    && (record.phase === 'reload-issued' || (record.phase === 'done' && record.overtakenBy)));
  const frameOf = tabId => chrome.webNavigation.getFrame({ tabId, frameId: 0 });
  async function observe(event, detail) {
    if (detail.frameId !== 0 || (detail.documentLifecycle && detail.documentLifecycle !== 'active')) return;
    const state = collections(), binding = env.binding(detail.tabId);
    const started = state.started[detail.tabId];
    if (event === 'NAV_START') {
      // Only a managed pin's requested address is kept, to judge a later redirect.
      if (binding && webURL(detail.url)) state.started[detail.tabId] = { epoch: binding.epoch, url: detail.url };
      else delete state.started[detail.tabId];
      // Something else started while an issued restore had not landed yet.
      for (const record of restoring(detail.tabId)) {
        if (record.phase === 'reload-issued' && !record.landed && detail.url && detail.url !== record.returnURL) record.overtakenBy = detail.url;
      }
      return;
    }
    if (event === 'NAV_ERROR') {
      // An older aborted navigation must not discard a newer request.
      if (started?.url === detail.url) delete state.started[detail.tabId];
      for (const record of restoring(detail.tabId)) if (record.overtakenBy === detail.url) delete record.overtakenBy;
      // An aborted request (download, 204, Stop, superseded) commits nothing, so what is known still holds.
      if (detail.error !== 'net::ERR_ABORTED') delete state.navigation[detail.tabId];
      return;
    }
    if (event === 'NAV_COMMITTED') delete state.started[detail.tabId];
    if (!binding || !detail.documentId) return;
    if (event === 'NAV_COMMITTED' && isUserEntry(detail)) {
      reset([detail.tabId]);
      // The user chose where this pin goes: withdraw any prior recovery's restore or retry.
      for (const record of Object.values(state.recoveries)) {
        if (record.tabId !== detail.tabId || record.documentId === detail.documentId) continue;
        if (['classified', 'opened', 'reload-issued'].includes(record.phase)) record.phase = 'cancelled';
        delete record.overtakenBy;
      }
    }
    const known = state.navigation[detail.tabId];
    const previous = known?.epoch === binding.epoch ? known : null;
    const token = revision(detail.tabId);
    let frame;
    try { frame = await frameOf(detail.tabId); }
    catch { delete state.navigation[detail.tabId]; return; }
    const same = showing(frame, detail), url = same ? frame.url : detail.url;
    const current = same && token === revision(detail.tabId) && !pending.has(detail.tabId);
    const onHost = hostname(detail.url) === binding.host;
    const now = env.now();
    let next;
    if (event === 'NAV_COMMITTED') {
      // A commit that is already superseded still happened: its own facts classify
      // it, but only a current document may be recovered.
      next = departure(previous, detail, started?.epoch === binding.epoch ? started.url : null, binding.host);
    } else if (previous?.documentId === detail.documentId) {
      // Route changes stay within one document, so the trip keeps how it left.
      next = { away: onHost ? null : previous.away || 'held', intent: previous.intent, issued: previous.issued };
    } else if (current) next = { away: onHost ? null : 'held' };
    // A late route change of an earlier document says nothing about this one.
    else return;
    const cursor = state.navigation[detail.tabId] = { epoch: binding.epoch, documentId: detail.documentId, url,
      away: next.away, intent: !!next.intent, issued: !!next.issued, changedAt: now, onHostSince: onHost ? previous?.onHostSince ?? now : null,
      lastGoodURL: onHost ? url : previous?.lastGoodURL || null };
    if (event === 'NAV_COMMITTED') for (const record of restoring(detail.tabId)) {
      if (onHost) {
        // A second on-host commit means any pre-landing race is over.
        if (record.landed) delete record.overtakenBy;
        else record.landed = true;
      } else {
        const matched = record.overtakenBy === detail.url;
        delete record.overtakenBy;
        // The acknowledged restore lost to a navigation already under way. That outcome is
        // known, so it is issued once more, through the same guard.
        if (matched && next.away === 'open') Object.assign(record, { phase: 'opened', retried: true });
      }
    }
    if (current && next.now) await enter(binding, cursor, token, true);
  }
  // Catch-all for departures no event recovered. It acts only on an observed,
  // settled, non-held document; resume() re-checks every ownership guard.
  async function sweep() {
    const state = collections();
    for (const [id, cursor] of Object.entries(state.navigation)) {
      const tabId = Number(id), binding = env.binding(tabId), token = revision(tabId);
      if (!binding || cursor.epoch !== binding.epoch || pending.has(tabId)) continue;
      if (!cursor.away) {
        if (env.now() - cursor.onHostSince >= SWEEP_PERIOD) delete state.latches[id];
        continue;
      }
      if (cursor.away !== 'open' || state.latches[id] === binding.epoch || env.now() - cursor.changedAt < SWEEP_PERIOD
        || sweptHosts(tabId, binding.epoch).includes(hostname(cursor.url))) continue;
      let tab;
      try { tab = await chrome.tabs.get(tabId); } catch { continue; }
      if (tab.status !== 'loading') await enter(binding, cursor, token, false);
    }
    return check();
  }
  async function check() {
    const state = collections();
    for (const [key, record] of Object.entries(state.recoveries)) {
      if (!currentBinding(record) || env.now() - record.createdAt > 600000) { delete state.recoveries[key]; continue; }
      if (record.phase === 'create-issued') record.phase = 'unknown';
      if (['classified', 'opened'].includes(record.phase)) await resume(record);
      else if (record.phase === 'reload-issued') {
        // Inspect an issued reload without repeating it; a load in progress or an
        // unclassified document whose commit is still queued has no result yet.
        try {
          const current = await inspect(record);
          const unclassified = current && owners.has(record) && state.navigation[record.tabId]
            && state.navigation[record.tabId].documentId !== current.frame.documentId;
          if (current && hostname(current.frame.url) === current.binding.host) record.phase = 'done';
          else if (!current || (current.tab.status !== 'loading' && !pending.has(record.tabId) && !unclassified)) { record.phase = 'unknown'; delete record.overtakenBy; }
        } catch { record.phase = 'unknown'; delete record.overtakenBy; }
      }
    }
    await env.save();
  }
  return { invalidate, reset, seed, observe, sweep, check };
}
