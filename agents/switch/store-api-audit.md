# Security Audit: Chrome Web Store API v2 Release Pipeline

- **Verdict:** No blocking findings
- **Date / reviewer:** 2026-12-05 (Iteration 4 audit of fail-closed Git release guard `verifyGitReleaseState` + `GIT_CONFIG_*` / `--untracked-files=all` hardening; prior `SEC-001` re-audit 2026-12-05; initial audit 2026-12-04) / Switch
- **Target and version:** Uncommitted Git release guard and policy diff on top of 0.1.2 (`tools/store-api.mjs`, `test/bootstrap/store-api.test.mjs`, `Taskfile.yml`, `agents/PROJECT.md`, `docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, `README.md`). `extension/` (`cc5934c9...`), `package.json`, `package-lock.json`, `Makefile`, and `dist/pinster-0.1.2.zip` (`641a1047...`) verified untouched.
- **Assurance level:** L3 high assurance — release automation handling live Chrome Web Store publishing credentials (`chromewebstore` write scope) and enforcing the standing merge-before-release gate; credential exfiltration or pipeline/git-guard bypass enables supply-chain tampering or unmerged releases.
- **Findings:** 1 total — 0 Open, 1 Fixed (Critical 0, High 1 [`SEC-001`, Fixed], Medium 0, Low 0, Info 2 non-blocking defense-in-depth notes recorded below)
- **Related work:** Trin QA PASS Iteration 4 (`agents/trin/store-api-qa.md`, 106/106 Node tests, `lint`, `store-check`) + Tank hardening for `--untracked-files=all` and `GIT_CONFIG_*` env stripping; prior 0.1.2 security gate (`agents/switch/0.1.2-review.md`).

## Next Action

| Who | Does what | By / trigger |
|---|---|---|
| Bob | Proceed with commit/merge and Chrome Web Store API v2 release pipeline sign-off using Trin QA PASS (`agents/trin/store-api-qa.md`) and this clear security gate. | Next release step |
| Tank | Optional non-blocking hardening: strip all `GIT_*` + `CWS_*` in `sanitizedGitEnv()` and optionally check gitignored stray files in `extension/` during future `store-api.mjs` edits. | Next pipeline refactor |
| Switch | Re-audit only if `tools/store-api.mjs`, `Taskfile.yml`, credentials handling, or dependencies change before release. | On pipeline change |

## Scope and Threat Model

- **In scope:** Uncommitted diff (`git diff HEAD`) across `tools/store-api.mjs`, `test/bootstrap/store-api.test.mjs`, `Taskfile.yml`, `agents/PROJECT.md`, `docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, `README.md`, plus boundary checks on `.gitignore`, `.githooks/pre-commit`, `tools/security.mjs`, `tools/build.mjs`, and untouched guardrails (`extension/`, `package.json`, `package-lock.json`, `Makefile`, `dist/pinster-0.1.2.zip`).
- **Out of scope / Not covered:** Live Google OAuth2 token exchange (`oauth2.googleapis.com/token`), live Chrome Web Store API v2 endpoints (`chromewebstore.googleapis.com`), Developer Dashboard account/IAM permissions, and `extension/` runtime code (verified untouched via `git status` and hash `cc5934c9...`).
- **Assets worth protecting:** Chrome Web Store publishing credentials (`CWS_ACCESS_TOKEN`, service account RSA `private_key` & signed RS256 JWT `assertion`, OAuth `CWS_CLIENT_SECRET` & `CWS_REFRESH_TOKEN`), merge-before-release integrity (clean pushed `main`), packaged extension ZIP integrity (`dist/pinster-<version>.zip` + `.sha256`), and local operator terminal/logs (`build/build.out`, `agents/CHAT.md`).
- **Entry points and trust boundaries:** Environment variables (`CWS_*`, ambient `GIT_*`), local Git config/state (`HEAD`, `refs/remotes/origin/main`, working tree), service account JSON file/string (`CWS_SERVICE_ACCOUNT_FILE` / `CWS_SERVICE_ACCOUNT_JSON`, including `token_uri`), repo build artifacts (`extension/manifest.json`, `dist/*.zip`, `dist/*.zip.sha256`), and remote HTTP responses from token/API endpoints.
- **Threats considered:**
  - *Command/argument injection & Git env spoofing:* Shell interpolation in `execFileSync`/`Taskfile.yml`, option injection (`--`) into `git` argv, ambient `GIT_DIR`/`GIT_WORK_TREE`/`GIT_INDEX_FILE`/`GIT_CONFIG*` spoofing redirecting git checks to a clean clone or hiding untracked files (`status.showUntrackedFiles=no`).
  - *Release-gate bypasses:* Env-var skip flags, CLI `runGit` injection, direct `node tools/store-api.mjs upload|publish` bypassing `Taskfile.yml` preflight, TOCTOU dirtying between `preflight` and `upload`/`publish`, detached `HEAD`, non-`main` branches, unpushed/diverged commits, missing `refs/remotes/origin/main`, symlink tricks, or ignored stray files in `extension/`.
  - *Information disclosure / Credential exfiltration (SSRF & redirects):* Env-var host hijacking, crafted `token_uri`, HTTP redirects on credential-bearing calls, secret leakage into stdout/stderr/`build/build.out`/`CHAT.md`, or secret exposure via shell CLI args (`ps`).
  - *Elevation of privilege / Supply chain:* Requesting write scope for read-only `store-status`; modifying protected `extension/` or lockfiles; introducing third-party dependencies.

## Method and Coverage

- **Reviewed by:** Full line-by-line audit of `git diff HEAD` and complete `tools/store-api.mjs` (846 lines), `Taskfile.yml` (134 lines), new test cases in `test/bootstrap/store-api.test.mjs` (`lines 44-90, 917-1273`), `tools/build.mjs`, `.gitignore`, `tools/security.mjs`, and all policy/doc diffs (`agents/PROJECT.md`, `docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, `README.md`).
- **Tool results (2026-12-05 Git release guard audit):**
  - Mandatory entry checks: `gitleaks 8.30.1` on PATH, `.githooks/pre-commit` executable (`-rwxr-xr-x`) running `gitleaks git --pre-commit --staged --redact`, `git config core.hooksPath` = `.githooks`, `install-hooks` target present in `Taskfile.yml`, `agents/switch/accepted-risks.json` absent (0 accepted risks, 0 expired acceptances), real Git index empty (`git diff --cached --stat` empty), `git diff --check` clean.
  - `bobp make security-scan`: **PASS** (exit 0) — `gitleaks detect --source . --redact` history scan (8 commits) + temporary-index staged scan (~41.92 KB working tree): `no leaks found`; `npm audit --audit-level=low`: `found 0 vulnerabilities`.
  - `bobp make verify-hook`: **PASS** (exit 0) — `Staged hook correctly rejected fabricated credential; real index untouched`.
  - Untouched guardrails check: `git status --short extension/ package.json package-lock.json Makefile` empty; `packageHash('extension')` = `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`; `sha256sum dist/pinster-0.1.2.zip` = `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` (matches `.sha256`); `git status --ignored --short extension/` empty.
- **Not covered:** Live network interaction with Google OAuth2 / Chrome Web Store API v2 endpoints (requires real publisher credentials; explicitly not executed).

## Area Checklist

| Area | What to check | Result |
|---|---|---|
| Input handling and injection | `defaultRunGit` (`tools/store-api.mjs:443-450`) uses `execFileSync('git', args)` with no shell; all 6 git calls use static hardcoded literal arg arrays (`lines 462, 472, 488, 498, 508, 517`) with zero user-controlled argv or `--` injection paths. `Taskfile.yml` `store-*` preconditions/commands are 100% static literals. Dirty filenames and branch names pass through `stripAllControlChars`; SHAs validated by `GIT_SHA_RE` (`/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/i`) before slicing. Prior `CWS_PUBLISHER_ID`/`CWS_ITEM_ID`/`CWS_ACCESS_TOKEN`/manifest checks intact. | **Pass** |
| Git release guard & bypass resistance | `verifyGitReleaseState` (`lines 452-523`) enforces: (1) inside Git work tree, (2) clean `git status --porcelain --untracked-files=all` (overrides repo/user `status.showUntrackedFiles=no`; allows gitignored `build/` & `dist/`), (3) `symbolic-ref --short HEAD` === `main` (rejects detached `HEAD` and non-`main` branches), (4) valid `HEAD` and `refs/remotes/origin/main` SHA-1/SHA-256 commits, (5) `merge-base --is-ancestor HEAD refs/remotes/origin/main`. Enforced in `preflight('upload'|'publish')`, `uploadPackage()`, and `publishItem()` before any ZIP read or network call; zero env-var bypass flags; `runGit` cannot be injected from CLI (`runCli`); `sanitizedGitEnv()` strips `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY`, `GIT_ALTERNATE_OBJECT_DIRECTORIES`, `GIT_CEILING_DIRECTORIES`, `GIT_CONFIG*`, `GIT_CONFIG_KEY_*`, `GIT_CONFIG_VALUE_*`. Read-only `store-status` cleanly exempted. | **Pass** |
| Authentication and sessions | Precedence order (`CWS_ACCESS_TOKEN` > Service Account > OAuth refresh), fail-closed preflight, RS256 RSA verification, `redirect: 'error'` on all 3 `fetchImpl` calls (`lines 337, 371, 394`), and canonical Google token URL pinning (`lines 11-15, 93-120`) remain intact with zero regressions. | **Pass** (`SEC-001` Fixed) |
| Authorization and access control | Least privilege verified: `scopeForCommand('status')` requests `chromewebstore.readonly`; `upload` and `publish` request `chromewebstore`. `store-upload` gates on preflight → `lint` → `test` → `test-browser` → `security-scan` → `package` → `store-check` → re-verified `uploadPackage()`; `store-publish` chains `store-upload` → re-verified `publishItem()`. | **Pass** |
| Secrets and cryptography | Zero secrets/keys/tokens in code, tests (ephemeral `generateKeyPairSync` + `randomBytes`), docs, or git history (`gitleaks` clean across history + ~41.92 KB working tree; `verify-hook` PASS). `verifyGitReleaseState` discards raw git errors (no stderr/env leak) and CLI `catch` redacts `envSecrets`. | **Pass** |
| Data protection and privacy | `stdout` summaries print only item/publisher IDs, authMode, `git=main@<12-hex>`, version, ZIP SHA256, and control-char-stripped status/warnings. `CWS_API_BASE`/`CWS_TOKEN_URL` cannot be overridden via `process.env`. | **Pass** |
| Error handling and logging | `preflight` combines both `gitError` and `configError` cleanly without losing either gate failure (`lines 546-550`); `redactSecrets`, `stripAllControlChars`, `parseErrorSnippet`, and `apiRequest` body-read redaction remain intact. | **Pass** |
| Dependencies and supply chain | Zero new dependencies: `tools/store-api.mjs` imports only Node built-ins (`node:child_process`, etc.) + `./build.mjs`; `package.json` and `package-lock.json` untouched; `npm audit --audit-level=low` = 0 vulnerabilities. | **Pass** |
| Configuration, build, and CI | `.gitignore` ignores `.env`/`.env.*`, `build/`, `dist/`; `.githooks/pre-commit` fail-closed; `Taskfile.yml` preconditions fail fast with updated `origin/main` guidance; `docs/SDLC.md`, `agents/PROJECT.md`, `docs/webstore/SUBMISSION.md`, and `README.md` align with implemented enforcement. | **Pass** |
| Files, processes, and network | `AbortSignal.timeout`, bounded polling, `redirect: 'error'`, canonical token URL pinning, `assertRegularFile` (`lstat`) symlink rejection on `manifest.json`/ZIP/`.sha256`, and `tools/build.mjs` symlink rejection (`filesIn`) all intact. `execFileSync` `ENOBUFS` fails closed. | **Pass** |

## Findings

| ID | Title | Severity | Status | Owner |
|---|---|---|---|---|
| [`SEC-001`](findings/2026-12-04-sec-001-store-api-redirects-and-token-uri.md) | Unblocked HTTP redirects (`redirect: 'follow'`) on credential-bearing requests and unvalidated `token_uri` path/query/port in `tools/store-api.mjs` | High | Fixed | Tank |

### Non-Blocking Defense-in-Depth Notes (Info)

1. **`sanitizedGitEnv()` allowlist/prefix stripping (`tools/store-api.mjs:25-39, 428-441`):** Current blocklist strips all common override vars (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY`, `GIT_ALTERNATE_OBJECT_DIRECTORIES`, `GIT_CEILING_DIRECTORIES`, `GIT_CONFIG*`, `GIT_CONFIG_KEY_*`, `GIT_CONFIG_VALUE_*`). In a future refactor, stripping all `key.startsWith('GIT_')` and `key.startsWith('CWS_')` eliminates any edge-case `GIT_*` blocklist drift (`GIT_GRAFT_FILE`, `GIT_REPLACE_REF_BASE`, `GIT_EXEC_PATH`) and avoids exposing `CWS_*` credentials in the `git` child process environment (low practical risk since local operator already controls `.git/config` and `PATH`).
2. **Gitignored stray files under `extension/` (`tools/store-api.mjs:472`, `tools/build.mjs:45`):** `git status --porcelain --untracked-files=all` intentionally permits gitignored `build/` and `dist/`, so a `.gitignore`-matched file placed directly under `extension/` (e.g., `extension/dist/extra.js`) would be omitted by `git status` while still eligible for `tools/build.mjs` if its extension is allowlisted (currently clean: `git status --ignored --short extension/` is empty; `tools/build.mjs` already blocks `.env`, `.git`, `node_modules`, symlinks, and non-asset extensions). Optionally checking `git status --porcelain --ignored -- extension` in a future pass would close this corner case.

## Sign-off

- **Re-review needed:** Only if `tools/store-api.mjs`, `Taskfile.yml`, credential handling, or dependencies change before release.
- **Risk acceptance:** None.
- **Verification:** `bobp make security-scan` PASS, `bobp make verify-hook` PASS (2026-12-05); Trin independent QA PASS (106/106 Node tests, `lint`, `store-check`, `agents/trin/store-api-qa.md`); protected files (`extension/`, `package.json`, `package-lock.json`, `Makefile`, `dist/pinster-0.1.2.zip`) byte-identical.

security gate (store-api): No blocking findings

Severity: Info | Verdict: No blocking findings | Owner: Bob
