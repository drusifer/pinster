import { createController } from './reconcile.js';
import { handleUI } from './messages.js';

let timer;
const controller = createController(chrome, { schedule(delay) {
  clearTimeout(timer);
  if (delay !== null) timer = setTimeout(() => run('TIMER'), Math.max(0, delay));
} });
// Local settings must not be readable by future content scripts.
const ready = Promise.all([
  chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
  chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
]);
const publish = status => chrome.runtime.sendMessage({ type: 'PINSTER_STATUS', status }).catch(() => {});
async function run(event, detail) {
  controller.invalidate(event, detail);
  try { await ready; const status = await controller.dispatch(event, detail); await publish(status); }
  catch { await chrome.runtime.sendMessage({ type: 'PINSTER_ERROR', error: 'Pinster could not check your tabs. Refresh status or use Restore after checking your tabs.' }).catch(() => {}); }
}

// Register synchronously at module evaluation, before hydration/API awaits.
chrome.runtime.onStartup.addListener(() => run('STARTUP'));
chrome.runtime.onInstalled.addListener(() => run('BOOT'));
chrome.windows.onCreated.addListener(win => run('WINDOW_CREATED', { windowId: win.id }));
chrome.windows.onRemoved.addListener(windowId => run('WINDOW_REMOVED', { windowId }));
chrome.tabs.onCreated.addListener(tab => run('TAB_ACTIVITY', { windowId: tab.windowId }));
chrome.tabs.onRemoved.addListener((tabId, info) => run('TAB_REMOVED', { tabId, windowId: info.windowId, isWindowClosing: info.isWindowClosing }));
chrome.tabs.onDetached.addListener((tabId, info) => run('TAB_DETACHED', { tabId, windowId: info.oldWindowId }));
chrome.tabs.onAttached.addListener((_tabId, info) => run('TAB_ACTIVITY', { windowId: info.newWindowId }));
chrome.tabs.onMoved.addListener((_tabId, info) => run('TABS', { windowId: info.windowId }));
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if ('url' in change || 'pinned' in change || change.status === 'loading') run('TAB_UPDATED', { tabId, change, tab });
});
chrome.tabs.onReplaced.addListener((newId, oldId) => run('TAB_REPLACED', { newId, oldId }));
chrome.permissions.onAdded.addListener(() => run('PERMISSIONS'));
chrome.permissions.onRemoved.addListener(() => run('PERMISSIONS'));
chrome.bookmarks.onCreated.addListener((id, node) => run('BOOKMARKS', { id, parentId: node.parentId }));
chrome.bookmarks.onRemoved.addListener((id, info) => run('BOOKMARKS', { id, parentId: info.parentId }));
chrome.bookmarks.onMoved.addListener((id, info) => run('BOOKMARKS', { id, parentId: info.parentId, oldParentId: info.oldParentId }));
chrome.bookmarks.onChildrenReordered.addListener(id => run('BOOKMARKS', { id }));
chrome.bookmarks.onChanged.addListener(id => {
  chrome.bookmarks.get(id).then(([node]) => run('BOOKMARKS', { id, parentId: node?.parentId })).catch(() => run('BOOKMARKS', { id }));
});
chrome.action.onClicked.addListener(async tab => {
  if (tab.incognito) return;
  const windows = await chrome.windows.getAll();
  if (!windows.some(win => win.id === tab.windowId && win.type === 'normal' && !win.incognito)) return;
  await chrome.tabs.create({ windowId: tab.windowId, url: `${chrome.runtime.getURL('ui/options.html')}?window=${tab.windowId}`, active: true });
});
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Status broadcasts originate here and have no UI response contract.
  if (message?.type === 'PINSTER_STATUS' || message?.type === 'PINSTER_ERROR') return false;
  if (['AUTHORIZE', 'OPEN_LINK', 'GET_LINK_RESULT'].includes(message?.type)) {
    ready.then(() => controller.content(message, sender)).then(respond).catch(() => respond({ state: 'rejected', retry: true, error: 'Link protection is unavailable. Check your app pin and site access.' }));
    return true;
  }
  ready.then(() => handleUI(message, sender, chrome, controller)).then(status => {
    respond({ ok: true, status });
    if (message.type !== 'GET_STATUS') publish(status);
  }).catch(() => respond({ ok: false, error: 'The request could not be completed. Select a valid folder or normal window, then refresh status.' }));
  return true;
});
run('BOOT');
