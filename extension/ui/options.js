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
  element('configuration').textContent = status.configurationError || (status.folderId ? `Source: ${status.folderTitle || 'Selected folder'}` : 'Choose a folder to start.');
  if (status.folderId && !element('folder').value) element('folder').value = status.folderId;
  const windows = status.windows, entries = windows.flatMap(win => win.apps);
  const available = entries.filter(app => app.state === 'available').length;
  const waiting = entries.filter(app => app.state === 'waiting-access').length;
  element('summary').textContent = !status.folderId ? 'Setup is waiting for a bookmark folder.'
    : status.configurationError ? 'Setup paused. Select another folder.'
    : `${available} of ${entries.length} apps available across ${windows.length} normal window${windows.length === 1 ? '' : 's'}.${waiting ? ` Waiting for site access for ${waiting} app${waiting === 1 ? '' : 's'}.` : ''}${entries.some(app => app.state === 'observing') ? ' Waiting for restored tabs to settle.' : ''}${entries.some(app => app.state === 'suppressed') ? ' Some apps are suppressed until startup or Restore.' : ''}${entries.some(app => app.state === 'uncertain') ? ' Some openings could not be confirmed; check your tabs.' : ''}`;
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
    list.append(text('h3', `Window ${win.id}${win.id === sourceWindow ? ' — this window' : ''}`));
    const ul = document.createElement('ul');
    for (const app of win.apps) {
      const labels = { available: 'Available', suppressed: 'Suppressed until startup or Restore', 'waiting-access': 'Waiting for site access', uncertain: 'Opening could not be confirmed — check your tabs', observing: 'Waiting for restored tabs', missing: 'Missing — use Restore' };
      ul.append(text('li', `${app.title} (${app.host}): ${labels[app.state]}${app.reused ? '. Reused an existing pin; account identity is unknown' : ''}${app.state === 'available' && !app.access ? '. Site access unavailable; current binding retained' : ''}${app.offHost ? '. Currently away from the app hostname; page preserved' : ''}`));
    }
    list.append(ul);
  }
  element('apps').replaceChildren(list);
  if (activeHost) [...element('apps').querySelectorAll('button')].find(button => button.dataset.host === activeHost)?.focus();
  element('exclusions').replaceChildren(...status.exclusions.map(item => text('li', `${item.title}: ${item.reason}`)));
  if (!status.exclusions.length) element('exclusions').append(text('li', 'No excluded entries.'));
  const validWindow = windows.some(win => win.id === sourceWindow);
  element('restore-this').disabled = !validWindow || !status.folderId || Boolean(status.configurationError);
  element('restore-all').disabled = !status.folderId || Boolean(status.configurationError);
  element('window-label').textContent = validWindow ? `“This window” means normal window ${sourceWindow}, where Pinster was opened.` : 'The source window is unavailable. Use Restore all windows or reopen Pinster from a normal window.';
}

element('setup').addEventListener('submit', event => {
  event.preventDefault(); element('feedback').textContent = '';
  command({ type: 'SELECT_FOLDER', folderId: element('folder').value }).catch(showError);
});
element('restore-this').addEventListener('click', () => command({ type: 'RESTORE', scope: 'this', windowId: sourceWindow }).catch(showError));
element('restore-all').addEventListener('click', () => command({ type: 'RESTORE', scope: 'all' }).catch(showError));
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
