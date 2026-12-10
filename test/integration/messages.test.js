import test from 'node:test';
import assert from 'node:assert/strict';
import { handleUI } from '../../extension/background/messages.js';

test('only packaged options page commands may configure/restore; invalid input and excluded windows reject', async () => {
  const calls = [];
  const chrome = {
    runtime: { id: 'our-id', getURL: path => `chrome-extension://our-id/${path}` },
    windows: { getAll: async () => [{ id: 3, type: 'normal' }, { id: 4, type: 'popup' }, { id: 5, type: 'normal', incognito: true }] },
    bookmarks: { get: async id => [{ id, ...(id === 'bookmark' ? { url: 'https://app.test/' } : {}) }] },
  };
  const controller = { dispatch: async (...args) => { calls.push(args); return { windows: [] }; }, status: async () => ({ windows: [] }) };
  const sender = { id: 'our-id', url: 'chrome-extension://our-id/ui/options.html?window=3' };
  for (const bad of [
    null, {},
    { type: 'RESTORE', scope: 'anything' },
    { type: 'RESTORE', scope: 'this', windowId: 3 },
    { type: 'RESTORE', scope: 'all' },
    { type: 'SET_PRIMARY_WINDOW' },
    { type: 'SET_PRIMARY_WINDOW', windowId: '3' },
    { type: 'SET_PRIMARY_WINDOW', windowId: 4 },
    { type: 'SET_PRIMARY_WINDOW', windowId: 5 },
    { type: 'SET_PRIMARY_WINDOW', windowId: 99 },
    { type: 'SELECT_FOLDER', folderId: 'bookmark' },
    { type: 'SELECT_FOLDER', folderId: {} },
    { type: 'OPEN_LINK' },
  ]) {
    await assert.rejects(handleUI(bad, sender, chrome, controller));
  }
  for (const badSender of [{ id: 'other', url: sender.url }, { id: 'our-id', url: 'https://app.test/' }, { id: 'our-id', url: sender.url, frameId: 0, tab: { id: 8, url: 'https://app.test/' } }]) {
    if (badSender.url === sender.url && badSender.id === 'our-id') badSender.url = 'https://app.test/';
    await assert.rejects(handleUI({ type: 'SELECT_FOLDER', folderId: 'folder' }, badSender, chrome, controller));
  }
  assert.equal(calls.length, 0);
  await handleUI({ type: 'RESTORE' }, sender, chrome, controller);
  assert.deepEqual(calls[0], ['RESTORE', { scope: 'primary' }]);
  await handleUI({ type: 'RESTORE', scope: 'primary' }, sender, chrome, controller);
  assert.deepEqual(calls[1], ['RESTORE', { scope: 'primary' }]);
  await handleUI({ type: 'SET_PRIMARY_WINDOW', windowId: 3 }, sender, chrome, controller);
  assert.deepEqual(calls[2], ['SET_PRIMARY_WINDOW', { windowId: 3 }]);
  await handleUI({ type: 'SELECT_FOLDER', folderId: 'folder' }, sender, chrome, controller);
  assert.deepEqual(calls[3], ['SELECT_FOLDER', { folderId: 'folder' }]);
});
