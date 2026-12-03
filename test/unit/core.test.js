import test from 'node:test';
import assert from 'node:assert/strict';
import { readApps } from '../../extension/core/apps.js';
import { matchPins } from '../../extension/core/matching.js';
import { hostname, hostPatterns } from '../../extension/core/policy.js';

test('direct HTTP entries preserve folder order, serialize URLs and disclose exclusions', () => {
  const { apps, exclusions } = readApps([
    { id: 'a', title: '<App>', url: 'https://EXAMPLE.com' },
    { id: 'folder', title: 'Nested', children: [{ url: 'https://nested.test' }] },
    { id: 'bad', url: 'javascript:alert(1)' },
    { id: 'dup', url: 'https://example.com/' },
    { id: 'b', url: 'http://example.com/path?q=x#y' },
  ]);
  assert.deepEqual(apps.map(a => [a.id, a.url, a.host]), [
    ['a', 'https://example.com/', 'example.com'], ['b', 'http://example.com/path?q=x#y', 'example.com'],
  ]);
  assert.deepEqual(exclusions.map(e => e.reason), ['Nested folder', 'Unsupported URL', 'Duplicate URL']);
  assert.notEqual(readApps([{ id: 'a', url: 'https://example.com/new' }]).apps[0].key, apps[0].key);
  assert.equal(apps[0].title, '<App>');
});

test('exact URLs reserve first across all definitions, then leftmost unused exact host', () => {
  const { apps } = readApps([{ id: 'a', url: 'https://app.test/a' }, { id: 'b', url: 'https://app.test/b' }, { id: 'c', url: 'https://app.test/c' }]);
  const pins = [
    { id: 1, index: 0, pinned: true, url: 'https://app.test/b' },
    { id: 2, index: 1, pinned: true, url: 'https://app.test/account' },
    { id: 3, index: 2, pinned: true, url: 'https://app.test/a' },
    { id: 4, index: 3, pinned: false, url: 'https://app.test/c' },
    { id: 5, index: 4, pinned: true, url: 'https://sub.app.test/c' },
    { id: 6, index: 5, pinned: true, url: 'https://app.test/surplus' },
  ];
  const before = structuredClone(pins);
  assert.deepEqual([...matchPins(apps, pins)].map(([key, tab]) => [key, tab.id]), [[apps[0].key, 3], [apps[1].key, 1], [apps[2].key, 2]]);
  assert.deepEqual(pins, before);
  assert.equal(matchPins(apps, pins, new Set([3])).get(apps[0].key).id, 2);
});

test('host policy compares parsed exact hostname and requests exact site-wide hosts', () => {
  assert.equal(hostname('https://MAIL.google.com:443/inbox'), 'mail.google.com');
  assert.notEqual(hostname('https://docs.google.com'), hostname('https://mail.google.com'));
  assert.equal(hostname('javascript:alert(1)'), null);
  assert.equal(hostname('broken'), null);
  assert.equal(hostname('https://*.example.com/'), null, 'wildcard-looking URLs must not broaden optional host requests');
  assert.deepEqual(hostPatterns('mail.google.com'), ['http://mail.google.com/*', 'https://mail.google.com/*']);
});
