import test from 'node:test';
import assert from 'node:assert/strict';
import { createScriptSync } from '../../extension/background/scripts.js';

test('dynamic scripts register only granted configured exact hosts; targeted injection is idempotent and revoked hosts unregister', async () => {
  const calls = []; let registered = [];
  const chrome = { scripting: {
    getRegisteredContentScripts: async () => structuredClone(registered),
    registerContentScripts: async scripts => { calls.push(['register', scripts]); registered = scripts; },
    updateContentScripts: async scripts => { calls.push(['update', scripts]); registered = scripts; },
    unregisterContentScripts: async options => { calls.push(['unregister', options]); registered = []; },
    executeScript: async options => { calls.push(['inject', options]); return []; },
  } };
  const sync = createScriptSync(chrome), access = new Map([['mail.google.com', true], ['docs.google.com', false]]);
  const apps = [{ host: 'mail.google.com' }, { host: 'docs.google.com' }];
  const targets = [{ tabId: 7, epoch: 2, host: 'mail.google.com', url: 'https://mail.google.com/inbox' }, { tabId: 8, epoch: 3, host: 'docs.google.com', url: 'https://docs.google.com/' }];
  await sync.sync(apps, access, targets); await sync.sync(apps, access, targets);
  assert.deepEqual(registered[0].matches, ['http://mail.google.com/*', 'https://mail.google.com/*']);
  assert.equal(registered[0].runAt, 'document_start'); assert.equal(registered[0].allFrames, false);
  assert.equal(calls.filter(c => c[0] === 'inject').length, 1);
  sync.invalidate(); await sync.sync(apps, access, targets); assert.equal(calls.filter(c => c[0] === 'inject').length, 2);
  access.set('mail.google.com', false); await sync.sync(apps, access, targets);
  assert.equal(registered.length, 0); assert.equal(calls.at(-1)[0], 'unregister');
});
