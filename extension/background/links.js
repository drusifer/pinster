import { hostPatterns, hostname, webURL } from '../core/policy.js';

const refused = error => ({ state: 'rejected', retry: true, error: error || 'Link protection is unavailable. Check site access and app pin status.' });
const result = record => record.state === 'opened' ? { state: 'opened', tabId: record.openedTabId } : record.state === 'issued' || record.state === 'unknown' ? { state: 'unknown' } : refused(record.error);
const requestKey = (sender, id) => JSON.stringify([sender.tab.id, sender.documentId, id]);
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

// Called only inside the controller's queue. Chrome events also advance a
// synchronous revision, so queued release/revoke/navigation cannot be overtaken
// by an authorization probe that was already awaiting Chrome.
export function createLinkHandler(chrome, env) {
  function senderValid(sender) {
    return sender?.id === chrome.runtime.id && Number.isInteger(sender.tab?.id) && sender.frameId === 0
      && typeof sender.documentId === 'string' && sender.documentId.length > 0
      && (!sender.documentLifecycle || sender.documentLifecycle === 'active');
  }
  async function verify(sender, epoch, revision) {
    const current = () => {
      const binding = env.binding(sender.tab.id);
      if (env.revision(sender.tab.id) !== revision || !binding || binding.epoch !== epoch) throw new Error('App binding changed. Check the pin and try again.');
      return binding;
    };
    let binding = current();
    const [tab, windows, granted] = await Promise.all([
      chrome.tabs.get(sender.tab.id), chrome.windows.getAll(), chrome.permissions.contains({ origins: hostPatterns(binding.host) }),
    ]);
    binding = current();
    if (!granted || !tab.pinned || tab.incognito || tab.windowId !== binding.windowId || hostname(tab.url) !== binding.host
      || !windows.some(win => win.id === binding.windowId && win.type === 'normal' && !win.incognito)) throw new Error('This page is not an enabled app pin.');
    const [probe] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, func: () => location.href });
    binding = current();
    if (probe?.frameId !== 0 || probe.documentId !== sender.documentId || hostname(probe.result) !== binding.host) throw new Error('The app document changed.');
    // A permission can change while the current-document probe is awaiting Chrome.
    if (!await chrome.permissions.contains({ origins: hostPatterns(binding.host) })) throw new Error('Site access is unavailable.');
    const liveTab = await chrome.tabs.get(tab.id);
    binding = current();
    if (!liveTab.pinned || liveTab.incognito || liveTab.windowId !== binding.windowId || hostname(liveTab.url) !== binding.host) throw new Error('The app pin changed.');
    return binding;
  }
  async function prune(document) {
    const ledger = env.state().linkRequests;
    for (const [key, record] of Object.entries(ledger)) {
      const binding = env.binding(record.tabId);
      if (!binding || binding.epoch !== record.bindingEpoch || (document && document.tabId === record.tabId && document.documentId !== record.documentId)) delete ledger[key];
      else if (env.now() - record.updatedAt > 600000) { delete record.destination; delete record.error; }
    }
  }
  async function handle(message, sender) {
    if (!senderValid(sender) || !message || !['AUTHORIZE', 'OPEN_LINK', 'GET_LINK_RESULT'].includes(message.type)) return refused();
    const binding = env.binding(sender.tab.id), epoch = binding?.epoch, revision = env.revision(sender.tab.id);
    if (!binding || (message.type === 'OPEN_LINK' && message.bindingEpoch !== epoch)) return refused();
    let record, key, destination, issuedHere = false;
    try {
      if (message.type !== 'AUTHORIZE') {
        if (typeof message.requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(message.requestId)) return refused('Invalid link request.');
        key = requestKey(sender, message.requestId);
        if (message.type === 'OPEN_LINK') {
          destination = typeof message.destination === 'string' && message.destination.length <= 8192 ? webURL(message.destination) : null;
          if (!destination || destination.hostname === binding.host) return refused('Unsupported link destination.');
          const fingerprint = await digest(destination.href);
          record = env.state().linkRequests[key];
          if (record && record.fingerprint !== fingerprint) return refused('This gesture already has a different destination.');
          await prune();
          if (!record) {
            if (Object.keys(env.state().linkRequests).length >= 1000) return refused('Link protection is at its session limit. Check your tabs; reopen the app document to continue.');
            record = { tabId: sender.tab.id, documentId: sender.documentId, bindingEpoch: epoch, requestId: message.requestId,
              fingerprint, destination: destination.href, state: 'rejected', updatedAt: env.now() };
            env.state().linkRequests[key] = record;
          }
        }
      }
      await verify(sender, epoch, revision);
      await prune({ tabId: sender.tab.id, documentId: sender.documentId });
      if (message.type === 'AUTHORIZE') { await env.save(); return { state: 'authorized', bindingEpoch: epoch, host: binding.host }; }
      record = env.state().linkRequests[key];
      if (message.type === 'GET_LINK_RESULT' || (record && record.state !== 'rejected')) {
        if (record?.state === 'issued') { record.state = 'unknown'; await env.save(); }
        return record ? result(record) : refused('Opening was not issued. You can retry this gesture.');
      }
      issuedHere = true; record.state = 'issued'; record.updatedAt = env.now(); await env.save();
      try { await verify(sender, epoch, revision); }
      catch (error) { record.state = 'rejected'; record.error = error.message; await env.save(); return refused(error.message); }
      // No awaited work between the final verified revision and browser issuance.
      try {
        const tab = await chrome.tabs.create({ windowId: binding.windowId, url: destination.href, pinned: false, active: true });
        if (!Number.isInteger(tab?.id)) throw new Error('Missing result');
        record.state = 'opened'; record.openedTabId = tab.id;
      } catch { record.state = 'unknown'; }
      record.updatedAt = env.now();
      try { await env.save(); } catch { record.state = 'unknown'; }
      return result(record);
    } catch (error) {
      if (record && (record.state === 'rejected' || (record.state === 'issued' && issuedHere))) { record.state = 'rejected'; record.error = error.message; try { await env.save(); } catch { /* No browser call was issued. */ } }
      return refused(error.message);
    }
  }
  return { handle, prune };
}
