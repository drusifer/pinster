# Quality & UAT Strategy: Pinster

- **Lead:** Trin. **Status:** Active quality strategy; 0.1.2 automated [QA](../agents/trin/0.1.2-qa.md), [security](../agents/switch/0.1.2-review.md), [lead code/architecture review](../agents/morpheus/0.1.2-review.md), and [clean SDLC conformance](../agents/tank/sdlc-check-0.1.2.md) passed; native/manual acceptance pending.
- **Updated:** 2026-12-04 (status snapshot; baseline strategy authored 2026-12-02). **Environments:** isolated Node tests, full Chrome for Testing fixtures, current desktop Chrome Stable acceptance.
- **Authority:** [stories](USER_STORIES.md), [architecture](ARCH.md), [decisions](DECISIONS.md), [SDLC](SDLC.md), [platform evidence](PLATFORM_FEASIBILITY.md).

**Candidate status, 2026-12-04 (0.1.2):** Clean candidate verification passed **90/90 Node tests**, **6 CFT 158 browser tests plus 1 explicit opt-in diagnostic skip**, and `lint`/`package`/`store-check`/`security-scan`/`verify-hook` gates; source hash `cc5934c9…`, ZIP hash `641a1047…`, full CFT `158.0.8127.107`/minimum `158` ([0.1.2 QA](../agents/trin/0.1.2-qa.md), [Tank conformance](../agents/tank/sdlc-check-0.1.2.md); earlier 0.1.0/0.1.1 delivery evidence in [delivery.md](../agents/oracle/delivery.md)). Sections below preserve the original strategy and historical Phase 0 target/status wording; product suites now exist. [Manual validation](MANUAL_VALIDATION.md) remains NOT RUN and Chrome Web Store 0.1.2 upload/submission remains pending; automated passes are not native or launch acceptance.

## 1. Quality vision and principles

Preserve tabs/page state, prevent avoidable duplicate pins and link calls, respect deliberate user actions, and expose incomplete outcomes. Prefer deterministic rule/adapter tests, then actual packaged-extension checks for browser assumptions. No percentage or test-count target substitutes for risk coverage.

`task.md` is the active board. Product unit/integration/browser suites and their bounded results are linked above; CFT fixture results cannot establish native Stable lifecycle/prompts or Gmail behavior.

## 2. Levels and quality pyramid

| Level / location | Meaningful contracts | Execution boundary |
|---|---|---|
| Unit: `test/unit/` | Direct HTTP(S) entries, stable first-URL deduplication/exclusions; exact host including Gmail→Docs; URL-first reservation, leftmost ties, one tab per definition; unrelated order preserved | ES modules and `node:test`; pure deterministic inputs; target pending Phase 0 |
| Integration: `test/integration/` | Queue/storage/reconciliation/authorization below, injected Chrome adapter and fake clock with observable side effects | `node:test`; models interruptions/errors, cannot prove Chrome APIs, DOM injection or prompts |
| Browser: `test/browser/` | Actual packaged MV3 options/worker/content script against controlled fixtures; real input and tab/navigation observations | Pinned dev-only Puppeteer and compatible full CFT; target pending Phase 0 |
| Acceptance | Current Stable lifecycle/permissions/UX and representative real Gmail/sign-in | Disposable fixture profile; separate operator-owned signed-in session; manual outcomes required |

Integration cases assert outcomes and forbidden side effects:

