# Security Review: Pinster design

- **Verdict:** No blocking findings — design scope only
- **Date/reviewer:** 2026-12-02 / Switch
- **Target:** ARCH sections 2–9; ADR-0001–0004; DOMAIN; six USER_STORIES; planning-status SDLC. No Git revision exists.
- **Assurance:** L1 design review; privileged local browser operations require explicit trust boundaries before code.
- **Findings:** No findings requiring architectural change. No risk acceptance.

## Next Action

| Who | Does what | Trigger |
|---|---|---|
| Mouse | Schedule Phase 0 and bounded implementation/verification | Design gates clear |
| Tank | Establish Git-aware scans, executable staged hook/install-hooks, pinned/locked tooling and package checks | Bootstrap, before application implementation |
| Neo | Implement boundary controls below | Relevant implementation phase |
| Trin | Verify forged/stale/revoked requests and replay/uncertain issuance | Phase acceptance |
| Switch | Review manifest, handlers, storage and actual scans/package | Implementation security gate |

## Scope and Threat Model

Assets: app/tab state, sensitive bookmark URLs/titles, link destinations and configuration/binding integrity. Untrusted inputs: shared DOM anchors, bookmark metadata, delayed content messages and interleaved browser events. Boundaries: page DOM → isolated content script → Chrome-authenticated worker messages; packaged UI commands are separate. Considered spoofing, injection, privilege escalation, disclosure, resource exhaustion and replay/race errors. No backend credentials, runtime shell or filesystem processing is designed.

## Method and Coverage

Manual document review. `gitleaks version` returns **8.30.1**; `git status --short` confirms **not a git repository**. No application/dependencies, Makefile, `.githooks`, accepted-risk file or open findings exist. Git/staged and dependency scans **not run**: no repository/build targets/lockfile exist. Absent hooks are the explicit SDLC Phase 0 prerequisite, not a blocker to this design gate. No browser/Gmail/runtime/CSP test result claimed.

## Area Checklist

| Area | Assessment |
|---|---|
| Input handling/injection | Pass design: parsed HTTP(S) URLs and text-node rendering (ARCH 106–108). Implementation must bound/validate message fields and reject malformed/unsafe schemes. DOM hrefs and relative resolution remain untrusted. |
| Authentication/session | Pass design: Chrome sender document identity and current session bindings replace page identities and old numeric ownership claims. No credential handling. |
| Authorization | Pass design: own sender ID, tab, top frame, current binding/epoch, current host grant and live-document probe; recheck after awaits. Separate packaged UI/content command allowlists, including result/status retrieval. No external messaging or page-event bridge. |
| Secrets/crypto | N/A designed credential/crypto flows. Git-aware secret gate/hook required during bootstrap; no allowlisting. |
| Privacy/storage | Pass design: local folder ID only, session-only operation details, retention/caps, trusted-context settings access. Keep session data inaccessible to content contexts; avoid complete URLs/private content in logs. |
| Errors/logging | Pass design: pre-issuance retry versus unknown/confirmed issuance preserves app and avoids false success. No navigation fallback. |
| Dependencies/supply chain | Bootstrap prerequisite: pin/lock/audit dev tooling; ship packaged runtime only. No dependencies exist to assess. |
| Configuration/build/CI | Pass design: bookmarks/storage/scripting plus optional exact selected HTTP(S) hosts, no broad tabs. Actual manifest/CSP must enforce packaged executable code with no remote execution/eval and only needed resources. Hook/targets pending Phase 0. |
| Files/process/network | N/A runtime filesystem/process execution. Only parsed HTTP(S) becomes a tab. Exact-host routing is explicitly not a security-origin boundary; parent-domain equality never authorizes a request. |
| Business logic/abuse | Pass design: immutable destination keyed to Chrome sender tab/document/gesture; serialized issuance persisted before one create; unknown never repeats; retain replay tombstones for live documents; cap/refuse instead of evicting protection. Test changed destinations, worker interruption, stale result lookups, release/revocation during awaits. |

## Findings and Sign-off

| ID | Finding | Severity | Status | Owner |
|---|---|---|---|---|
| — | No blocking design findings | — | — | — |

Architecture supplies the required boundaries. Controls remain unimplemented; re-review actual code/package and recorded checks before phase acceptance. Rubric self-check: target/assurance, scope, assets/boundaries, all checklist areas, honest scan gaps, named actions and risk status complete. No risk acceptance.

security gate (design): No blocking findings

Severity: Info | Verdict: No blocking findings | Owner: Mouse
