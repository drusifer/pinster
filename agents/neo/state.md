# Agent State

## Context
- 2026-12-04 `*swe fix` iteration 4 (Trin 0.1.2 iter-3 QA findings on `overtakenBy`/`retried` lifecycle guards + `docs/ARCH.md:132` nit). Source SHA256 `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`; `dist/pinster-0.1.2.zip` SHA256 `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492`. Uncommitted. Contract: `docs/ARCH.md` section 10, ADR-0005, AC-07.1/07.6.
- Lifecycle guard fixes in `extension/background/recovery.js`:
  - `restoring(tabId)` matches only `phase === 'reload-issued'` or `phase === 'done' && record.overtakenBy` (never `'unknown'` or `'cancelled'`, never `'done'` without a live `overtakenBy`).
  - `NAV_START` arms `overtakenBy` only while `record.phase === 'reload-issued' && !record.landed && detail.url && detail.url !== record.returnURL`.
  - `NAV_ERROR` clears `overtakenBy` when `record.overtakenBy === detail.url`.
  - `isUserEntry` retires prior `reload-issued` records to `phase = 'cancelled'` (in addition to `classified`/`opened`) and deletes `overtakenBy` so superseded records cannot re-arm across worker restart.
  - `NAV_COMMITTED` clears `overtakenBy` on a second on-host commit (`record.landed` already true) and on every off-host commit (after checking `overtakenBy === detail.url`).
  - `check()` clears `overtakenBy` on `'unknown'` transition and keeps `reload-issued` undecided while `owners.has(record)` and `current.frame.documentId` is an unclassified document whose queued `NAV_COMMITTED` has not yet run (caught in real CFT `race25/30/32`, reproduced in unit test red->green).
- `docs/ARCH.md:132` stale "or disable Back" removed; 0.1.2 hashes refreshed in `docs/webstore/{ASSETS,SUBMISSION,LISTING,PRIVACY_DECLARATIONS}.md` and `docs/MANUAL_VALIDATION.md`. `docs/SDLC.md` untouched (Tank owns it).

## Current Task
- **Status:** Complete, author-verified. Not committed, pushed or uploaded.
- **Assigned to:** Neo -> Trin
- **Progress:** TDD red->green on all 3 Trin QA regression tests + 1 queued-commit `check()` race test. Full gates PASS: `lint`, Node `90/90`, CFT `6 PASS + 1 opt-in SKIP` (9/9 self-navigating destinations opened, 0 stranded), `security-scan` (0 leaks, 0 npm vulnerabilities), `store-prepare`, `store-check`.
- **Blockers:** None. Native UI/idle/Gmail NOT RUN.

## Next Steps
- Trin `*qa verify`; then Switch, Smith, Morpheus.
- Tank: `docs/SDLC.md` sections 7 and 9 still say 0.1.1.
- Owner: PRIVACY.md must be committed/pushed; upload the new ZIP over 0.1.1.
- If source changes: rerun all six gates; refresh hashes in docs.

Last updated: 2026-12-04.
