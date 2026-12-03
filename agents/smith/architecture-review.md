# Smith Gate 2: Implementation architecture

- **Date:** 2026-12-02
- **Verdict:** `*user approve` — document/design Gate 2
- **Authority:** Owner delegated routine team decisions and approvals in CHAT.md at 22:34:36.
- **Scope:** ARCH.md section 9 and supporting contracts against STORY-PIN-01–06; DOMAIN.md, DECISIONS.md and planning SDLC checked. No runtime or browser acceptance.

| ARCH criterion | Result | Evidence |
|---|---|---|
| BOUND | PASS | Worker, pure matching/policy, content script, UI and storage responsibilities are explicit; Chrome owns sessions and sites own navigation. |
| FLOW | PASS | Hydration and serialized mutations, deterministic two-pass adoption, startup observation, and link issuance/result lookup are traceable implementation contracts. |
| FAIL | PASS | Partial/revoked access waits visibly; missing folders preserve tabs; uncertain mutations are re-observed; uncertain link creation is never blindly replayed. |
| USER | PASS | Configuration, scoped Restore, exclusions/reuse, suppression and permission states have clear actions. Recovery retains the original page and provides accessible Retry or Check tabs/Copy link/Dismiss according to outcome certainty. |
| DECS | PASS | Four ADRs explain local MV3, host access, adoption and bounded anchors, with alternatives and acknowledged costs. |
| FEAS | PASS | Tooling is selected, Phase 0 explicitly precedes implementation, and actual Stable/package verification remains required. Planning SDLC is not represented as completed bootstrap. |

Startup first adopts live matches, waits within a bounded observation period before creation, and re-queries at issuance. Late or surplus pins remain open; the design never resets a working app URL or deletes evidence of a race. Delayed restoration acceptance remains tied to recorded browser scenarios (03), rather than the two/ten-second timing alone.

Denied/revoked grants preserve known bindings and tabs while blocking unbound creation and link intervention (01–03). Closing/unpinning/moving releases the binding and suppresses source-window recreation; worker wake does not clear that intent. Restore scope and configuration release preserve page state (04).

Current top-document probing plus binding/grant rechecks reject queued stale requests. The request ledger persists issuance before a single browser call and keeps replay protection; unknown outcomes show uncertainty and manual recovery, not a success claim or another create. Off-host authentication and unsupported gestures retain native behavior (05–06). The browser cannot provide an atomic navigation/create boundary; the design discloses this rather than promising one.

**Blocking corrections:** None. Required delivery evidence remains startup/session recovery, permissions, suppression, controlled stale/error cases, and representative Gmail/sign-in under the recorded Stable build. No tests run: this is a design review with no runtime code.

**Handoff:** Trin establishes the quality/UAT strategy; conductor also collects Switch's independent security design review before Mouse/Phase 0 and implementation.
