import { hostPatterns } from '../core/policy.js';

const element = id => document.getElementById(id);
let sourceWindow = null, latest;
function text(tag, content) { const node = document.createElement(tag); node.textContent = content; return node; }
async function command(message) {
  const result = await chrome.runtime.sendMessage(message);
  if (!result?.ok) throw new Error(result?.error || 'Status is unavailable. Try Refresh status.');
  render(result.status);
  return result.status;
}
function showError(error) { element('feedback').textContent = error.message || 'The request could not be completed. Refresh status.'; }

async function folders() {
  const selected = latest?.folderId || element('folder').value;
  const options = [new Option('Choose a folder', '')];
  function walk(nodes, parent = '') {
    for (const node of nodes) if (!node.url) {
      const label = node.title ? (parent ? `${parent} / ${node.title}` : node.title) : parent;
      if (node.id !== '0') options.push(new Option(label || 'Untitled folder', node.id));
      walk(node.children || [], label);
    }
  }
  walk(await chrome.bookmarks.getTree());
  element('folder').replaceChildren(...options); element('folder').value = selected || '';
}

function render(status) {
  latest = status;
  const activeHost = document.activeElement?.dataset.host;
  const focusSetPrimary = document.activeElement === element('set-primary');
  element('configuration').textContent = status.configurationError || (status.folderId ? `Source: ${status.folderTitle || 'Selected folder'}` : 'Choose a folder to start.');
  if (status.folderId && !element('folder').value) element('folder').value = status.folderId;
  const windows = status.windows, entries = windows.flatMap(win => win.apps);
  const available = entries.filter(app => app.state === 'available').length;
  const waiting = entries.filter(app => app.state === 'waiting-access').length;
  element('summary').textContent = !status.folderId ? 'Setup is waiting for a bookmark folder.'
    : status.configurationError ? 'Setup paused. Select another folder.'
    : !windows.length ? 'No primary normal window is open.'
    : `${available} of ${entries.length} apps available in the primary window.${waiting ? ` Waiting for site access for ${waiting} app${waiting === 1 ? '' : 's'}.` : ''}${entries.some(app => app.state === 'observing') ? ' Waiting for restored tabs to settle.' : ''}${entries.some(app => app.state === 'suppressed') ? ' Some apps are suppressed until startup or Restore.' : ''}${entries.some(app => app.state === 'uncertain') ? ' Some openings could not be confirmed; check your tabs.' : ''}`;
  if (status.error) element('feedback').textContent = status.error;
  const list = document.createDocumentFragment();
  for (const host of new Set(status.apps.map(app => app.host))) {
    const related = entries.filter(app => app.host === host);
    if (related.length && !related[0].access) {
      const row = text('p', `Waiting for site access: ${host} `);
      const button = text('button', `Enable access to ${host}`); button.type = 'button'; button.dataset.host = host;
      button.addEventListener('click', () => {
        // Must call request directly in this user gesture, before any awaited work.
        chrome.permissions.request({ origins: hostPatterns(host) }).then(granted => {
          element('feedback').textContent = granted ? `Access enabled for ${host}.` : `Access was not enabled for ${host}. Existing tabs are unchanged.`;
          return command({ type: 'GET_STATUS' });
        }).catch(showError);
      });
      row.append(button); list.append(row);
    }
  }
  for (const win of windows) {
    list.append(text('h3', `Primary window (${win.id})${win.id === sourceWindow ? ' — this window' : ''}`));
    const ul = document.createElement('ul');
    for (const app of win.apps) {
      const labels = { available: 'Available', suppressed: 'Suppressed until startup or Restore', 'waiting-access': 'Waiting for site access', uncertain: 'Opening could not be confirmed — check your tabs', observing: 'Waiting for restored tabs', missing: 'Missing — use Restore' };
      ul.append(text('li', `${app.title} (${app.host}): ${labels[app.state]}${app.reused ? '. Reused an existing pin; account identity is unknown' : ''}${app.state === 'available' && !app.access ? '. Site access unavailable; current binding retained' : ''}${app.offHost ? '. Currently away from the app hostname' : ''}`));
    }
    list.append(ul);
  }
  element('apps').replaceChildren(list);
  if (activeHost) [...element('apps').querySelectorAll('button')].find(button => button.dataset.host === activeHost)?.focus();
  element('exclusions').replaceChildren(...status.exclusions.map(item => text('li', `${item.title}: ${item.reason}`)));
  if (!status.exclusions.length) element('exclusions').append(text('li', 'No excluded entries.'));
  const primaryId = status.primaryWindowId ?? windows[0]?.id ?? null;
  const normalIds = Array.isArray(status.normalWindowIds) ? status.normalWindowIds : windows.map(win => win.id);
  const sourceIsNormal = Number.isInteger(sourceWindow) && normalIds.includes(sourceWindow);
  const sourceIsPrimary = sourceIsNormal && primaryId === sourceWindow;
  const hasFolder = Boolean(status.folderId) && !status.configurationError;
  element('restore').disabled = !hasFolder || primaryId === null;
  const canSetPrimary = sourceIsNormal && !sourceIsPrimary;
  element('set-primary').hidden = !canSetPrimary;
  element('set-primary').disabled = !canSetPrimary;
  if (focusSetPrimary && !canSetPrimary) (element('restore').disabled ? element('refresh') : element('restore')).focus();
  element('window-label').textContent = primaryId === null
    ? 'No normal Chrome window is available to act as the primary window.'
    : sourceIsPrimary
      ? `Primary window: window ${primaryId} (this window).`
      : sourceIsNormal
        ? `Primary window: window ${primaryId}. You opened Pinster from normal window ${sourceWindow}.`
        : `Primary window: window ${primaryId}. Reopen Pinster from a normal window to switch the primary window.`;
}

element('setup').addEventListener('submit', event => {
  event.preventDefault(); element('feedback').textContent = '';
  command({ type: 'SELECT_FOLDER', folderId: element('folder').value }).catch(showError);
});
element('restore').addEventListener('click', () => command({ type: 'RESTORE', scope: 'primary' }).catch(showError));
element('set-primary').addEventListener('click', () => {
  element('feedback').textContent = '';
  const focusSetPrimary = document.activeElement === element('set-primary');
  command({ type: 'SET_PRIMARY_WINDOW', windowId: sourceWindow }).then(status => {
    if (!status.error && Number.isInteger(status.primaryWindowId)) {
      element('feedback').textContent = `Primary window set to window ${status.primaryWindowId}.`;
    }
    if (focusSetPrimary && document.activeElement === document.body && (element('set-primary').hidden || element('set-primary').disabled)) {
      (element('restore').disabled ? element('refresh') : element('restore')).focus();
    }
  }).catch(showError);
});
element('refresh').addEventListener('click', () => { element('feedback').textContent = ''; command({ type: 'GET_STATUS' }).then(folders).catch(showError); });
chrome.runtime.onMessage.addListener((message, sender) => {
  if (sender.id !== chrome.runtime.id) return;
  if (message.type === 'PINSTER_STATUS') render(message.status);
  if (message.type === 'PINSTER_ERROR') element('feedback').textContent = message.error;
});
async function start() {
  const current = await chrome.tabs.getCurrent();
  const requested = Number(new URL(location.href).searchParams.get('window'));
  sourceWindow = requested > 0 && Number.isInteger(requested) ? requested : current?.windowId;
  await command({ type: 'GET_STATUS' }); await folders();
}
start().catch(showError);
