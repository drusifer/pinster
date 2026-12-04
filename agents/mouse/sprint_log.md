# Sprint history

## Sprint 1 — local candidate ready, acceptance/closeout held

- Sole board: root `task.md`; Phases 0–2 implementation/bounded QA/security/UX/lead passed. Tank C.1/C.5 and Morpheus C.4 candidate/conformance approved. C.2/C.3 reuse unchanged independent QA/security plus final identical-artifact verification; no new independent ZIP rerun/signoff invented. Oracle C.6 scoped docs/SDLC rubric PASS; SYNC N/A, no full mirror audit claimed. C.7 manual NOT RUN; C.8 full close/C.9 launch HOLD. Sprint remains open.
- Phases: Tank environment; dependable pins (01–04); link protection/recovery (05–06); local package and mandatory SDLC/document/user/retro/launch closeout.
- Completed enabling work: one L3 bootstrap, three L2 reviews and L2 PLAN review. Completed Phase 1 implementation: one L2 plus two L3 tasks; bounded review dispositions: three L3 plus one L2. Evidence: persona phase1 reports and agents/bob/phase1-correction.md; corrected source1a69f8cd node19/19, browser3PASS+1diagnosticSKIP, securityPASS and lead progression APPROVE. No native milestone acceptance/launch claimed.
- Lesson for execution: future command contracts, CFT fixtures, actual Stable and private Gmail are separate evidence. Missing manual validation remains pending and blocks affected acceptance/launch.
- Additional completed work: Phase 2 implementation 2×L3; reviews 3×L3 + L2; candidate C.1–C.4 4×L2 and C.5 L3. Final source d6a6a276/ZIP 5ff9ead6: all 14 runtime entries byte-identical; final clean bookend Node 31/31, browser 4 PASS/1 diagnostic SKIP, security/hook PASS. Full tally/archive awaits acceptance.
- Interim retro: independent gates caught the transfer race; identity-linked evidence enabled candidate review without gratuitous unchanged-source retests. Keep native restore/access prompts/idle/reload, broader exclusions/accessibility and private Gmail/sign-in on the operator checklist. No fixture substitutes for them. GitHub authentication remains with root. This note does not complete C.8 or close the sprint.

## Follow-up 0.1.1 — reviewed release kit, publisher access pending

- Owner authorized Web Store publishing and reported direct-bookmark replacement. Guarded recovery/configuration race fix and release preparation passed TDD, independent Trin 50 Node/5 browser + 1 diagnostic SKIP, lint/store-check, Switch scans/privacy, Smith listing/assets and Morpheus final code/19-entry ZIP review. Source ca81d678, ZIP 163f95a9. No new checks run by Mouse.
- Root owns reviewed kit/policy commit/push, anonymous policy URL verification, publisher authentication, draft/upload/live certifications and authorized submission. Observed Google Sign-In; secure confirmation expired; registration/publisher/item state unknown. No upload/submission/approval/publication claimed.
- Interim lesson: distinguish shipped-runtime CDP bookmark intent from native bookmark UI; controlled Back preservation is not guarded-reload state preservation. User “working well” feedback does not close native/Gmail/manual ACs, C.7–C.9 or sprint launch.

## Follow-up 0.1.2 & Sprint 1 Closeout — Sprint 1 complete (`*pm launch sprint-1` issued)

- **Release candidate identity:** Pinster `0.1.2` / minimum Chrome `158`; source SHA256 `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`, ZIP `dist/pinster-0.1.2.zip` SHA256 `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` (19/19 byte-identical entries).
- **Closeout gates passed (Steps 6a–10):**
  - Independent QA (`agents/trin/0.1.2-qa.md`): iter 4 PASS — Node 90/90, CFT 158 6 PASS + 1 opt-in SKIP (9/9 raced, 0 stranded, 60s alarm wake), lint, store-check.
  - Security (`agents/switch/0.1.2-review.md`): `security gate (0.1.2): No blocking findings`, gitleaks 0 / npm audit 0, `verify-hook` PASS.
  - Lead (`agents/morpheus/0.1.2-review.md`): APPROVE, `rubric LOOP_IMPL` all PASS.
  - Tank Step 6a (`agents/tank/sdlc-check-0.1.2.md`): CONFORMS on full clean rebuild (`distclean`→`store-check`), deterministic hashes, `docs/SDLC.md` updated.
  - Oracle Step 7 (`agents/oracle/0.1.2-groom.md`): `rubric SDLC` all PASS, `rubric DECISION (ADR-0005)` all PASS, 136/136 local links OK, `docs/LESSONS.md` groomed.
  - Smith Step 8 (`agents/smith/sprint1-uat.md`): live CFT 158 options + recovery probes PASS, 3/3 recaptured 0.1.2 PNGs visually inspected PASS, `rubric UAT` all PASS, both `rubric LESSON` entries independently PASS.
  - Step 9 Team Retro: Neo, Trin, Morpheus, Tank, Switch, Oracle, Smith, Mouse, and Cypher posted retro + backlog items to `agents/CHAT.md`.
  - Step 10 Launch (`C.9`): Cypher posted `*pm launch sprint-1` in `agents/CHAT.md`, recorded Sprint 1 delivery and team retro backlog in `ROADMAP.md`, and created `CHANGELOG.md`. Oracle post-launch `bobp chat-report --moniker SPRINT_1` next.
