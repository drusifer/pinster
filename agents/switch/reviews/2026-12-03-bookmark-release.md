# Security Review: Bookmark recovery and Web Store candidate 0.1.1

- **Verdict:** No blocking findings in reviewed runtime, privacy copy and local store tooling.
- **Date / reviewer:** 2026-12-03 / Switch.
- **Target:** Working diff from origin/main plus new bookmark module/store tooling/assets; source SHA256 `ca81d678797593ba6dc5ab54bb348f78b576e77eb97904f09cd40172c94914bb`, ZIP SHA256 `163f95a9944ba5f6057089cf4416d5dfaeda42bfea47aa08d2bf46a34c500459`.
- **Assurance:** L2 standard: privileged browser mutations and local URL handling require source/caller review, state/replay checks and independent scans.
- **Findings:** 0 (Critical0, High0, Medium0, Low0, Info0).
- **Related:** Morpheus bookmark decision, Neo bookmark-fix, Trin bookmark-release, Tank ASSETS, Switch previous Phase2/privacy review.

## Next Action

| Who | Does what | By / trigger |
|---|---|---|
| Morpheus | Complete final code/release review against these exact artifact identities | Before conductor submission |
| Bob | Publish/check exact public policy URL and reconcile real authenticated dashboard definitions, certifications and publisher fields | Before actual store submission |
| Switch | Re-review changed runtime/package or materially different dashboard disclosures | If either changes |

## Scope and Threat Model

Reviewed new `extension/background/bookmarks.js`, controller/state/worker changes, manifest/build allowlists and version diff; existing policy/link authorization callers; `tools/store.mjs`, Task additions, SVG/PNG manifest and package inventory; PRIVACY.md, privacy declarations, current listing/reviewer guide and QA/asset evidence. Assets: browser tab identity/state, grants, URL/bookmark privacy and package integrity. Browser navigation events and page messages cross different boundaries; only Chrome-issued eligible top-frame bookmark commits authorize recovery. Considered spoofed/stale navigation, wrong-target mutation, replay after uncertain browser calls, overbroad URL retention, remote executable code, dependency compromise and private fixture leakage. Server authentication/database threats are inapplicable: no service/backend is shipped.

Out of scope: actual publisher login/registration, live private dashboard definitions/certification, upload/review/publication, native Stable/bookmark UI/lifecycle and private Gmail. No account or profile operation, application edit, commit, push or risk acceptance by Switch.

## Method and Coverage

Manual source/diff/caller/data-field review and independent source/ZIP SHA256/inventory inspection. `bobp make security-scan` **PASS at16:34:12**: gitleaks8.30.1,7 history commits (~1.93MB), working-source temporary-index scan (~162.43KB), no leaks; locked `npm audit --audit-level=low` found0 vulnerabilities. The current executable fail-closed staged hook runs `gitleaks git --pre-commit --staged --redact`; core.hooksPath=.githooks and install-hooks binding confirmed. Earlier fabricated-key verification remains valid; hook unchanged. No accepted-risks.json or open findings exist; no expiry/acceptance omitted. `git diff --check` PASS.

Independent Trin evidence is retained rather than rerunning unchanged product tests:50Node PASS,5CFT PASS+1 existing optional diagnostic SKIP, lint/store-check PASS. Store-check compares all19 runtime ZIP entries byte-for-byte with extension source and asset provenance. Earlier author timing timeout remains undiagnosed; later passes do not establish its cause. The separately reproduced configuration-read race has deterministic regression coverage and an actual atomic snapshot correction.

## Area Checklist

| Area | Result |
|---|---|
| Input handling/injection | Pass: HTTP(S) policy, exact-host comparisons, current-frame checks; no new page bridge or dynamic executable input. |
| Authentication/sessions | Pass: browser-session ledgers only; no credential extraction/backend account. Off-host auth sources and redirect/history-qualified commits are excluded. |
| Authorization/access control | Pass: original binding definition/epoch/window, pinned normal non-incognito tab, live grant, active exact document/URL and synchronous revision checks precede create/Back/reload. |
| Secrets/cryptography | Pass: independent history/source scans clean; no scanner bypass/allowlist added. SHA256 used for artifact identity/deduplication, not encryption claims. |
| Data protection/privacy | Pass: trusted local/session storage; early managed NAV filters;256 recovery cap and event-driven ten-minute/binding pruning; existing1000 link-ledger cap. Policy discloses full URL/title sensitivity and variable session lifetimes. |
| Errors/logging | Pass: no URL telemetry/logging added; uncertain operations fail closed. |
| Dependencies/supply chain | Pass: no runtime dependencies; lock diff only root0.1.1 version; exact existing dev pins audited0. |
| Configuration/build/CI | Pass: strict permissions/CSP preserved and webNavigation explicitly allowed; production hosts optional; packaged icons/source only. |
| Files/processes/network | Pass: fixed local artwork/build inputs, scratch profiles and loopback fixture server; execFileSync argument arrays; fixture grants/tool/deps excluded from ZIP. No release runtime fetch/eval/remote script. |
| Business logic/replay | Pass: persisted create-issued before create; unacknowledged creation becomes unknown; issued Back/reload never blindly replayed; newer document/control events cancel old authority. |

## Findings

No findings. Prior preparation concern about unmanaged navigation metadata is resolved in actual final source: worker.js:17 drops unmanaged NAV after hydration; bookmarks.js:16 independently checks raw session ownership before revision/pending writes; seed prunes released-tab entries. Before hydration events may queue temporarily, but unbound observations neither store URLs nor inspect their frames. Atomic `nextApps` publication preserves live host definitions during awaited reads; raw ownership remains available before definitions hydrate.

## Root Causes and Recommendations

No remaining blocking correction. Recovery deliberately occurs after navigation and may reload; policy/listing/options/reviewer text states possible draft/in-memory-state loss. Optional host grants do not constrain browser-wide webNavigation availability; declarations explicitly say so. Privacy copy accurately covers bookmark-tree access, supported hyperlink/click processing, app/navigation URLs and incidental sensitive URL/title values; no blanket no-data, mail-body/credential extraction, universal preservation or telemetry claim.

The proposed Web history/User activity/Website content categories are evidence-backed preparation. Live dashboard definitions, incidental sensitive categories and certifications still require conductor reconciliation before certification. Public policy URL must actually be published and checked. Those external steps are not a runtime security defect and are not completed by this review.

## Sign-off

- **Re-review:** Required if runtime/ZIP changes or authenticated form introduces materially different data definitions.
- **Risk acceptance:** None.
- **Verification:** Independent security scan, actual source/package identities and Trin/Tank evidence as above. No actual store approval, native/Gmail acceptance or certification inferred.
- **Rubric:** Verdict/scope/coverage/all ten areas/next actions/findings/limits checked; no omitted blocking finding or private data.

security gate (phase bookmark0.1.1): No blocking findings

Severity: Info | Verdict: No blocking findings | Owner: Morpheus
