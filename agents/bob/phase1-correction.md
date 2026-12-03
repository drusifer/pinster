# Phase 1 review correction

2026-12-03, conductor. Morpheus found that a queued source-window detach event could release a binding already adopted in the destination window.

- Added `delayed-source-detach` regression in `test/integration/reconcile.test.js` before changing production code. Targeted `bobp make test ARGS='--test-name-pattern=delayed-source-detach'` failed: destination tab ID was `null`, expected `100`.
- Restricted `TAB_DETACHED` release to bindings in the event's source window. Removal/unpin behavior is unchanged. The focused regression passed.
- Full `bobp make test`: **19/19 PASS**.
- Normal `bobp make test-browser`: **3 PASS, 1 explicit opt-in diagnostic SKIP**; documented worker-close/UI-wake, tab moves and preservation still pass.
- `bobp make security-scan`: **PASS**, no secrets or npm vulnerabilities.
- Built source hash: `1a69f8cd654dcaa093b1b6f88da9d9f25048df729b98b49957327c82cf2fa26a`.

Original independent QA, security and UX reports describe the preceding source. This narrow correction adds no permissions, message surface, storage schema or UI change. Morpheus considers it within the ongoing review. Native session restoration, permission prompts/idle behavior and Gmail acceptance remain pending.
