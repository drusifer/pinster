# Pinster roadmap

Status: **Sprint 1 complete (2026-12-04) — Pinster `0.1.2` reviewed local & Web Store candidate ready (`*pm launch sprint-1`)**. Epic scope and two-milestone appetite were originally approved by the owner via `*user approve` on 2026-12-02. Read with [VISION.md](VISION.md) and [CHANGELOG.md](CHANGELOG.md). Original shaping sections below are preserved for historical trace; operator-side native Chrome Stable/Gmail validation ([docs/MANUAL_VALIDATION.md](docs/MANUAL_VALIDATION.md)), git commit/push (including 0.1.2 [PRIVACY.md](PRIVACY.md)), and Chrome Web Store draft upload/submission remain pending owner actions and are not claimed as completed.

## Sprint 1 delivery status (`0.1.0` → `0.1.1` → `0.1.2` reviewed candidate)

Sprint 1 delivered both original milestones plus owner-requested off-host pin recovery and a Chrome Web Store submission kit across three increments:

| Increment | Scope delivered | Status & evidence |
|---|---|---|
| `0.1.0` | **Milestone 1 (Dependable pins) & Milestone 2 (Preserve the app):** bookmark-folder selection and exclusion reporting, ordered managed pins per normal window, exact-URL-first then leftmost exact-hostname adoption, suppression/Restore controls, per-hostname optional site access, and isolated content-script external-link diversion with inline recovery. | Implemented and verified in Sprint 1 Phases 0–2; superseded by `0.1.2`. |
| `0.1.1` | Guarded direct external `auto_bookmark` recovery (`webNavigation` permission) and initial Chrome Web Store kit (`PRIVACY.md`, `docs/webstore/*`, icons, screenshots, `store-prepare`/`store-check`). | Verified in CFT 158; loaded into owner's unsubmitted Web Store draft; recovery model superseded by `0.1.2` (ADR-0005). |
| `0.1.2` | **Unified off-host pin recovery (ADR-0005):** explicit bookmark/address-bar recovery plus 30-second periodic background catch-all sweep (`alarms` permission), reload-restore to last verified app URL (`tabs.update`, removing `tabs.goBack`), sign-in preservation (redirects, forms, multi-step sign-in chains, unsolicited app-host return URL queries, unknown-history holds), overtaken-navigation single re-issue guard, and updated options/privacy/Web Store kit & recaptured screenshots. | **Reviewed candidate ready** — `minimum_chrome_version: "158"`, source SHA256 `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`, ZIP `dist/pinster-0.1.2.zip` SHA256 `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` (19/19 byte-identical runtime entries). |

**Sprint 1 closeout verification (2026-12-04):**
- **QA (Trin):** PASS — 90/90 Node unit/integration tests, 6 PASS + 1 explicit opt-in diagnostic SKIP in full Chrome for Testing `158.0.8127.107`, `lint`, `store-check` ([agents/trin/0.1.2-qa.md](agents/trin/0.1.2-qa.md)).
- **Security (Switch):** PASS — `No blocking findings`, `gitleaks` 0 / `npm audit` 0, `verify-hook` PASS ([agents/switch/0.1.2-review.md](agents/switch/0.1.2-review.md)).
- **Lead review (Morpheus):** APPROVE — `LOOP_IMPL` all PASS ([agents/morpheus/0.1.2-review.md](agents/morpheus/0.1.2-review.md)).
- **SDLC conformance (Tank):** PASS — clean `distclean`→`store-check` deterministic rebuilds matching source/ZIP hashes ([agents/tank/sdlc-check-0.1.2.md](agents/tank/sdlc-check-0.1.2.md)).
- **Docs groom (Oracle):** PASS — `SDLC` and `DECISION (ADR-0005)` rubrics PASS, 136/136 links valid ([agents/oracle/0.1.2-groom.md](agents/oracle/0.1.2-groom.md)).
- **Bounded UX/UAT (Smith):** PASS — live CFT 158 options & recovery probes, 3/3 recaptured 0.1.2 store PNGs visually verified, `UAT` and both `LESSON` rubrics PASS ([agents/smith/sprint1-uat.md](agents/smith/sprint1-uat.md)).
- **Board & metrics (Mouse):** Reconciled (40 unique completed items: 2×L1, 17×L2, 21×L3, 0×L4).

