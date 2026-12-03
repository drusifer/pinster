# Morpheus State

## Context
- Pinster epic, 2026-12-02. Init and Smith Gate 1 complete. Product framing: VISION.md / ROADMAP.md; Gate 1: agents/smith/epic-gate1.md.
- Authored docs/DOMAIN.md and docs/ARCH.md as proposed shaping, no stories/code/build changes. Independently opened current official Chrome docs; citations and checked date are in artifacts.
- MV3 worker, local configuration, optional per-app host grants, packaged JS, exact-host supported anchor policy. No universal navigation lock or unverified auth allowlist. App/server redirects pass through; Gmail remains untested.
- Startup adoption: reserve exact-URL pinned matches first, then unused exact-host pins by folder/tab order, one-to-one. Matching manual pins may become managed; never close/reload surplus or nonmatching tabs. No historical ownership/account guarantee. Cypher updated VISION/ROADMAP accordingly.
- Session bindings survive worker suspension, not browser restart/reload/update. Re-derive after restart. DOMAIN covers normal windows, duplicate URLs, edits, suppression/Restore and manual actions.
- Supported release proposal: current desktop Chrome Stable at delivery. Selected chrome.* API floor106; browser.* namespace148 is separate. Tank must choose package minimum consistently; no obsolete-Chrome support promise.
- Phase0 now provides local Git (no commits), task.md, implemented SDLC/toolchain, minimal MV3 scaffold, Node26.3.1/npm11.16.0, Puppeteer26.0.0 dev-only and full CFT Stable158.0.8127.107/minimum158. Earlier absence/preflight references are historical.

## Current Task
- Tasks2.R/C.4 **APPROVE code/local candidate consistency**, 2026-12-03. Actual Phase2 untracked source/tests reviewed against ARCH§9/ADRs/stories; no blocking finding. Detailed concise verdict: agents/morpheus/phase2-review.md.
- Independently computed source/build hashd6a6a2763e68a3b0b60ef0908166b589fe2c0b51168b059ac1b1ead69f10e8af; compared all14 ZIP/source/build entries byte-identical; ZIP5ff9ead664e245a8a449b565e9f48f7e03dac3763f61292b822989c20bf58565. Version0.1.0/minimum158/full CFT158.0.8127.107 consistent.
- Retained Trin31node/4browserPASS1optindiagnosticSKIP, Switch no blockers/scans0, Smith bounded liveUXPASS and Tank clean product bookend. No broad tests repeated by Morpheus. LOOP_IMPL allPASS. Source-vs-opened-tab identity, revision/grant/document guards, unknown non-replay and Phase1 detach guard inspected.
- Full milestone/launch acceptance remains pending native lifecycle/permission and operator Gmail evidence; candidate review is complete. No source changes by this review.
- Task1.R corrected-source review **APPROVE code progression**, 2026-12-03. Delayed-detach finding resolved by source-window guard; inspected regression, conductor-reported red/green, node19/19, normal CFT3PASS/1diagnosticSKIP, scanleaks0/npm0 on source1a69f8cd654dcaa093b1b6f88da9d9f25048df729b98b49957327c82cf2fa26a. Earlier QA/security/Smith reviews plus narrow correction checks suffice; no permissions/storage/UI expansion. No other blocker; no extra review cycle. Native milestone acceptance pending.
- Task0.R **APPROVE readiness**, 2026-12-03: independently inspected actual manifest/module worker/options, package pins/runtime-dependency absence, Task/Make bindings, browser config, run-helper readiness wait, SDLC/PROJECT, and Tank/Trin/Switch phase0 evidence. ARCH/SDLC consistent; no correction required.
- Trin independently passed help/lint/two bootstrap contracts/real full-CFT158 MV3 load; Switch independently passed source/history scan, staged-hook probe and audit0. No broad retest repeated. Product behavior, interactive launch, native Stable lifecycle/prompts and Gmail remain NOT RUN.
- Neo may begin tasks1.1–1.3 now. Phase0 is tooling/scaffold approval, not product acceptance. Required phase1 Trin→Switch→Smith→Morpheus gates remain.
- Mandatory PLAN review complete: **APPROVE**, 2026-12-02. `task.md` matches ARCH/TEST_STRATEGY/SDLC: one Tank Phase0 task, three Phase1 tasks, two Phase2 tasks; reviews are separate, sequential Trin→Switch→Smith UX→Morpheus. Every executable item has owner, level, trace and concrete verification. Tank SDLC conformance bookend and honest pending Stable/Gmail gates are scheduled. No plan correction required.
- `rubric PLAN: SIZE=PASS GATE=PASS VERIF=PASS ALIGN=PASS OWNER=PASS LEVEL=PASS`. Tank bootstrap may start now; Neo waits for Phase0 QA/security/readiness gates.
- Story Step 2 complete (100%), 2026-12-02. Owner approved epic and delegated routine gates after Smith story Gate 1 PASS; no new confirmation needed for this design.
- Added ARCH section9 implementation layout/contracts; added accepted ADR-0001–0004 in docs/DECISIONS.md. No production code/browser work performed.
- Startup observation: adopt immediately, delay fills for two seconds quiet/max ten seconds, persisted deadlines; never delete surplus tabs or poll indefinitely.
- Link ledger: persist issued before one create; unknown outcome is never automatically reissued. Inline preflight Retry vs uncertain Check tabs/Copy link/Dismiss; replay returns recorded state. Current-top-frame scripting result.documentId must match Chrome runtime sender.documentId, plus binding/grant/epoch checks.
- Tool selection: ES modules, node:test, pinned dev-only Puppeteer; no runtime dependencies. Tank found Node26.3.1/npm11.16 and CFT156.0.8078.4; exact setup/minimum/current Stable evidence remains Tank-owned Phase0.
- DOMAIN/ARCH/DECISION self-checks covered; fresh Smith and Switch design reviews are next. Gmail/current Stable/startup delivery evidence remains pending.

## Next Steps
1. Conductor advances candidate documentation/Oracle grooming and Smith/Cypher evidence-based final handoff/hold; code and C.4 artifact consistency are approved.
2. Keep native Stable lifecycle/prompts and operator-owned Gmail/sign-in NOT RUN until actual evidence; no full sprint/launch acceptance claim. Local candidate may be handed off with README/MANUAL_VALIDATION and exact hashes.
3. Tank records actual browser version and sets numeric package minimum consistently before packaging; CFT cache is not claimed current Stable evidence.
4. Morpheus reviews task plan/implementation when requested. If core browser scope fails, route bounded empirical spike through conductor; no nested delegation.