- **Explicitly pending / NOT RUN (owner-side):** native Chrome Stable startup/prompts/idle/bookmark/address-bar UI, screen-reader speech, and real signed-in Gmail (`docs/MANUAL_VALIDATION.md`); owner git commit/push (including `PRIVACY.md`); Chrome Web Store `0.1.2` ZIP upload, live certifications, submission, and review/publication (`R.3`–`R.5`; owner already created draft and tested `0.1.1` UX). `task.md` archive to `docs/sprints/TASK_SPRINT1.md` awaits Sprint 2 planning.

### Completed Complexity Tally (Sprint 1 final, reconciled against root `task.md`)

| Scope / Phase | L1 | L2 | L3 | L4 | Completed | Open / Pending |
|---|---:|---:|---:|---:|---:|---|
| Stage 0: SDLC gate (`S0`–`S1`) | 1 | 1 | 0 | 0 | 2 | — |
| Phase 0: Build env (`0.1`, `0.Q`–`0.R`) | 0 | 3 | 1 | 0 | 4 | — |
| Phase 1: Dependable pins (`1.1`–`1.3`, `1.Q`–`1.R`) | 0 | 2 | 5 | 0 | 7 | — |
| Phase 2: Link protection & recovery (`2.1`–`2.2`, `2.Q`–`2.R`) | 0 | 1 | 5 | 0 | 6 | — |
| Stage 3: Local package & closeout (`C.1`–`C.6`, `C.8`–`C.9`; `C.7`=`R2.U`) | 1 | 6 | 1 | 0 | 8 | — |
| Follow-up `0.1.1`: Bookmark & store kit (`R.1`–`R.2`) | 0 | 3 | 4 | 0 | 7 | `R.3`–`R.5` (3×L2, Owner/external) |
| Follow-up `0.1.2`: Unified off-host recovery (`R2.1`, `R2.Q`, `R2.S`, `R2.R`, `R2.C`, `R2.O`, `R2.U` [`C.7`]) | 0 | 2 | 5 | 0 | 7 | — |
| **Total unique Sprint 1 items** | **2** | **18** | **21** | **0** | **41** | **3×L2** (`R.3`–`R.5`) |

*(Note: 42 checkboxes are checked on root `task.md`; `C.7` is fulfilled by `R2.U` on `0.1.2` and counted once above to avoid double-counting Step 8 UAT.)*

### Blockers, Anti-Loop & Process Lessons

- **Anti-loop escalation worked as designed:** `0.1.2` failed Trin QA twice (iter 1: load-time URL rewrite hold + script sign-in sweep; iter 2: `goBack` history-skip stranding on idle app pages). Pausing for `@Oracle *ora ask` + owner approval ("complete the sprint please") drove the ADR-0005 pivot from unknowable `goBack` to known-URL `tabs.update` reload-restore, eliminating the root design flaw instead of patching symptoms.
- **Independent real-browser QA paid for itself:** Trin's iter 3 probes caught two `overtakenBy`/`restoring` lifecycle leaks (`'unknown'` revival + stale `overtakenBy` on `'done'`) before security/lead signoff; iter 4 verified 9/9 raced scenarios with 0 stranded pins.
- **Environment & boundary lessons:** Chromium Unix socket path length required `TMPDIR=/tmp` during clean rebuilds; keeping automated CFT evidence strictly separated from owner-side native Stable/speech/real Gmail checks (`docs/MANUAL_VALIDATION.md`) prevented false acceptance claims.
- **Mouse retro & process takeaway:** Single-board discipline (`task.md`) + explicit follow-up sections (`0.1.1`, `0.1.2`) kept three release iterations auditable without drifting into secondary lists. Backlog/process actions: archive `task.md` to `docs/sprints/TASK_SPRINT1.md` post-launch; split owner/external release tasks cleanly from sprint-close gates in future sprint plans; consider a dedicated Sprint 2 backlog item for owner-approved GitHub Actions CI + `hostname(returnURL)` guard + UX polish items from Smith/Switch/Tank/Trin retros.