**Honest release boundary (owner-side pending, NOT claimed complete):**
- Operator manual validation on native Chrome Stable: startup/session restore (on/off/delayed), native site-access allow/deny/revoke/regrant prompts, natural idle worker suspension, native bookmark-bar/address-bar/Back-Forward UI, screen-reader speech output, and real signed-in Gmail / live provider sign-in checks ([docs/MANUAL_VALIDATION.md](docs/MANUAL_VALIDATION.md)).
- Owner `git commit` and `git push` (including updated 0.1.2 [PRIVACY.md](PRIVACY.md) so the public privacy URL reflects 0.1.2).
- Authenticated Chrome Web Store dashboard upload of `dist/pinster-0.1.2.zip` (replacing the 0.1.1 draft), live privacy-definition verification, and submission for review ([docs/webstore/SUBMISSION.md](docs/webstore/SUBMISSION.md)).

## Sprint 2 / Post-Sprint 1 Backlog (from Sprint 1 Retro)

Prioritized candidate items collected from all team Sprint 1 retrospectives (no Sprint 2 commitment or schedule is implied until owner approval):

### Owner Immediate & Post-Launch External Actions (Separate from Sprint 2 Engineering Gates)
1. **Native Chrome Stable & real Gmail manual validation:** Run and record [docs/MANUAL_VALIDATION.md](docs/MANUAL_VALIDATION.md) on native desktop Chrome Stable. *(Owner)*
2. **Commit/push 0.1.2 & publish `PRIVACY.md`:** Commit and push reviewed 0.1.2 sources/docs so the public GitHub `PRIVACY.md` URL matches the 0.1.2 package. *(Owner)*
3. **Web Store draft upload, live privacy check & item ID record:** Replace 0.1.1 in the existing Web Store draft with `dist/pinster-0.1.2.zip`, verify live Web Store privacy definitions on submit (*Switch*), submit for review, and record the final Web Store item ID and live review outcome in [docs/webstore/SUBMISSION.md](docs/webstore/SUBMISSION.md) (*Oracle*).
4. **Archive Sprint 1 board:** Archive root `task.md` to `docs/sprints/TASK_SPRINT1.md` post-launch (*Mouse*).

### Priority 1 — Security & Recovery Hardening
1. **`hostname(returnURL)` defense-in-depth assertion before `tabs.update`:** Add an explicit local hostname check on `returnURL` immediately before issuing `tabs.update` in `extension/background/recovery.js` (*Switch, Morpheus, Neo, Mouse*).
2. **Real-world sign-in & fast-redirect monitoring:** Monitor script-started sign-in edge cases after live usage (*Morpheus*), and revisit sub-15ms destination redirects only if reported in real usage (*Neo*).

### Priority 2 — UX & HCI Polish (Smith's 4 Sprint 1 HCI/UAT Items)
1. **Friendly window ordinals:** Replace raw Chrome integer `windowId` labels (`Window 380291971 — this window`) with 1-based human-friendly labels (`This window`, `Other window 2`) in `extension/ui/options.js` and updated store screenshots (*Smith*).
2. **Distinct off-host status suffixes:** Differentiate a pin held for sign-in (`Held for sign-in`) from a pin latched after catch-all recovery (`Away from app; catch-all paused for this site`) instead of sharing generic `Currently away from the app hostname` (*Smith*).
3. **Scannable boundary & state-loss disclosure:** Replace the dense 112-word third `.boundary` paragraph in `extension/ui/options.html` with concise bulleted highlights or a structured collapsible `<details>` with a prominent unsaved-state-loss callout (*Smith*).
4. **Dedicated per-sprint UAT plan artifact:** Add `docs/sprints/UAT_PLAN_SPRINT<N>.md` for future sprints alongside [docs/TEST_STRATEGY.md](docs/TEST_STRATEGY.md) and [docs/MANUAL_VALIDATION.md](docs/MANUAL_VALIDATION.md) (*Smith*).

### Priority 3 — CI, Test Automation & Release Tooling (Owner-Approved)
1. **GitHub Actions headless CI:** Add owner-approved CI workflow running Node + CFT 158 tests, lint, security scan, and packaging (pinning `actions/checkout >= v6.0.3` for SHA-256 Git repository compatibility) (*Trin, Tank, Mouse*).
2. **Optional `xdotool`/Xvfb native-UI spike:** Timeboxed spike to evaluate automating real omnibox/bookmark-bar UI input beyond CDP transition emulation (*Trin*).
3. **Chrome Web Store v2 API upload automation:** Evaluate automated draft uploads via Chrome Web Store v2 API once the first item ID is assigned (*Tank*).

### Priority 4 — Sprint Process & Product Hygiene
1. **Decouple external owner/store milestones from sprint-close gates:** Track owner-authenticated dashboard/publication tasks separately from engineering sprint-close acceptance criteria in Sprint 2 (*Mouse, Cypher*).
2. **Explicit navigation/sign-in & release-doc ACs:** Include explicit acceptance criteria for real-world navigation/sign-in edge cases and keep [CHANGELOG.md](CHANGELOG.md) and `docs/webstore/*` synchronized on every version bump (*Cypher*).

