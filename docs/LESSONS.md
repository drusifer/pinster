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
