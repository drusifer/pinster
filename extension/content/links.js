(() => {
  if (window.top !== window) return;
  if (globalThis.__pinsterLinks) { globalThis.__pinsterLinks.refresh(); return; }
  const state = { authorization: null, version: 0, notice: null };
  globalThis.__pinsterLinks = state;
  async function send(message) {
    let timer;
    try {
      return await Promise.race([chrome.runtime.sendMessage(message), new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Worker response unavailable')), 2500);
      })]);
    } finally { clearTimeout(timer); }
  }
  async function authorize() {
    const version = ++state.version;
    try {
      const result = await send({ type: 'AUTHORIZE' });
      if (version === state.version) state.authorization = result?.state === 'authorized' && result.host === location.hostname ? result : null;
    } catch { if (version === state.version) state.authorization = null; }
    return state.authorization;
  }
  state.refresh = authorize;
  chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender.id === chrome.runtime.id && message?.type === 'PINSTER_INVALIDATE') { state.version++; state.authorization = null; }
  });
  window.addEventListener('pageshow', authorize);
  window.addEventListener('pagehide', () => { state.version++; state.authorization = null; });

  function node(tag, content) { const element = document.createElement(tag); if (content) element.textContent = content; return element; }
  function dismiss(anchor) { state.notice?.remove(); state.notice = null; if (anchor?.isConnected) anchor.focus(); }
  function recovery(request, result, anchor) {
    state.notice?.remove();
    const host = node('div'); host.dataset.pinsterRecovery = request.requestId;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = node('style', ':host{all:initial;position:fixed;bottom:18px;right:18px;z-index:2147483647;width:min(440px,calc(100vw - 36px));color-scheme:light dark}section{font:16px/1.5 system-ui,sans-serif;background:Canvas;color:CanvasText;border:2px solid GrayText;border-radius:8px;padding:16px;box-shadow:0 4px 24px #0005}button,input{font:inherit;max-width:100%;box-sizing:border-box;padding:7px;margin:6px 8px 2px 0}button{cursor:pointer}input{display:block;width:100%}:focus-visible{outline:3px solid Highlight;outline-offset:3px}p{margin:0 0 8px}');
    const panel = node('section'); panel.dataset.pinsterNotice = ''; panel.setAttribute('role', 'alert'); panel.setAttribute('aria-live', 'assertive');
    const retryable = result?.state === 'rejected';
    panel.append(node('p', retryable ? 'Link could not be opened.' : 'Opening could not be confirmed; check your tabs.'));
    panel.append(node('p', retryable ? (result.error || 'Check your app pin and site access, then retry.') : 'Pinster will not open this gesture again. You can copy the link or dismiss this notice.'));
    let first;
    if (retryable) {
      first = node('button', 'Retry'); first.type = 'button'; first.dataset.pinsterRetry = '';
      first.addEventListener('click', async event => {
        if (!event.isTrusted) return;
        first.disabled = true;
        const auth = await authorize();
        if (!auth) { recovery(request, { state: 'rejected', error: 'Check site access and restore the app pin before retrying.' }, anchor); return; }
        await open({ ...request, bindingEpoch: auth.bindingEpoch }, anchor);
      });
      panel.append(first);
    } else {
      const label = node('label', 'Link to copy'); label.htmlFor = 'pinster-copy-url';
      const field = node('input'); field.id = 'pinster-copy-url'; field.readOnly = true; field.value = request.destination;
      panel.append(label, field);
      first = node('button', 'Copy link'); first.type = 'button'; first.dataset.pinsterCopy = '';
      const copied = node('p'); copied.setAttribute('role', 'status'); copied.setAttribute('aria-live', 'polite');
      first.addEventListener('click', async event => {
        if (!event.isTrusted) return;
        try { await navigator.clipboard.writeText(request.destination); copied.textContent = 'Link copied.'; }
        catch { field.focus(); field.select(); copied.textContent = 'Link selected. Use your copy shortcut.'; }
      });
      panel.append(first, copied);
    }
    const close = node('button', 'Dismiss'); close.type = 'button'; close.dataset.pinsterDismiss = '';
    close.addEventListener('click', () => dismiss(anchor)); panel.append(close);
    shadow.append(style, panel); (document.body || document.documentElement).append(host); state.notice = host; first.focus();
  }

  async function open(request, anchor) {
    let result;
    try { result = await send({ type: 'OPEN_LINK', ...request }); }
    catch {
      // A missing reply says nothing about the browser side effect. Query the
      // same gesture; never generate a new ID or blindly repeat OPEN_LINK.
      try { result = await send({ type: 'GET_LINK_RESULT', requestId: request.requestId }); }
      catch { result = { state: 'unknown' }; }
    }
    if (result?.state === 'opened') {
      if (state.notice?.dataset.pinsterRecovery === request.requestId) { state.notice.remove(); state.notice = null; }
    } else recovery(request, result, anchor);
  }

  window.addEventListener('click', event => {
    const auth = state.authorization;
    if (!auth || auth.host !== location.hostname || !event.isTrusted || !event.cancelable || event.defaultPrevented
      || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const anchor = event.composedPath().find(element => element instanceof HTMLAnchorElement && element.hasAttribute('href'));
    if (!anchor || anchor.hasAttribute('download')) return;
    const target = (anchor.getAttribute('target') ?? document.querySelector('base[target]')?.getAttribute('target') ?? '').toLowerCase();
    if (!['', '_self', '_blank'].includes(target)) return;
    let destination;
    try { destination = new URL(anchor.href, document.baseURI); } catch { return; }
    if (!['http:', 'https:'].includes(destination.protocol) || destination.hostname === auth.host) return;
    event.preventDefault(); event.stopImmediatePropagation();
    open({ requestId: crypto.randomUUID(), destination: destination.href, bindingEpoch: auth.bindingEpoch }, anchor);
  }, true);
  authorize();
})();
