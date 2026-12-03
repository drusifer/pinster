import { hostPatterns, hostname, webURL } from '../core/policy.js';

// Browser-UI recovery happens after commit. Keep its authority separate from DOM
// link gestures: an arbitrary off-host pin may be in the middle of signing in.
export function createBookmarkRecovery(chrome, env) {
  let globalRevision = 0;
  const revisions = new Map(), pending = new Set(), seen = new WeakSet();
  const revision = id => `${globalRevision}:${revisions.get(id) || 0}`;
  const collections = () => {
    const state = env.state();
    state.navigation ||= {}; state.bookmarkRecoveries ||= {};
    return state;
  };
  function invalidate(event, detail = {}) {
    if (event.startsWith('NAV_')) {
      if (detail.frameId !== 0 || !(env.ownsTab ? env.ownsTab(detail.tabId) : env.binding(detail.tabId)) || seen.has(detail)) return;
      seen.add(detail);
      revisions.set(detail.tabId, (revisions.get(detail.tabId) || 0) + 1);
      if (event === 'NAV_START') pending.add(detail.tabId);
      else pending.delete(detail.tabId);
    } else if (['STARTUP', 'SELECT_FOLDER', 'BOOKMARKS', 'PERMISSIONS', 'WINDOW_REMOVED'].includes(event)) globalRevision++;
    else if (['TAB_REMOVED', 'TAB_DETACHED', 'TAB_REPLACED', 'TABS'].includes(event) || (event === 'TAB_UPDATED' && 'pinned' in detail.change)) {
      const id = detail.oldId ?? detail.tabId;
      revisions.set(id, (revisions.get(id) || 0) + 1);
    }
  }
  const currentBinding = record => {
    const binding = env.binding(record.tabId);
    return binding && binding.epoch === record.bindingEpoch && binding.definitionKey === record.definitionKey && binding.windowId === record.windowId ? binding : null;
  };
  async function inspect(record, expectedRevision) {
    const binding = currentBinding(record);
    if (!binding || pending.has(record.tabId)) return null;
    const [tab, windows, granted, frame] = await Promise.all([
      chrome.tabs.get(record.tabId), chrome.windows.getAll(), chrome.permissions.contains({ origins: hostPatterns(binding.host) }),
      chrome.webNavigation.getFrame({ tabId: record.tabId, frameId: 0 }),
    ]);
    if (revision(record.tabId) !== expectedRevision || pending.has(record.tabId) || !currentBinding(record) || !granted
      || !tab?.pinned || tab.incognito || tab.windowId !== record.windowId
      || !windows.some(w => w.id === record.windowId && w.type === 'normal' && !w.incognito)
      || !frame || (frame.documentLifecycle && frame.documentLifecycle !== 'active')) return null;
    return { frame, binding };
  }
  async function verify(record, expectedRevision) {
    const current = await inspect(record, expectedRevision);
    return current?.frame.documentId === record.documentId && current.frame.url === record.url;
  }
  async function seed(targets) {
    const state = collections(), live = new Set(targets.map(t => String(t.tabId)));
    for (const id of Object.keys(state.navigation)) if (!live.has(id)) delete state.navigation[id];
    for (const id of revisions.keys()) if (!live.has(String(id))) { revisions.delete(id); pending.delete(id); }
    for (const target of targets) {
      const known = state.navigation[target.tabId];
      if (known?.epoch === target.epoch || !chrome.webNavigation) continue;
      const token = revision(target.tabId);
      try {
        const frame = await chrome.webNavigation.getFrame({ tabId: target.tabId, frameId: 0 });
        if (token !== revision(target.tabId) || pending.has(target.tabId) || !frame?.documentId || (frame.documentLifecycle && frame.documentLifecycle !== 'active')) continue;
        state.navigation[target.tabId] = { epoch: target.epoch, documentId: frame.documentId, url: frame.url,
          lastGoodURL: hostname(frame.url) === target.host ? frame.url : null };
      } catch { /* A closing or provisional tab has no verifiable current frame. */ }
    }
  }
  async function reload(record, token) {
    record.phase = 'reload-issued'; await env.save();
    if (!await verify(record, token)) { record.phase = 'cancelled'; return; }
    // No await between the final revision/document check and this one issuance.
    try { await chrome.tabs.update(record.tabId, { url: record.returnURL }); }
    catch { record.phase = 'unknown'; }
    await env.save();
  }
  async function resume(record) {
    const token = revision(record.tabId);
    if (pending.has(record.tabId) && record.phase === 'back-issued' && env.now() - record.createdAt < 5000) return;
    try {
      const current = await inspect(record, token);
      if (!current) { record.phase = 'cancelled'; return; }
      if (hostname(current.frame.url) === current.binding.host) { record.phase = 'done'; return; }
      if (current.frame.documentId !== record.documentId || current.frame.url !== record.url) { record.phase = 'cancelled'; return; }
      if (record.phase === 'classified') {
        record.phase = 'create-issued'; await env.save();
        if (!await verify(record, token)) { record.phase = 'cancelled'; return; }
        try {
          const tab = await chrome.tabs.create({ windowId: record.windowId, url: record.url, pinned: false, active: true });
          if (!Number.isInteger(tab?.id)) throw new Error('Missing result');
          record.openedTabId = tab.id; record.phase = 'opened'; await env.save();
        } catch { record.phase = 'unknown'; await env.save(); return; }
      }
      if (record.phase === 'opened') {
        record.phase = 'back-issued'; record.checkAt = env.now() + 1000; await env.save();
        if (!await verify(record, token)) { record.phase = 'cancelled'; return; }
        try { await chrome.tabs.goBack(record.tabId); }
        catch { if (await verify(record, token)) await reload(record, token); }
        await env.save();
      } else if (record.phase === 'back-issued' && env.now() >= record.checkAt) await reload(record, token);
    } catch {
      // An unacknowledged issuance is never replayed after storage/API failure.
      if (['create-issued', 'reload-issued'].includes(record.phase)) record.phase = 'unknown';
    }
  }
  async function observe(event, detail) {
    if (detail.frameId !== 0 || event === 'NAV_START' || (detail.documentLifecycle && detail.documentLifecycle !== 'active')) return;
    const state = collections(), binding = env.binding(detail.tabId);
    if (event === 'NAV_ERROR') { delete state.navigation[detail.tabId]; return; }
    if (!binding || !detail.documentId) return;
    const previous = state.navigation[detail.tabId];
    const source = previous?.epoch === binding.epoch && hostname(previous.url) === binding.host ? previous : null;
    const url = webURL(detail.url), key = JSON.stringify([detail.tabId, binding.epoch, detail.documentId]);
    const lastGoodURL = url?.hostname === binding.host ? url.href : previous?.lastGoodURL;
    // Ignore a delayed observation if a newer document/route is already current.
    const token = revision(detail.tabId);
    let frame;
    try { frame = await chrome.webNavigation.getFrame({ tabId: detail.tabId, frameId: 0 }); }
    catch { delete state.navigation[detail.tabId]; return; }
    if (token !== revision(detail.tabId) || pending.has(detail.tabId) || frame?.documentId !== detail.documentId || frame.url !== detail.url) {
      // A skipped intermediate auth commit must never leave historical on-host
      // authority behind for a later bookmark from that off-host document.
      delete state.navigation[detail.tabId]; return;
    }
    state.navigation[detail.tabId] = { epoch: binding.epoch, documentId: detail.documentId, url: detail.url, lastGoodURL };
    if (event !== 'NAV_COMMITTED' || !source || !url || url.hostname === binding.host || detail.transitionType !== 'auto_bookmark'
      || detail.transitionQualifiers?.some(q => ['client_redirect', 'server_redirect', 'forward_back'].includes(q))
      || state.bookmarkRecoveries[key] || Object.keys(state.bookmarkRecoveries).length >= 256) return;
    const record = { tabId: binding.tabId, windowId: binding.windowId, definitionKey: binding.definitionKey, bindingEpoch: binding.epoch,
      documentId: detail.documentId, url: url.href, returnURL: source.url, phase: 'classified', createdAt: env.now() };
    state.bookmarkRecoveries[key] = record; await env.save();
    // The event's authorization expires if any newer navigation/control appears.
    if (token !== revision(record.tabId)) { record.phase = 'cancelled'; return; }
    await resume(record);
  }
  async function check() {
    const state = collections();
    for (const [key, record] of Object.entries(state.bookmarkRecoveries)) {
      if (!currentBinding(record) || env.now() - record.createdAt > 600000) { delete state.bookmarkRecoveries[key]; continue; }
      if (record.phase === 'create-issued') record.phase = 'unknown';
      if (['classified', 'opened', 'back-issued', 'reload-issued'].includes(record.phase)) {
        // Inspect an issued reload's result, without ever repeating it.
        if (record.phase === 'reload-issued') {
          try { const current = await inspect(record, revision(record.tabId)); record.phase = current && hostname(current.frame.url) === current.binding.host ? 'done' : 'unknown'; } catch { record.phase = 'unknown'; }
        } else await resume(record);
      }
    }
    await env.save();
    return Object.values(state.bookmarkRecoveries).some(r => r.phase === 'back-issued') ? 1000 : null;
  }
  return { invalidate, seed, observe, check };
}
