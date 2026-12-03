import test from 'node:test';
import assert from 'node:assert/strict';
import { createLinkHandler } from '../../extension/background/links.js';

function fixture() {
  const state = { linkRequests: {} }, calls = [], saved = [];
  let revision = 0, grant = true, time = 0;
  let binding = { tabId: 7, windowId: 2, epoch: 3, definitionKey: 'app', host: 'mail.google.com' };
  let tab = { id: 7, windowId: 2, pinned: true, url: 'https://mail.google.com/inbox' }, documentId = 'document-one';
  const chrome = {
    runtime: { id: 'extension' },
    tabs: { get: async () => structuredClone(tab), create: async options => { calls.push(options); return { id: 90 }; } },
    windows: { getAll: async () => [{ id: 2, type: 'normal', incognito: false }] },
    permissions: { contains: async () => grant },
    scripting: { executeScript: async () => [{ frameId: 0, documentId, result: tab.url }] },
  };
  const env = { state: () => state, binding: id => id === 7 ? binding : null, revision: () => revision, now: () => time, save: async () => { saved.push(structuredClone(state)); } };
  const sender = { id: 'extension', tab: { id: 7 }, frameId: 0, documentId: 'document-one' };
  const open = { type: 'OPEN_LINK', requestId: 'gesture-123', destination: 'https://docs.google.com/doc', bindingEpoch: 3 };
  return { chrome, env, state, calls, saved, sender, open, make: () => createLinkHandler(chrome, env), invalidate: () => { revision++; }, revoke: () => { grant = false; }, grant: () => { grant = true; }, release: () => { binding = null; }, epoch: () => { binding.epoch++; }, replace: () => { documentId = 'document-two'; }, offHost: () => { tab.url = 'https://login.google.com/'; }, returnHost: () => { tab.url = 'https://mail.google.com/inbox'; }, setTime: value => { time = value; } };
}

test('current Chrome sender, live pin, exact hostname, grant and probe authorize; page identities cannot substitute', async () => {
  const f = fixture(), links = f.make();
  assert.deepEqual(await links.handle({ type: 'AUTHORIZE' }, f.sender), { state: 'authorized', bindingEpoch: 3, host: 'mail.google.com' });
  for (const sender of [{ ...f.sender, id: 'other' }, { ...f.sender, frameId: 1 }, { ...f.sender, documentId: '' }, { ...f.sender, tab: undefined }, { ...f.sender, documentId: 'old-document' }, { ...f.sender, documentLifecycle: 'prerender' }]) {
    assert.equal((await links.handle(f.open, sender)).state, 'rejected');
  }
  for (const message of [{ ...f.open, bindingEpoch: 99 }, { ...f.open, destination: 'javascript:alert(1)' }, { ...f.open, destination: 'https://mail.google.com/same' }, { ...f.open, requestId: {} }, { type: 'FAKE', tabId: 7 }]) assert.equal((await links.handle(message, f.sender)).state, 'rejected');
  f.offHost(); assert.equal((await links.handle(f.open, f.sender)).state, 'rejected'); f.returnHost();
  f.revoke(); assert.equal((await links.handle(f.open, f.sender)).state, 'rejected');
  assert.equal(f.calls.length, 0);
});

test('one gesture persists issuance before create and caches success/replay/lookup without a second tab', async () => {
  const f = fixture(), links = f.make();
  f.chrome.tabs.create = async options => { assert.equal(Object.values(f.saved.at(-1).linkRequests)[0].state, 'issued'); f.calls.push(options); return { id: 90 }; };
  assert.deepEqual(await links.handle(f.open, f.sender), { state: 'opened', tabId: 90 });
  await links.prune();
  assert.deepEqual(await links.handle(f.open, f.sender), { state: 'opened', tabId: 90 });
  assert.deepEqual(await links.handle({ type: 'GET_LINK_RESULT', requestId: f.open.requestId }, f.sender), { state: 'opened', tabId: 90 });
  assert.equal((await links.handle({ ...f.open, destination: 'https://evil.test/changed' }, f.sender)).state, 'rejected');
  assert.deepEqual(f.calls, [{ windowId: 2, url: 'https://docs.google.com/doc', pinned: false, active: true }]);
});

