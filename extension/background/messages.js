export async function handleUI(message, sender, chrome, controller) {
  let source;
  try { source = new URL(sender.url); } catch { throw new Error('Untrusted sender'); }
  const options = new URL(chrome.runtime.getURL('ui/options.html'));
  if (sender.id !== chrome.runtime.id || source.protocol !== options.protocol || source.host !== options.host || source.pathname !== options.pathname) throw new Error('Untrusted sender');
  if (!message || typeof message !== 'object') throw new Error('Invalid command');
  if (message.type === 'GET_STATUS') return controller.status();
  if (message.type === 'SELECT_FOLDER') {
    if (typeof message.folderId !== 'string' || !message.folderId || message.folderId.length > 128) throw new Error('Choose a folder');
    const [folder] = await chrome.bookmarks.get(message.folderId);
    if (!folder || folder.url) throw new Error('Choose a folder');
    return controller.dispatch('SELECT_FOLDER', { folderId: message.folderId });
  }
  if (message.type === 'SET_PRIMARY_WINDOW') {
    if (!Number.isInteger(message.windowId)) throw new Error('Choose a normal window');
    const windows = await chrome.windows.getAll();
    if (!windows.some(w => w.id === message.windowId && w.type === 'normal' && !w.incognito)) throw new Error('That normal window is no longer open');
    return controller.dispatch('SET_PRIMARY_WINDOW', { windowId: message.windowId });
  }
  if (message.type === 'RESTORE') {
    if (message.scope !== undefined && message.scope !== 'primary') throw new Error('Invalid Restore scope');
    return controller.dispatch('RESTORE', { scope: 'primary' });
  }
  throw new Error('Unknown command');
}
