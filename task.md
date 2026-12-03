# Sprint 1 Task Board: Dependable app pins

- **Goal:** Deliver dependable pins (01–04), then supported links/recovery (05–06), as a locally loadable extension with evidence-backed acceptance.
- **Tier:** 1 (Major). Approved stories/design already complete; no repeated shaping.
- **Branch:** Local Git on `main`; root owns the authorized initial snapshot and requested GitHub repository. No remote created: authentication pending. Persona agents do not commit or publish incidentally.
- **Status:** Phase 2 code/review gates and local candidate packaging/conformance passed. Source `d6a6a276`, ZIP `5ff9ead6`; native/manual acceptance and launch remain HOLD. Sprint remains open.
- **Authority:** [stories](docs/USER_STORIES.md), [ARCH §9](docs/ARCH.md), [ADRs](docs/DECISIONS.md), [quality strategy](docs/TEST_STRATEGY.md), [SDLC](docs/SDLC.md).

## Stage 0: SDLC gate

- [x] **S0 · L1 · Mouse:** Inspect SDLC existence/status and prior gates. **Trace:** sprint gate. **Evidence:** planning SDLC exists; Smith story/architecture PASS and Switch design “No blocking findings” in CHAT. Bootstrap readiness is not claimed.
- [x] **S1 · L2 · Morpheus:** Review board. **Trace:** ARCH/PLAN. **Evidence:** explicit APPROVE and PLAN SIZE/GATE/VERIF/ALIGN/OWNER/LEVEL PASS in CHAT.

## Execution contract

L1 = bounded artifact; L2 = connected steps in one area; L3 = browser/component boundaries; L4 = systemic uncertainty. Accepted decomposition needs no L4. Each phase has 1–3 implementation tasks plus separate mandatory reviews. Mouse posts `phase N` at actual start and `phase close` at closeout.

**Bootstrap ready:** pinned tools, manifest/scaffold, package/lockfile, Make/Task/mise, hook/scans and command bindings now exist; SDLC/PROJECT/quality strategy updated. Tank's two clean cycles, Trin's independent two bootstrap contracts/real CFT 158 MV3 load, Switch security review and Morpheus readiness passed. See [Tank](agents/tank/phase0.md), [Trin](agents/trin/phase0.md), [Switch](agents/switch/phase0.md) and CHAT. Phases 1–2 candidate implementation and bounded reviews now pass; historical bootstrap checks establish no product acceptance. Interactive run, native Stable lifecycle/prompts and real Gmail remain NOT RUN. Use targeted tests during edits and appropriate combined checks at phase handoff.

Reports linked from CHAT record command/result, AC coverage, package hash and exact browser identity. Automated CFT fixtures, actual Stable lifecycle/prompts and private signed-in Gmail are separate evidence. Missing manual evidence stays NOT RUN and prevents affected milestone/launch acceptance; safe independent implementation can continue. Core startup/Gmail failures follow ARCH §8's bounded spike, without broader promises.

## Phase 0: Build environment

- [x] **0.1 · L3 · Tank:** Bootstrap pinned ES modules/node:test, dev-only Puppeteer/full CFT, mise/Task/thin Make, lockfile, ignores, scans/hooks and extension layout; update SDLC/PROJECT and command bindings. **Trace:** ADR-0001 / ARCH §7, §9. **Evidence:** [Phase 0 report](agents/tank/phase0.md): two clean setup cycles, lint/build/package, two bootstrap contracts, real CFT 158.0.8127.107 MV3 load/minimum 158, security scans and staged-hook rejection PASS. Runnable targets documented in SDLC; interactive run/native lifecycle/prompts/Gmail remain NOT RUN.

**Required reviews, sequential:**
- [x] **0.Q · L2 · Trin:** Verify clean setup, command bindings and browser entry point. **Trace:** TEST_STRATEGY §4. **Evidence:** [independent readiness PASS](agents/trin/phase0.md): two bootstrap contracts and actual CFT MV3 load; no product acceptance. Run-helper advisory fixed by Tank; interactive run still NOT RUN.
- [x] **0.S · L2 · Switch:** Review tooling/dependencies, manifest and scans/hooks. **Trace:** design threat model. **Evidence:** [security report](agents/switch/phase0.md), independent scans/audit/hook PASS; `security gate (phase0): No blocking findings` in CHAT.
- [x] **0.R · L2 · Morpheus:** Review environment/ARCH consistency. **Trace:** ARCH §9. **Evidence:** explicit APPROVE Phase0 readiness (0.R) and handoff to Neo in CHAT; no product/native lifecycle/Gmail acceptance.

## Phase 1: Dependable pins — milestone 1