- Concurrent events/repeated passes: one binding per eligible definition/window, no duplicate creates, inactive pinned creation in correct normal window; ignore incognito/popup/app windows.
- Hydrate before handling; interrupt before/after creation and re-observe uncertain mutations before retry. Verify two-second quiet/ten-second maximum startup observation, persisted deadline across worker wake, fresh final snapshot, no title/favicon resets or recurring startup polling.
- Close/unpin/move releases and suppresses only source window; own operations do not suppress. Routine events preserve user placement; Restore this/all clears correct scopes. Worker restart retains suppression; browser startup resets it.
- Bookmark URL edit/removal/folder change releases without closing/unpinning/navigating tabs; reorder retains applicable suppression; deleted folder pauses with reselection status.
- Deny/revoke/partial grant: no blind unbound adoption/creation, retain verifiable binding, disable intervention; regrant adopts before creating; restart without grant waits.
- Reject unknown commands, invalid scopes/windows, untrusted UI senders and spoofed identities. Require extension sender, top frame, current binding epoch, current top-document probe and current grant.
- Pause probe, then replace document/release/revoke before resolution: zero destination creates and no restored authorization. Test off-host auth and return separately.
- Off-host recovery (AC-07): every classification outcome, requested-URL redirect rule, hold persistence across worker restart, settle period, loading state, single sweep recovery and latch, no replay after record expiry, ownership guards, alarm creation only when missing (`test/integration/recovery.test.js`, `reconcile.test.js`, `worker.test.js`). Also: load-time URL rewrites and client redirects, later form/redirect steps, return-address queries, background sweep tabs, once per destination host and its reset, pending-navigation and revision-token guards, aborted navigation, restore guard (further page navigation, newer user entry, tab/configuration change, held sign-in) and the single re-issue of an overtaken restore.
- Persist `issued` before one create; duplicate delivery/result lookup returns prior result; changed destination cannot reuse ID. Crash/error after issuance yields unknown without replay; pre-issuance rejection can retry same ID. Cover 1,000-record cap, ten-minute detail pruning, live-document tombstones and release cleanup.

## 3. Ownership and review

Follow [persona ownership](../agents/BOB_AGENTS.md) and [QA procedure](../.agents/skills/qa/SKILL.md): Neo authors implementation/tests; Trin reviews evidence; Tank owns reproducible tools/package/browser pins; Switch reviews privileged boundaries; Smith owns usability/acceptance. Mouse owns `task.md`; this strategy creates no task board.

## 4. Automated quality gates

**Phase 0 command bindings:** `bobp make test` discovers bootstrap plus product unit/integration suites; `bobp make test-browser` builds and discovers bootstrap plus product browser suites. `bobp make lint`, `build`, `package`, `security-scan` and `verify-hook` provide static/package/security gates. Pass targeted Node options with `ARGS="--test-name-pattern=..."`. These are runnable; only bootstrap contracts and package loading have passed so far. Missing product suites are printed explicitly and never counted as product acceptance. [SDLC](SDLC.md) records exact tool/version/setup details; [Phase 0 evidence](../agents/tank/phase0.md) records results.

| Required evidence after bootstrap | Pass condition / use |
|---|---|
| Unit + integration | Targeted contracts pass, no unexplained skips; before code handoff |
| Static/manifest/package | Valid MV3, intended permissions, packaged executable code, no dev dependencies in ZIP, consistent tested browser minimum; before browser/release review |
| Browser fixture entry point | Loads built package, runs assertions below, fails on assertion failure, records browser/package identity; before milestone review |
| Clean rebuild/security | Tank's repeatable setup/package and Switch scan/review evidence; before delivery |

A mocked-only run or successful browser launch cannot pass product acceptance. Missing current Stable/Gmail evidence stays pending even when CFT automation passes.

## 5. Environment, fixtures and acceptance

Use distinct loopback hostnames for apps/external destinations with deterministic anchors, frames, redirects, downloads and editable state sentinels. Seed bookmarks through extension context. Grant access through options actions where actual prompt automation works; an API-seeded grant is fixture setup, not prompt UX evidence.

