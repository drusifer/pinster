# Phase 1 security gate — Switch

2026-12-03; direct inspection of actual untracked source and tests, not an empty Git diff. Detailed scope/checklist: [review](reviews/2026-12-03-phase1.md).

security gate (phase 1): No blocking findings

- Parsed HTTP(S) and wildcard-host rejection, safe text rendering, packaged-options sender/command checks, current normal-window Restore validation, exact per-host click requests, trusted local/session storage, serialized mutations, preserved tabs/suppression and persist-before-create/unknown non-replay inspected.
- Independent `bobp make security-scan` exit0 at11:29:38: gitleaks no leaks, ~880.87KB working source scanned via temporary index; npm audit0 vulnerabilities. Executable staged hook/core.hooksPath/install target intact. Phase0 hook probe retained; unchanged hook was not retested. Real index empty; no commits, accepted risks or open findings.
- Build source hash `14ca4b2b3990c48ddb950b3a5d334da9ea86b5520bb101db2d2b1c74e0a520e2` matches Neo/Trin evidence. Their automated passes remain bounded evidence; native restore/prompts/idle/reload/update and Gmail are NOT RUN, and milestone/launch acceptance remains pending. Broad CDP diagnostic not counted as solved.
- Phase2 content/link authorization/replay is not implemented and remains its later gate. No application source/dependency changes by Switch.

Next: @Smith Phase1 usability review, then @Morpheus code/contracts review through conductor.

Severity: Info | Verdict: No blocking findings | Owner: Smith