test('revocation/release/document replacement/probe invalidation interleavings forbid creation', async () => {
  for (const change of ['revoke', 'release', 'replace', 'epoch', 'invalidate']) {
    const f = fixture(); const probe = f.chrome.scripting.executeScript;
    f.chrome.scripting.executeScript = async args => { const value = await probe(args); f[change](); return change === 'replace' ? probe(args) : value; };
    assert.equal((await f.make().handle(f.open, f.sender)).state, 'rejected', change);
    assert.equal(f.calls.length, 0, change);
  }
});

test('invalidation during persisted issuance is pre-issue refusal and same ID can retry safely', async () => {
  const f = fixture(), links = f.make(); const save = f.env.save; let first = true;
  f.env.save = async () => { await save(); if (first && Object.values(f.state.linkRequests).some(r => r.state === 'issued')) { first = false; f.invalidate(); } };
  assert.equal((await links.handle(f.open, f.sender)).state, 'rejected'); assert.equal(f.calls.length, 0);
  assert.equal((await links.handle(f.open, f.sender)).state, 'opened'); assert.equal(f.calls.length, 1);
});

test('post-issuance errors and issued worker restart become unknown and never replay', async () => {
  const f = fixture(); let links = f.make();
  f.chrome.tabs.create = async options => { f.calls.push(options); throw new Error('Response lost after issuance'); };
  assert.equal((await links.handle(f.open, f.sender)).state, 'unknown');
  links = f.make(); assert.equal((await links.handle(f.open, f.sender)).state, 'unknown');
  Object.values(f.state.linkRequests)[0].state = 'issued';
  links = f.make(); assert.equal((await links.handle(f.open, f.sender)).state, 'unknown');
  assert.equal(f.calls.length, 1);
});

test('revoked replay of saved issued intent cannot turn it into a retryable refusal', async () => {
  const f = fixture(), links = f.make(); await links.handle(f.open, f.sender);
  Object.values(f.state.linkRequests)[0].state = 'issued';
  f.revoke(); await links.handle(f.open, f.sender); f.grant();
  assert.equal((await f.make().handle(f.open, f.sender)).state, 'unknown');
  assert.equal(f.calls.length, 1);
});

test('pre-issuance grant refusal permits same-ID retry; replaced/released sender cannot retrieve old results', async () => {
  const f = fixture(), links = f.make(); f.revoke();
  assert.equal((await links.handle(f.open, f.sender)).state, 'rejected'); f.grant();
  assert.equal((await links.handle(f.open, f.sender)).state, 'opened'); f.replace();
  assert.equal((await links.handle({ type: 'GET_LINK_RESULT', requestId: f.open.requestId }, f.sender)).state, 'rejected');
  assert.equal(f.calls.length, 1);
});

test('ten-minute pruning retains live-document tombstones and cap refuses extra gestures without evicting replay safety', async () => {
  const f = fixture(), links = f.make(); await links.handle(f.open, f.sender);
  f.setTime(600001); await links.prune();
  assert.equal(Object.values(f.state.linkRequests)[0].destination, undefined);
  assert.equal((await links.handle(f.open, f.sender)).state, 'opened'); assert.equal(f.calls.length, 1);
  const record = structuredClone(Object.values(f.state.linkRequests)[0]);
  for (let i = 1; i < 1000; i++) f.state.linkRequests[`filler${i}`] = { ...record, requestId: `filler${i}` };
  assert.equal((await links.handle({ ...f.open, requestId: 'over-cap' }, f.sender)).state, 'rejected');
  assert.equal(Object.keys(f.state.linkRequests).length, 1000); assert.equal(f.calls.length, 1);
  f.release(); await links.prune(); assert.equal(Object.keys(f.state.linkRequests).length, 0);
});