**Code progression approved:** tasks 1.1–1.3 and bounded QA/security/UX/lead gates passed. Evidence: [QA](agents/trin/phase1.md), [security](agents/switch/phase1.md), [live UX](agents/smith/phase1.md), [lead](agents/morpheus/phase1.md), [final transfer-race correction](agents/bob/phase1-correction.md). Corrected source `1a69f8cd`: node 19/19, browser 3 PASS + 1 explicit diagnostic SKIP, security PASS; Morpheus explicitly approved progression. **Native milestone 1 acceptance remains pending**; checked review tasks below denote completed bounded review/disposition, not full manual acceptance.

- [x] **1.1 · L2 · Neo:** Tests first: direct bookmark definitions/exclusions/deduplication, exact URL-first/leftmost one-to-one matching and host policy. **Trace:** STORY-PIN-01–02 / ADR-0002–0003. **Verify:** targeted `bobp make test`; assert preserved state, stable ordering and no double binding.
- [x] **1.2 · L3 · Neo:** Tests first: worker hydration/queue/session state, permission-aware reconciliation, bounded startup observation, uncertain mutations, own-operation tracking, suppression/Restore and bookmark/window lifecycle. **Trace:** STORY-PIN-02–04 / ADR-0002–0003. **Verify:** targeted `bobp make test`; interruption/restart/late-event adapter contracts and `bobp make test-browser` lifecycle fixtures; no destructive duplicate cleanup or denied-host creation.
- [x] **1.3 · L3 · Neo:** Options/action page: folder selection, explicit host prompts, exclusions/waiting/partial/error/reuse status, this/all Restore and keyboard access; actual shipped-extension fixtures for 01–04. **Trace:** STORY-PIN-01–04. **Verify:** `bobp make lint`, `bobp make build`, `bobp make test`, `bobp make test-browser`; real input/tab-state assertions, prompt automation limits disclosed.

**Required reviews, sequential:**
- [x] **1.Q · L3 · Trin:** Bounded QA implementation PASS; matrix records native restore/prompts/idle/reload/Gmail NOT RUN. **Trace:** milestone 1. **Evidence:** QA report plus final correction's red→green/node19/browser3+1 diagnostic skip; fixture delay does not accept native restoration.
- [x] **1.S · L3 · Switch:** Permissions/UI messages, storage, concurrency and preservation review passed. **Trace:** design/ADR-0002–0003. **Evidence:** `security gate (phase 1): No blocking findings`; independent scan PASS; narrow correction adds no new surface and subsequent scan PASS.
- [x] **1.U · L2 · Smith:** Bounded options UX APPROVE, two live CFT flows PASS. **Trace:** 01–04. **Evidence:** keyboard/focus/status/Restore and recovery observed; native prompts/lifecycle/speech/Gmail NOT RUN.
- [x] **1.R · L3 · Morpheus:** Corrected source `1a69f8cd` code progression APPROVE. **Trace:** ARCH §9. **Evidence:** explicit CHAT verdict after original QA/security/liveUX and inspected source-window detach correction; native milestone acceptance still pending.

## Phase 2: Link protection and recovery — milestone 2

**Candidate implementation approved:** [Trin QA](agents/trin/phase2.md), [Switch security](agents/switch/phase2.md), [Smith live UX](agents/smith/phase2.md), [Morpheus code/artifact review](agents/morpheus/phase2-review.md) PASS on source `d6a6a276`: Node 31/31, CFT 4 PASS + 1 explicit optional diagnostic SKIP and bounded recovery UX. Checked tasks denote implementation/candidate gates; full native/Gmail milestone acceptance remains pending.

- [x] **2.1 · L3 · Neo:** Tests first: current top-document/binding/epoch/grant authorization; immutable gesture ledger, persist-before-issue, uncertain-result non-replay, caps/pruning/tombstones and message validation. **Trace:** STORY-PIN-05–06 / ADR-0004. **Verify:** targeted `bobp make test`; race/revoke/release/document replacement, duplicate/changed destination, crash and 1,000-record cases assert forbidden creates never occur.
- [x] **2.2 · L3 · Neo:** Trusted supported-anchor content handling/native exclusions, off-host auth pause/return, accessible Retry versus Check tabs/Copy/Dismiss; actual-input browser fixtures. **Trace:** STORY-PIN-05–06 / ADR-0004. **Verify:** `bobp make lint`, `bobp make build`, `bobp make test`, `bobp make test-browser`; destination count/window/focus and unchanged source state; lost replies reuse gesture ID without reissuing.

