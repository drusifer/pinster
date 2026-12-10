# Agent State

## Context
- 2026-12-09 `0.1.3` fit-and-finish polish pass complete (`*swe impl` / `*swe fix`):
  1. **L1 (`extension/background/reconcile.js`):** Removed `'SET_PRIMARY_WINDOW'` from early `invalidate()` in `dispatch()` and `!loaded` hydration in `handle()`, deferring `invalidate('SET_PRIMARY_WINDOW', detail)` until inside `handle()` immediately after verifying `detail.windowId` is a live, non-closing normal non-incognito window (right before releasing old primary bindings). Rejected switches to closed/closing windows never send `PINSTER_INVALIDATE`, never invalidate `scripts`/`recovery`, and preserve in-flight link authorization.
  2. **L2 (`extension/background/reconcile.js`):** Split `targets` and `appViews` construction into a second `for (const app of apps)` pass after the missing-app creation loop finishes, so an earlier app with an `unknown` create adopted by a later app's B3 re-query immediately appears `available` with its `tabId` in the returned `view` and is passed to `recovery.seed(targets)` and `scripts.sync(apps, access, targets)` in the same `reconcile()` pass.
  3. **L3 (`extension/ui/options.js`):** Preserved keyboard/click focus when `#set-primary` hides/disables on success by moving focus to `#restore` (if enabled) or `#refresh` instead of dropping to `<body>`, and set `#feedback` (`role="status" aria-live="polite"`) to `Primary window set to window ${status.primaryWindowId}.`.
  4. **Version & description bump (`0.1.2` -> `0.1.3`):** Updated `extension/manifest.json` (`version: "0.1.3"` and 98-char single-primary-window `description`), `package.json`, and top-level + `packages[""]` in `package-lock.json` (zero dependency changes).
- Builds on the prior `0.1.3` primary-window scoping (Option A failover, `SET_PRIMARY_WINDOW`, primary-scoped `RESTORE`) and startup dedupe (B1 `pendingUrl`, B2 `STARTUP` binding preservation, B3 pre-create re-query) changes.

## Changed Files (This Pass)
- `extension/background/reconcile.js` — L1 deferred `SET_PRIMARY_WINDOW` invalidation; L2 second-pass `targets`/`appViews` construction.
- `extension/ui/options.js` — L3 focus handoff (`#restore` / `#refresh`) and `#feedback` confirmation message.
- `extension/manifest.json` — `"version": "0.1.3"` and primary-window `"description"`.
- `package.json` & `package-lock.json` — `"version": "0.1.3"` (no dependency changes).
- `test/integration/primary-and-dedupe.test.mjs` — L1 & L2 regression tests (reproduced red -> green).
- `test/browser/pins.browser.test.js` — L3 focus & `#feedback` assertions on both click and keyboard activation (reproduced red -> green).

## Verification
- `bobp make lint`: PASS (`pinster@0.1.3`, MV3 constraints passed)
- `bobp make test`: PASS (119/119 pass, 0 fail)
- `TMPDIR=/tmp bobp make test-browser`: PASS (6 pass, 0 fail, 1 opt-in skip in pinned CFT 158; `build/package.json` version `0.1.3`, sourceHash `9b0bed05069405b741b5f336924be2239d52532349dde7579d20604456f8d01c`)

## Current Task
- **Status:** `0.1.3` polish pass complete — ready for `@Oracle` docs pass, Web Store kit prep, and verification (no git commit/push; `docs/` and `PRIVACY.md` untouched).
- **Assigned to:** Neo -> Oracle / Bob
- **Blockers:** None.

## Next Steps
- Hand off to `@Oracle` for `0.1.3` docs/privacy/ADR updates, followed by Web Store kit build & final QA/security gates.

Last updated: 2026-12-09.
