import { hostPatterns, hostname } from '../core/policy.js';

const id = 'pinster-app-links';
export function createScriptSync(chrome) {
  const injected = new Map();
  async function sync(apps, access, targets) {
    const matches = [...new Set(apps.filter(app => access.get(app.host)).flatMap(app => hostPatterns(app.host)))].sort();
    const current = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
    if (!matches.length) {
      if (current.length) await chrome.scripting.unregisterContentScripts({ ids: [id] });
      injected.clear(); return;
    }
    const registration = { id, matches, js: ['content/links.js'], runAt: 'document_start', allFrames: false, persistAcrossSessions: true };
    if (!current.length) await chrome.scripting.registerContentScripts([registration]);
    else if (JSON.stringify([...current[0].matches].sort()) !== JSON.stringify(matches)) await chrome.scripting.updateContentScripts([registration]);
    const eligible = targets.filter(target => access.get(target.host) && hostname(target.url) === target.host);
    for (const tabId of injected.keys()) if (!eligible.some(target => target.tabId === tabId)) injected.delete(tabId);
    for (const target of eligible) {
      const version = JSON.stringify([target.epoch, target.url]);
      if (injected.get(target.tabId) === version) continue;
      try {
        await chrome.scripting.executeScript({ target: { tabId: target.tabId, frameIds: [0] }, files: ['content/links.js'], injectImmediately: true });
        injected.set(target.tabId, version);
      } catch { /* Navigation/revocation may race injection; future events retry. */ }
    }
  }
  return { sync, invalidate: tabId => tabId === undefined ? injected.clear() : injected.delete(tabId) };
}