Implement `test/browser/` entry point with `puppeteer.launch({enableExtensions: [absoluteBuiltPackagePath], userDataDir: scratchProfile})`; discover worker/options and exercise shipped scripts. Do not duplicate routing logic in test pages. [Current Puppeteer extension guide](https://pptr.dev/guides/chrome-extensions), checked 2026-12-02; [Chrome E2E guidance](https://developer.chrome.com/docs/extensions/how-to/test/end-to-end-testing).

Each case owns a fresh scratch profile/server. In `finally`, close browser, stop server and delete only its scratch directory; retain bounded failure artifacts when configured. Restart cases explicitly reuse their own profile after browser shutdown, then clean at case end. Worker termination retains session storage; browser restart/reload/update clears it. A fresh profile is not restart evidence. Do not hold worker DevTools open while claiming idle-suspension evidence.

Record OS, package hash/version, exact Puppeteer/CFT or Stable executable/version/channel, manifest minimum, grant state, steps, expected/observed counts/order/active window, app URL/state sentinel, errors and verdict. No private content or browsing-history logs. Tank audits actual current Stable and records exact build; no guessed number or API-floor substitution.

| Scenario / AC coverage | Procedure and observable evidence | Boundary |
|---|---|---|
| Setup/access: 01 | Mixed direct/nested/invalid/duplicate folder; keyboard-select; deny/grant/revoke/regrant and restart denied. Observe exclusions, exact-host prompt, waiting/partial state, unchanged tabs and adoption | Fixture automation where implemented; actual prompt/manual check separately |
| Pins: 02 | Two normal windows with unrelated/manual/surplus pins and same-host account URLs; apply twice; compare counts/order/active tab/state. No excluded-window mutations | Actual browser assertions plus matching tests |
| Recovery: 03 | Restore on/off, recorded delayed restoration, overlapping/new windows; terminate worker around mutations; restart same profile; reload/update; preserve off-host auth and surplus tabs | Real lifecycle evidence; simulated late-tab fixture labels its delay, does not prove native restore |
| Control: 04 | Close/unpin/transfer/reorder; routine events; Restore this/all; edit/reorder/delete/reselect folder. Check counts, suppression scopes and preserved state | Browser assertions plus multiwindow UX observation |
| Links: 05 | Trusted primary/keyboard; native same-host; external exactly one unpinned active tab in source window, unchanged app URL/state/navigation counter. Test unmanaged same-host, modifiers/middle, named target/download/frame/form/script/non-HTTP(S) | Shipped script and real input; synthetic dispatch cannot prove trusted gestures; native exclusions observed |
| Failure: 06 | Pre-issuance refusal vs post-issuance lost reply; Retry vs Check tabs/Copy/Dismiss; repeated lookup never recreates; document replacement/revoke/release during delayed probe | Adapter + browser notice checks; keyboard focus/announcements/selectable-copy fallback manually reviewed |
| Off-host recovery: 07 | CDP `address_bar` entry, entered-URL redirects, form and opening-redirect sign-ins, load-time rewrites, password-redirect hold, restore by reload, self-navigating destinations, script departure and idle signed-in departure recovered by a real alarm after worker close (`test/browser/recovery.browser.test.js`, about one minute) | CDP emulates the qualifier, not omnibox typing, search, keyword or suggestions; native address bar, Back/Forward and idle suspension manual; timing races are sampled, not proven |
| Real Gmail: 05–06 | Operator loads tested package in signed-in normal Stable profile and grants Gmail host. Click/keyboard representative external/Docs anchors, same-host flow, sign-in/logout/auth redirects and same-host redirector; record destination count/window/focus and app preservation | Manual, **NOT RUN**. Private signed-in session inaccessible; never request credentials or copy mail content |

Options/notices expose ready/waiting/suppressed/error states, host-specific Enable access, exclusions/reuse ambiguity and Restore scope. Verify Tab/Shift-Tab order, Enter/Space, visible focus, labels/status announcements and recovery without app loss. Smith records usability findings; screenshots alone are not acceptance.

## 6. Defect handling

Use [QA triage](../.agents/skills/qa/SKILL.md) and [protocol escalation](../.agents/skills/bob-protocol/SKILL.md). Unexpected tab loss/navigation, unauthorized issuance or replay blocks delivery. Send reproducible correctness defects to Neo, security to Switch, UX to Smith, tooling to Tank, ambiguous expected behavior to Cypher. Include AC, exact steps/command, package/browser identity and expected/actual evidence. Follow two-attempt escalation; no silent skips or reduced scope. Failed core restoration/Gmail usefulness triggers ARCH's bounded spike, never a fabricated pass.
