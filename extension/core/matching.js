import { hostname, webURL } from './policy.js';

export function matchPins(apps, tabs, reserved = new Set()) {
  const candidates = tabs.filter(tab => tab.pinned && !reserved.has(tab.id)).sort((a, b) => a.index - b.index);
  const result = new Map(), used = new Set(reserved);
  for (const exact of [true, false]) {
    for (const app of apps) {
      if (result.has(app.key)) continue;
      const tab = candidates.find(candidate => !used.has(candidate.id) && (exact
        ? webURL(candidate.url)?.href === app.url : hostname(candidate.url) === app.host));
      if (tab) { result.set(app.key, tab); used.add(tab.id); }
    }
  }
  // Return folder order, independent of which matching pass selected each tab.
  return new Map(apps.filter(app => result.has(app.key)).map(app => [app.key, result.get(app.key)]));
}
