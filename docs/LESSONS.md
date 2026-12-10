# Engineering Lessons

## [2026-12-04] Restore to a known URL, not with a relative history step

> **Tags:** #chrome-extension #recovery #history #Neo #Trin

### Context
Use when an extension must return a tab to an earlier page after a navigation it did not control. Pinster 0.1.1 chose `tabs.goBack` for explicit bookmark departures because a controlled fixture kept the page draft. 0.1.2 reused it for the periodic sweep.

### Observation and Cause
Trin's real CFT158 probe: after a form sign-in, an idle app page that navigated by script was recovered with `goBack`, which landed on the old sign-in page (3/3 pins). The record was cancelled because that document did not match, and the latch kept the pin there. A destination that navigated again before `goBack` also left the pin off-host. Confirmed: `goBack` has no target the extension chooses, and `resume()` cancels on any other document before falling back. Interpretation, not verified here: Chrome skips history entries left without a user gesture, which is the usual state for departures the sweep handles.

### Rule
Do not reuse a history-based restore for a new class of departure without a real-browser test of that class. Prefer loading a recorded URL, and judge success by where the tab ends up (on the app host), not by the identity of the document it left. If `goBack` is kept for in-memory state, any landing off-host must fall back to the recorded URL.

### Evidence and Scope
- **References:** `extension/background/recovery.js` (`resume()`, `restore()`), `test/integration/recovery.test.js`, `test/browser/recovery.browser.test.js`, `docs/DECISIONS.md` (ADR-0005), `docs/ARCH.md` (§10), `agents/trin/state.md` (iteration 2 failure), `agents/trin/0.1.2-qa.md` (iteration 4 PASS), `agents/morpheus/bookmark-decision.md` (historical Back rationale).
- **Applies when:** recovering or redirecting a tab after a committed navigation. (Owner approved replacing `tabs.goBack` with `tabs.update` to the recorded app URL; shipped and independently verified in 0.1.2.)

## [2026-12-04] A loaded URL can still be overtaken by the page it replaces

> **Tags:** #chrome-extension #webNavigation #race #Neo #Trin

### Context
Follow-up to the entry above, after the owner approved restoring by `tabs.update` (shipped and independently verified in 0.1.2).

### Observation and Cause
CFT158: when the destination page starts its own navigation a few ms after the extension's `tabs.update`, the update is either aborted (`net::ERR_ABORTED`) or commits and is then replaced by the page's navigation. `onBeforeNavigate` for the page's request arrives after the update was already issued, so a pre-issuance "nothing pending" check cannot prevent it. Dropping history on that abort also classified the follow-on page as unknown.

### Rule
Judge an issued restore by the events that follow, not by the call resolving. Re-issue at most once, only when a navigation is seen starting before the restore landed and then committing. An aborted navigation commits nothing: keep what is known.

### Evidence and Scope
- **References:** `extension/background/recovery.js` (`observe()`, `restore()`, `check()`), `test/integration/recovery.test.js`, `test/browser/recovery.browser.test.js` (race loop), `docs/DECISIONS.md` (ADR-0005), `docs/ARCH.md` (§10), `agents/trin/0.1.2-qa.md`.
- **Applies when:** an extension navigates a tab whose current page may navigate by itself. Timing is sampled, not proven.

## [2026-12-09] Guard startup pin creation against `pendingUrl`, `BOOT`→`STARTUP` races, and stale snapshots

> **Tags:** #chrome-extension #startup #deduplication #race #Neo #Trin

### Context
Use when an MV3 extension reconciles browser-restored pinned tabs at Chrome startup or service-worker boot without duplicating existing tabs. In `0.1.2`, Chrome session restore and startup ordering could still create duplicate pins for already-restoring apps.

### Observation and Cause
Red-phase reproduction (`test/integration/primary-and-dedupe.test.mjs`) confirmed three distinct root causes:
1. **B1 (`pendingUrl` ignored):** During session restore or early loading, Chrome exposes a tab's destination in `tab.pendingUrl` while `tab.url` is still empty. `matchPins()` checked only `tab.url`, so restoring pins failed to match and triggered duplicate `tabs.create` calls.
2. **B2 (`BOOT` → `STARTUP` wipe race):** `worker.js` dispatches `BOOT` at module evaluation and Chrome fires `runtime.onStartup` (`STARTUP`) asynchronously. Handling `STARTUP` wiped `state.bindings` and `state.mutations` outright, erasing pins just bound or issued by `BOOT` (or already redirected off their entry URL) and causing immediate recreation.
3. **B3 (stale pre-create snapshot):** `reconcile()` queried `chrome.tabs.query` once at pass entry, then looped over missing apps calling `await save()` and `await tabs.create()`. Tabs restored or committed during those awaits were invisible to the loop, causing avoidable duplicates; building status/target views mid-loop also risked lag after late creates or lost replies.

### Rule
When adopting or creating tabs during startup reconciliation:
- Resolve candidate tab URLs via `webURL(tab?.url) || webURL(tab?.pendingUrl)`.
- Preserve live `bindings`, `mutations`, and window selection across `BOOT` → `STARTUP`, pruning only dead bindings with `suppressMissing: false`.
- Re-query live tabs and re-run adoption immediately before persisting `issued` and again before calling `tabs.create`, then construct status views and downstream targets in a second pass after the create loop.

### Evidence and Scope
- **References:** `extension/core/matching.js` (`candidateURL`, `matchPins`), `extension/background/reconcile.js` (`reconcile`, `handle`), `extension/background/worker.js`, `test/integration/primary-and-dedupe.test.mjs`, `docs/DECISIONS.md` (ADR-0006), `docs/ARCH.md` (§11).
- **Applies when:** reconciling or creating managed tabs around Chrome startup, session restore, or MV3 service-worker boot.

## [2026-12-09] Scope managed app pins to one primary normal window to avoid multiplying web-app memory

> **Tags:** #chrome-extension #multi-window #ux #memory #Morpheus #Neo

### Context
Use when deciding whether a browser extension should replicate persistent app tabs (such as mail, chat, and docs) into every normal browser window a user opens.

### Observation and Cause
Versions `0.1.0`–`0.1.2` created a full set of managed pins in every normal non-incognito window. Opening a second normal window for quick research or side-by-side work immediately launched duplicate instances of every configured web app, multiplying renderer processes and RAM consumption while cluttering secondary windows.

### Rule
Default workspace-pinning extensions to one explicit primary normal window per profile (`primaryWindowId` in session storage). Leave secondary normal windows untouched, provide deterministic non-destructive auto-failover if the primary window closes (preferring existing matching pins, then focused, then lowest window ID, with bounded observation before creating), and expose an explicit UI action (`SET_PRIMARY_WINDOW`) to move primary ownership without closing or resetting tabs in the old window.

### Evidence and Scope
- **References:** `extension/background/reconcile.js` (`selectPrimary`, `SET_PRIMARY_WINDOW`), `extension/background/state.js` (`primaryWindowId`), `extension/background/messages.js`, `extension/ui/options.{html,js}`, `test/integration/primary-and-dedupe.test.mjs`, `test/browser/pins.browser.test.js`, `docs/DECISIONS.md` (ADR-0006).
- **Applies when:** managing persistent app tabs across multi-window desktop browser sessions.