---

## Proposed appetite (Original Epic Shaping — 2026-12-02)

Budget at most two small delivery milestones, intended to map to two small sprints after shaping and SDLC setup. This is a proposed investment ceiling, not an estimate or user-agreed schedule; sprint duration and dates are unset. Retain the complete everyday-tools outcome before adding convenience features. If navigation or startup behavior exceeds this appetite, stop to narrow scope or seek a revised budget.

| Milestone | User outcome and boundary | Proposed exit evidence |
|---|---|---|
| 1 — Dependable pins | Choose one folder and obtain ordered managed pins in normal windows, including startup and new windows. Reuse/adopt matching app pins under VISION.md's proposed rule; respect unrelated pins and deliberate closure. Provide Restore and recoverable folder errors. | Demonstrate selection, new/existing windows, session restore on/off, exact-URL-first then deterministic one-to-one same-host adoption without resetting in-app state, surplus tabs retained, repeated URLs/reconciliation without avoidable extra pins, close/Restore behavior, and no modification of unrelated tabs. Record results and remaining limitations. |
| 2 — Preserve the app | Same-host link navigation stays inside a managed pin; external links open unpinned tabs. Deliver the approved authentication rule and explain permission-related limits. | Demonstrate same-host and external links, Gmail-to-external navigation, separation of Gmail and Docs, the approved sign-in/redirect cases, and permission denied/revoked recovery. Confirm restoration still works. Record evidence; do not infer coverage from API documentation alone. |

Milestone 1 can be demonstrated independently. Both milestones are required for the complete initial product promise. A representative browser demonstration is future delivery evidence, not an instruction to test a live browser during shaping.

Milestone 1 includes the proposed per-app site-access prerequisite: setup, startup rediscovery/restoration, and Restore for an unbound app wait until its hostname access is granted. Denial/revocation preserves existing tabs and verifiable session bindings; do not create blind duplicates. Show which apps are waiting, explain that Restore cannot bypass access, and demonstrate recovery after a grant. This condition is part of the owner's final scope decision.

## Risks to resolve before story breakdown (Historical Shaping Record)

| Risk | Shaping question and owner | Required evidence or response |
|---|---|---|
| Restoration races and adoption | Morpheus: how can startup reuse pinned apps by exact-URL-first then one-to-one hostname/pinned-order matching under VISION.md's proposed rule, despite no durable per-tab ownership guarantee? | Explicit lifecycle/matching boundaries and restart re-derivation. Disclose that matching manual pins may be adopted, same-host assignments do not identify accounts, and surplus tabs remain untouched; identify any bounded spike needed. |
| App navigation coverage | Morpheus: what link and navigation behavior can preserve the app without duplicate tabs, unwanted history, or broken in-app actions? | Document supported behavior and unsupported mechanisms. Treat unresolved critical coverage as a spike trigger. |
| Authentication crosses hostnames | Morpheus with Smith: how can supported external user link gestures preserve Gmail while authentication/server redirects pass through? | Define supported gestures and limits for owner approval without a universal navigation lock or unverified provider allowlist; do not classify all Google properties as internal or claim Gmail/authentication has been tested. |
| Site access and Chrome restrictions | Tank/Morpheus: which permissions and page restrictions affect the promise? | Platform feasibility review, least-access recommendation, and permission-failure expectations. Treat per-site access as a technical risk until reviewed. |
| Current platform compatibility | Morpheus/Tank: which current Chrome baseline supports the necessary Manifest V3 APIs and service-worker lifecycle? | Verify against current official Chrome documentation and state the supported baseline. No MV2 background-page or legacy plugin approach. |
| Configuration changes and duplicates | Morpheus with Smith: how do folder edits, repeated URLs, missing folders, and user unpin/move actions reconcile safely? | An explicit non-destructive lifecycle with observable results, consistent with closure and unmanaged-pin boundaries. |

No production architecture or technical feasibility is approved here. API documentation can inform shaping; it does not establish runtime behavior. Critical unknowns must be resolved or made explicit scope decisions before stories begin.

## Next gates (Completed in Sprint 1)

1. Smith validates the problem, proposed scope, and appetite. *(Done — Sprint 1 shaping)*
2. Morpheus shapes the domain/system boundaries and identifies any necessary spike. *(Done — Sprint 1 architecture)*
3. Tank reviews platform feasibility and the path to a reproducible build. *(Done — Sprint 1 SDLC)*
4. Smith performs final shaping review; the owner receives concrete unresolved product choices and the proposed appetite for approval. *(Done — 2026-12-02)*
5. After shaping approval and creation of `docs/SDLC.md`, move to story planning. *(Done — Sprint 1 delivered `0.1.2` reviewed candidate)*