**Required reviews, sequential:**
- [x] **2.Q · L3 · Trin:** UAT controlled 05–06 links/failures/stale requests. **Trace:** quality matrix / AC-06.6. **Verify:** command/scenario report; real Gmail/sign-in **NOT RUN** without operator-owned signed-in session, never inferred from fixtures.
- [x] **2.S · L3 · Switch:** Review current-document authorization, replay, injection/rendering and permission races. **Trace:** ADR-0004/design. **Verify:** applicable security/secrets scan; `security gate (phase 2): No blocking findings` or findings.
- [x] **2.U · L2 · Smith:** Exercise recovery keyboard/announcements/selectable-copy fallback and boundary disclosure. **Trace:** 05–06. **Verify:** observed usability verdict, real Gmail pending separately.
- [x] **2.R · L3 · Morpheus:** Review code/ADRs and bounded claims. **Trace:** ARCH §9. **Verify:** verdict after Trin→Switch and Smith; unavailable Gmail leaves milestone 2 unaccepted.

## Stage 3: Local package and closeout

**Local candidate only:** [Tank delivery/conformance](agents/tank/delivery.md) and [Morpheus final inspection](agents/morpheus/phase2-review.md) agree on source `d6a6a2763e68a3b0b60ef0908166b589fe2c0b51168b059ac1b1ead69f10e8af`, ZIP `5ff9ead664e245a8a449b565e9f48f7e03dac3763f61292b822989c20bf58565`, 14 identical runtime entries and version 0.1.0/minimum 158. Final clean rebuild/checks passed with unchanged hashes. Oracle C.6 scoped docs/SDLC rubric PASS; no full mirror audit claimed. C.7 manual NOT RUN; C.8 full close and C.9 launch HOLD, not complete.

- [x] **C.1 · L2 · Tank:** Package reviewed unpacked extension/ZIP with install/disable/rollback instructions, version/hash and tested browser/minimum provenance. **Trace:** ADR-0001 / SDLC §7. **Verify:** `bobp make build`, `bobp make package`; inspect archive excludes dev dependencies/private data and contains local executable code only. Unavailable Stable means candidate, not accepted delivery.
- [x] **C.2 · L2 · Trin:** Candidate identity/load evidence fulfilled by reuse of [independent QA](agents/trin/phase2.md) on built `d6a6a276` (31 Node, 4 browser PASS/1 diagnostic SKIP), [Tank's final clean rebuild/load](agents/tank/delivery.md) and [Morpheus's 14-entry identical ZIP/source/build verification](agents/morpheus/phase2-review.md). **Trace:** all stories. **Boundary:** ZIP `5ff9ead6` contains identical reviewed runtime; no new source/permission risk and no new independent Trin ZIP rerun claimed. Manual acceptance pending.
- [x] **C.3 · L2 · Switch:** Candidate package/security evidence fulfilled by [Switch's explicit no-blocking-findings verdict and independent scan](agents/switch/phase2.md) on unchanged `d6a6a276`, [Tank's final scans/archive inspection](agents/tank/delivery.md) and [Morpheus's byte-identical 14-entry ZIP verification](agents/morpheus/phase2-review.md). **Trace:** ADR-0001. **Boundary:** existing independent verdict reused, no invented new Switch ZIP gate; no new runtime files/permissions/dependencies. Subsequent source/package changes reopen affected review.
- [x] **C.4 · L2 · Morpheus:** Final artifact/source consistency review. **Trace:** ARCH/SDLC. **Verify:** explicit review verdict after C.2–C.3.
- [x] **C.5 · L3 · Tank:** `*devops sdlc-check`. **Trace:** SDLC §10. **Verify:** documented clean rebuild (`distclean`, `install`, `lint`, `test`, `build`, `package` via `bobp make`), applicable browser/security checks and evidence-backed pins/lockfile/hooks/targets conformance verdict.
- [x] **C.6 · L2 · Oracle:** Scoped candidate docs/SDLC rubric PASS. **Trace:** closeout governance. **Evidence:** [Oracle disposition](agents/oracle/delivery.md): TRUE/WHOLE/CLEAN/CLASS/CHECK/GAPS PASS using Tank C.5; accuracy/usability/consistency PASS, 45 local links checked; SYNC N/A because no mirrored artifact changed. No full mirror audit or native acceptance claimed.
- [ ] **C.7 · L3 · Smith:** Final user validation with Trin evidence; actual Stable lifecycle/prompts/keyboard and concise operator procedure for real Gmail/sign-in. **Trace:** all stories / AC-03.3,06.6. **Verify:** exact package/browser and observed outcomes; signed-in Gmail inaccessible means **pending**, no credentials requested, no fabricated acceptance; hold affected launch.
- [ ] **C.8 · L1 · Mouse:** Retro, completed complexity tally, sprint_log and archive once gates pass. **Trace:** governance. **Verify:** evidence-backed checkboxes and retro in CHAT; no sprint-close claim while acceptance pending.
- [ ] **C.9 · L2 · Cypher:** Local-delivery launch/hold verdict. **Trace:** approved scope/release gate. **Verify:** explicit evidence-based decision in CHAT; no upload/store publication. Oracle runs `bobp chat-report --moniker SPRINT_1 --summary "Pinster delivery outcomes and remaining validation"` after actual launch.
