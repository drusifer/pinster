export function emptySession() {
  return { schemaVersion: 1, epoch: 0, primaryWindowId: null, bindings: {}, suppressions: {}, startupObservation: {}, mutations: {}, linkRequests: {}, navigation: {}, recoveries: {}, latches: {}, started: {}, swept: {} };
}

export async function loadState(chrome) {
  const [local, session] = await Promise.all([chrome.storage.local.get(null), chrome.storage.session.get('pinsterState')]);
  const saved = session.pinsterState;
  const valid = saved?.schemaVersion === 1 && ['bindings', 'suppressions', 'startupObservation', 'mutations', 'linkRequests'].every(key => saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key]));
  const state = valid ? saved : emptySession();
  state.primaryWindowId = Number.isInteger(state.primaryWindowId) ? state.primaryWindowId : null;
  for (const key of ['navigation', 'recoveries', 'latches', 'started', 'swept']) if (!state[key] || typeof state[key] !== 'object' || Array.isArray(state[key])) state[key] = {};
  for (const mutation of Object.values(state.mutations)) if (mutation.state === 'issued') mutation.state = 'unknown';
  return { folderId: typeof local.folderId === 'string' ? local.folderId : null, state };
}

export function bindingKey(windowId, definitionKey) { return JSON.stringify([windowId, definitionKey]); }
