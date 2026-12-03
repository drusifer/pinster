# Direct bookmark recovery — author handoff

2026-12-03. Version **0.1.1**, minimum Chrome158. Runtime source SHA256 **ca81d678797593ba6dc5ab54bb348f78b576e77eb97904f09cd40172c94914bb** (includes Tank's icons). Independent QA/security/code review and store delivery are pending. No commit, push or store submission performed by Neo.

## Behavior and design

Implemented the [lead-confirmed contract](../morpheus/bookmark-decision.md) after [red diagnosis](bookmark-diagnosis.md). A direct top-frame HTTP(S) `auto_bookmark` navigation from a known on-host managed app to another host opens one active ordinary tab in the source window. Pinster retains the original managed pin identity and issues Back once; if the same destination remains after a bounded check, or Back is unavailable, one guarded reload restores the previously verified app route. Back can use Chrome's in-memory page restoration; reload can lose unsaved drafts and other volatile state.

Same-host, typed/address-bar, app-driven, subframe, inactive/prerender, forward/back, redirect-qualified and previously off-host source navigation stays native. In particular an app-host bookmark redirecting to sign-in produces `auto_bookmark + server_redirect` and is excluded.

`extension/background/bookmarks.js` separates observed source history from recovery issuance. Current cursor uses the same immutable binding epoch; app routes refresh through committed/history/fragment events. Initial adoption seeds from the current top frame. A failed/stale current-frame observation clears source eligibility rather than trusting a historical app URL. This fails closed and may miss recovery when the document cannot be verified.

Operations are keyed by source tab/binding epoch/target document. Classified work and every browser issuance are saved before side effects. A missing destination-create acknowledgement becomes unknown and never automatically reopens. Confirmed opens can resume Back after worker wake; issued Back is inspected without reissuing Back, and issued reload is never repeated. Records cap256; obsolete binding/older-than10min records prune during processing. Browser-session reset clears all authority.

Before each mutation, live current-frame document/URL, binding definition/epoch, host grant, normal window, pin and source identity are checked. Synchronous revisions cover navigation and user/configuration control events during awaits. The latest navigation wins; later pages are not overwritten. One-second checks apply only to known issued Back work, bounded while navigation is in flight; BOOT/event reconciliation inspects classified pending work. No alarms, periodic arbitrary-host scans or worker keepalive were added.

Chrome navigation callbacks necessarily expose browser-wide events. Once hydrated, the worker discards unmanaged-tab events before queueing URLs. The recovery module also filters unbound IDs before retaining revisions/pending state or inspecting frames; released-tab map entries prune. Navigation/session operation URLs remain local; no network/telemetry code was added.

## Files

- New `extension/background/bookmarks.js`; controller/session/worker wiring in `reconcile.js`, `state.js`, `worker.js`.
- Required `webNavigation` permission only; no tabs/history/debugger/blocking access. Strict build permission allowlist updated with conductor authorization. Tank icons integrated into manifest.
- Manifest/package/lock version0.1.1; `bobp make lock` changed only root version entries, no dependency changes.
- `README.md`, `docs/MANUAL_VALIDATION.md`, options boundary text describe recovery, state-loss limits, unsupported cases and local session data.
- New `test/integration/bookmarks.test.js` and `test/browser/bookmark-navigation.browser.test.js`; manual diagnostic recovery was removed from the browser assertion path.

## Verification

Before production changes the CFT regression failed with `offHost:true` while the original pin displayed the external site. The new integration suite initially failed because the new recovery module did not exist. Shipped-runtime browser assertions are now green: one destination, ordinary/active/correct window, original pin ID retained, app restored, original JavaScript sentinel and input draft preserved in the controlled BFCache fixture, redirect-to-auth left native.

Final author checks:

| Command | Result |
|---|---|
| `bobp make test` | **50/50 PASS**:31 existing +17 recovery contracts +2 controller race contracts |
| `bobp make test-browser` | **5 PASS +1 explicit optional diagnostic SKIP** on final runtime |
| `bobp make lint` | PASS |
| `bobp make security-scan` | PASS: history/working-source scans no leaks; npm audit0 vulnerabilities |
| `bobp make lock` | PASS; versions only |

The focused contracts cover native exclusions/auth source, required pin/window/grant/epoch checks, awaited-navigation races, source route selection, stale or failed intermediate auth observations, post-create newer navigation, lost create replies, worker wake at issuance states, Back completion, reload fallback, record expiry and1000 unrelated navigation events without retained URL state or API inspection.

**Timing limitation retained for QA:** one intermediate full browser run on final runtime timed out at the5s recovery wait (`16:21:23`, test line46 at that time). That run did not yet log cursor/frame/ledger on timeout, so no exact root cause is asserted. A scratch-only event/getFrame probe and failure dump were added to the browser test; no speculative production change followed. Focused and subsequent full runs passed. The conductor then authorized at most3 additional focused fresh-profile runs: all3 passed. Last normal full run at16:24:17 also passed5+1skip. A focused node run reports5 files passing because excluded files are represented as file wrappers; it executes **one selected bookmark scenario**, not five bookmark cases. Do not hide the timeout or claim it was diagnosed; independent Trin should inspect any recurrence using the new failure dump. Morpheus was informed and advised against speculative changes without captured failure.

All browser evidence uses isolated real full CFT158.0.8127.107. `Page.navigate({transitionType:'auto_bookmark'})` **emulates** the bookmark intent; this is not an actual Chrome bookmark-bar click. Scratch manifest grants exact loopback hosts; production keeps optional site grants. Native bookmark UI, native permission prompts/idle lifecycle and signed-in Gmail remain NOT RUN. Unit fault injection verifies reload fallback; the real BFCache fixture does not promise universal state preservation. No owner/private profile was opened.

**Confirmed configuration-read race, fixed after the timing investigation:** Morpheus found `readConfiguration()` cleared `apps` before awaiting bookmark APIs. Both managed-navigation relevance and recovery invalidation depended on that temporary array; a genuine managed navigation could be silently dropped. A paused-bookmarks.get controller test reproduced `navigationRelevant(boundTab) === false` before the fix. Configuration now builds `nextApps` locally and publishes it atomically. Worker relevance and synchronous navigation invalidation use raw session binding ownership even before host definitions finish hydrating; all mutation checks still require the configured definition/epoch/grant. A second controller test verifies NAV_START during hydrated configuration read stops persisted opened recovery before Back. Focused regression,50Node and final normal browser5PASS+1skip passed. The exact earlier timeout sequence remains unavailable, so this deterministic race is fixed without claiming the old timeout was conclusively explained.

All commands completed; runtime/build writers are clear for conductor release to Tank. `build/build.out` is replaceable; durable counts/limits are recorded here. Preserve concurrent CHAT/persona/privacy/store/SDLC changes. Next: Trin independent QA, then Switch security/privacy and Morpheus code review.
