import { webURL } from './policy.js';

export function readApps(children) {
  const apps = [], exclusions = [], seen = new Set();
  for (const child of children) {
    const url = child.url ? webURL(child.url) : null;
    const reason = !child.url ? 'Nested folder' : !url ? 'Unsupported URL' : seen.has(url.href) ? 'Duplicate URL' : null;
    if (reason) { exclusions.push({ id: child.id, title: child.title || child.url || 'Untitled', reason }); continue; }
    seen.add(url.href);
    apps.push({ id: child.id, key: JSON.stringify([child.id, url.href]), title: child.title || url.hostname, url: url.href, host: url.hostname });
  }
  return { apps, exclusions };
}
