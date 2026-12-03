# Pinster epic Gate 2 — final shaping review

Smith, 2026-12-02. Reviewed VISION.md, ROADMAP.md, docs/DOMAIN.md, docs/ARCH.md, docs/PLATFORM_FEASIBILITY.md, docs/SDLC.md, and prior Gate 1 against DOMAIN/ARCH templates and LOOP_EPIC.

**Verdict: PASS final shaping document review; recommend the bounded shape for final human scope approval.** No story breakdown until that approval. This is not browser, Gmail, restoration, build, release, or owner acceptance; no runtime execution was performed.

| DOMAIN | Result | Evidence |
|---|---|---|
| LANG | PASS | Folder, app definition, binding, suppression, and managed/unmanaged terms have context-specific definitions; no fictional code mappings. |
| BOUND | PASS | Chrome owns sessions/authentication; Pinster owns local desired pins and bounded links; integrations and non-goals are explicit. |
| INVAR | PASS | Configuration/window boundaries, one-to-one adoption, preservation, ordering, suppression, and grant guard are explicit. Asynchronous tab operations are reconciled rather than claimed atomic. |
| STATE | PASS | Startup, worker suspension, close/unpin/move, redirects, Restore, and missing-folder transitions are defined. Missing apps wait visibly without access; grant resumes reconciliation. |
| EVENT | PASS | Conceptual occurrences identify payloads and consumers without inventing an event bus. |

| ARCH | Result | Evidence |
|---|---|---|
| BOUND / FLOW | PASS | Component ownership and adoption/restart/link flows are traceable. |
| FAIL / USER | PASS | Observable failures and recovery preserve tabs and page state; product scope now carries the access prerequisite. |
| DECS | PASS | MV3, exact-host routing, optional access, adoption, and redirect trade-offs are defended. |
| FEAS | PASS for shaping | Tank's official-document review supplies platform/permission evidence, release baseline policy, and required Phase 0; planning SDLC makes absent build evidence explicit. |

`rubric LOOP_EPIC: FRAME=A APPET=A BOUNDS=S DOMAIN=A DERISK=A`

The user problem/value and proposed two-milestone ceiling are explicit. Boundaries prevent expansion into a general tab manager. Domain language and lifecycles are coherent. Current official MV3 documentation was verified by Morpheus/Tank; this review assesses their recorded evidence without independently validating Chrome. DERISK is acceptable rather than strong: no empirical startup/Gmail results or completed spike exist, and no critical missing API primitive is reported for this bounded proposal.

The initial scope consistency gap was corrected during this review: VISION now exposes per-host access as a prerequisite for setup/startup/restoration and link protection; ROADMAP milestone 1 requires waiting/recovery evidence; DOMAIN invariant 9 and its Missing app guard prevent blind creation without access. Existing tabs and verifiable session bindings survive denial/revocation; Restore cannot bypass access. ARCH now correctly distinguishes the existing planning SDLC from pending build bootstrap. No blocking document correction remains.

Final human decisions through the conductor:

- One folder, direct HTTP(S) children, normal non-incognito windows, local configuration, and exact-host routing.
- Ordinary trusted, unmodified primary/keyboard top-level anchors only; app/server redirects pass through and unsupported mechanisms keep native behavior. Direct cross-host sign-in anchors can open separately; same-host redirectors can still leave the app. This is not a universal navigation lock.
- Per-host access prerequisite and honest site-wide access disclosure; denied/revoked apps can wait for access, including after restart. If unconditional restoration without grants is required, return that scope decision to Morpheus/Tank rather than silently add broader permission.
- Exact-URL-first then deterministic same-host pinned-order adoption, including matching manual pins; preserve surplus tabs and in-app page state. Same-host account identity and historical ownership are not guaranteed.
- Close/unpin/move suppression until Restore/startup, independent new-window sets, and the two-small-milestone appetite with no agreed dates/duration.

Both dependable restoration and useful Gmail external-link/sign-in behavior remain required delivery outcomes. PLATFORM_FEASIBILITY's browser matrix must demonstrate them on recorded current desktop Chrome Stable with access/restart/worker cases. If useful core cases fail or a stronger guarantee is requested, use ARCH's bounded spike/escalation path and return any scope reduction to the owner. Do not silently drop Gmail, reset working apps, close surplus tabs, or ship broken sign-in to meet appetite. No owner `*user approve` is issued by this reviewer.
