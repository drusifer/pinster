# Security Audit: Chrome Web Store API v2 Release Pipeline

- **Verdict:** No blocking findings
- **Date / reviewer:** 2026-12-05 (re-audit after `SEC-001` & hardening fixes; initial audit 2026-12-04) / Switch
- **Target and version:** Uncommitted Chrome Web Store API v2 release pipeline changes on top of 0.1.2 (`tools/store-api.mjs`, `Taskfile.yml`, `test/bootstrap/store-api.test.mjs`, `.gitignore`, and doc diffs in `docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, `README.md`). `extension/`, `package.json`, `package-lock.json`, and `Makefile` verified untouched.
- **Assurance level:** L3 high assurance — release automation handling live Chrome Web Store publishing credentials (`chromewebstore` write scope); credential exfiltration or pipeline tampering enables supply-chain takeover of the distributed browser extension.
- **Findings:** 1 total — 0 Open, 1 Fixed (Critical 0, High 1 [`SEC-001`, Fixed], Medium 0, Low 0, Info 0; all 3 prior Low/Info hardening notes also implemented and verified)
- **Related work:** Trin QA PASS Iteration 3 (`agents/trin/store-api-qa.md`, 104/104 Node tests, `lint`, `store-check`); prior 0.1.2 security gate (`agents/switch/0.1.2-review.md`).

## Next Action

| Who | Does what | By / trigger |
|---|---|---|
| Bob | Proceed with Chrome Web Store API v2 release pipeline sign-off using Trin QA PASS (`agents/trin/store-api-qa.md`) and this clear security gate. | Next release step |
| Switch | Re-audit only if `tools/store-api.mjs`, `Taskfile.yml`, credentials handling, or dependencies change before release. | On pipeline change |

## Scope and Threat Model

- **In scope:** `tools/store-api.mjs`, `Taskfile.yml`, `Makefile`, `test/bootstrap/store-api.test.mjs`, `.gitignore`, `.githooks/pre-commit`, `tools/security.mjs`, `tools/{build,store}.mjs` integration boundary, and doc diffs (`docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, `README.md`).
- **Out of scope / Not covered:** Live Google OAuth2 token exchange (`oauth2.googleapis.com/token`), live Chrome Web Store API v2 endpoints (`chromewebstore.googleapis.com`), Developer Dashboard account/IAM permissions, and `extension/` runtime code (verified untouched via `git status`).
- **Assets worth protecting:** Chrome Web Store publishing credentials (`CWS_ACCESS_TOKEN`, service account RSA `private_key` & signed RS256 JWT `assertion`, OAuth `CWS_CLIENT_SECRET` & `CWS_REFRESH_TOKEN`), packaged extension ZIP integrity (`dist/pinster-<version>.zip` + `.sha256`), and local operator terminal/logs (`build/build.out`, `agents/CHAT.md`).
- **Entry points and trust boundaries:** Environment variables (`CWS_*`), service account JSON file/string (`CWS_SERVICE_ACCOUNT_FILE` / `CWS_SERVICE_ACCOUNT_JSON`, including `token_uri`), repo build artifacts (`extension/manifest.json`, `dist/*.zip`, `dist/*.zip.sha256`), and remote HTTP responses from token/API endpoints.
- **Threats considered:**
  - *Information disclosure / Credential exfiltration (SSRF & redirects):* Env-var host hijacking, crafted `token_uri` host/userinfo/path/port/query/fragment confusion, HTTP 307/308/302 redirect forwarding of POST secret bodies or Bearer headers, secret leakage into stdout/stderr/`build/build.out`/`CHAT.md`, or secret exposure via shell CLI args (`ps`).
  - *Injection & Tampering:* Shell injection via `Taskfile.yml` preconditions/commands, URL path traversal via `CWS_PUBLISHER_ID` / `CWS_ITEM_ID`, manifest version path traversal / header injection, terminal escape injection from API responses, symlink substitution on repo artifacts, or uploading a stale/tampered ZIP bypassing `.sha256` or local quality gates.
  - *Elevation of privilege:* Requesting write scope for read-only `store-status`; bypassing `lint`/`test`/`test-browser`/`security-scan`/`package`/`store-check` before `store-upload`/`store-publish`.
  - *Denial of service / Supply chain:* Unbounded network hangs or async polling loops; introducing third-party runtime/dev dependencies.
  - *Repudiation:* N/A for local CLI script (Google Cloud / Chrome Web Store audit logs own remote publish audit trails).

## Method and Coverage

- **Reviewed by:** Full line-by-line re-audit of updated `tools/store-api.mjs` (692 lines), `test/bootstrap/store-api.test.mjs` (908 lines), `docs/webstore/SUBMISSION.md`, plus retained verification of unchanged `Taskfile.yml`, `.gitignore`, `Makefile`, `.githooks/pre-commit`, `tools/security.mjs`, `docs/SDLC.md`, and `README.md`.
- **Tool results (2026-12-05 re-audit):**
  - Mandatory entry checks: `gitleaks 8.30.1` on PATH, `.githooks/pre-commit` executable (`-rwxr-xr-x`) running `gitleaks git --pre-commit --staged --redact`, `git config core.hooksPath` = `.githooks`, `install-hooks` target present in `Taskfile.yml`, `agents/switch/accepted-risks.json` absent (0 accepted risks, 0 expired acceptances), real Git index empty (`git diff --cached` empty).
  - `bobp make security-scan`: **PASS** (exit 0) — `gitleaks detect --source . --redact` scanned 22 commits (~3.37 MB): `no leaks found`; temporary-index staged scan (`git add -A` + `gitleaks git --pre-commit --staged --redact`) scanned ~116.16 KB: `no leaks found`; `npm audit --audit-level=low`: `found 0 vulnerabilities`.
  - `bobp make verify-hook`: **PASS** (exit 0) — `Staged hook correctly rejected fabricated credential; real index untouched`.
  - Untouched check (`git status --short extension/ package.json package-lock.json Makefile`): empty (all untouched).
- **Not covered:** Live network interaction with Google OAuth2 / Chrome Web Store API v2 endpoints (requires real publisher credentials; explicitly not executed).

## Area Checklist

| Area | What to check | Result |
|---|---|---|
| Input handling and injection | `CWS_PUBLISHER_ID` validated by `/^[A-Za-z0-9][A-Za-z0-9._-]*$/` + `!includes('..')` in `resolveConfig` & `itemPath` + `encodeURIComponent`; `CWS_ITEM_ID` validated by `/^[a-p]{32}$/`; `CWS_ACCESS_TOKEN` rejects `/[\u0000-\u0020\u007f\s]/` (`tools/store-api.mjs:190`); `extension/manifest.json` version validated by `/^\d+\.\d+\.\d+(\.\d+)?$/`; `Taskfile.yml` `store-*` preconditions/commands are 100% static literals with zero shell interpolation. | **Pass** |
| Authentication and sessions | Precedence order (`CWS_ACCESS_TOKEN` > Service Account > OAuth refresh), fail-closed preflight on missing/partial/dual auth, RS256 JWT signs with RSA-verified key (`asymmetricKeyType === 'rsa'`), omits `sub`, 3600s `exp`, `aud` matches token URL. `SEC-001` fixed: `redirect: 'error'` on all 3 `fetchImpl` calls (`lines 319, 353, 376`) and canonical Google token URL pinning (`lines 10-13, 75-102`). | **Pass** (`SEC-001` Fixed) |
| Authorization and access control | Least privilege verified: `scopeForCommand('status')` requests `chromewebstore.readonly`; `upload` and `publish` request `chromewebstore`. `store-upload` gates on `lint` → `test` → `test-browser` → `security-scan` → `package` → `store-check`; `store-publish` chains `store-upload`. | **Pass** |
| Secrets and cryptography | Zero secrets/keys/tokens in repo, tests (ephemeral runtime `generateKeyPairSync` + `randomBytes`), or git history (`gitleaks` clean across 22 commits + ~116.16 KB staged working tree; `verify-hook` PASS). Secrets read only from `process.env`/file, never passed via CLI args (`ps`-safe). Standard `RSA-SHA256` (RS256) and `sha256` ZIP verification. `SUBMISSION.md:44` advises storing `CWS_SERVICE_ACCOUNT_FILE` outside repo with `0600` permissions. | **Pass** |
| Data protection and privacy | `stdout` summaries print only item/publisher IDs, authMode, version, ZIP SHA256, and store status/warnings (stripped of control chars via `stripAllControlChars`). `CWS_API_BASE`/`CWS_TOKEN_URL` cannot be overridden via `process.env`. | **Pass** |
| Error handling and logging | `redactSecrets` (`lines 48-73`) scrubs raw and `encodeURIComponent`-expanded secrets, PEM private keys, Bearer tokens, JSON/form token fields, and C0/C1/ESC control chars (preserving LF); `parseErrorSnippet` (`line 274`) strips all control chars before 500-char slice; `apiRequest` (`lines 384-389`) wraps `response.text()` in redacted `try/catch`; malformed HTTP 200 token responses (`parseTokenJsonResponse`) and failed `CWS_SERVICE_ACCOUNT_FILE` reads leak no raw bodies/secrets; CLI `catch` redacts `envSecrets`. | **Pass** |
| Dependencies and supply chain | Zero new dependencies: `tools/store-api.mjs` imports only Node built-ins + `./build.mjs`; `package.json` and `package-lock.json` untouched; `npm audit --audit-level=low` = 0 vulnerabilities. | **Pass** |
| Configuration, build, and CI | `.gitignore` ignores `.env`/`.env.*` (no allowlist); `.githooks/pre-commit` fail-closed; `Taskfile.yml` enforces `puppeteer` + `preflight` preconditions fail-fast before running heavy tasks; ZIP `.sha256` sidecar format, basename, and SHA-256 digest verified before upload. | **Pass** |
| Files, processes, and network | `AbortSignal.timeout` (`30s` API, `120s` upload), bounded polling (`maxPolls = 30`), `redirect: 'error'` on all `fetchImpl` calls (placed after `...init` in `apiRequest:376`), `validateGoogleTokenUrl` pins exact `https://oauth2.googleapis.com/token` & `https://accounts.google.com/o/oauth2/token` with empty port/search/hash/userinfo, `validateOverrideUrl` rejects non-loopback HTTP & userinfo, and `assertRegularFile` (`lstat`, `lines 451-480`) rejects symlinks/non-regular files for `manifest.json`, ZIP, and `.sha256`. | **Pass** (`SEC-001` Fixed) |
| Business logic and abuse cases | Fails closed unless `uploadState === 'SUCCEEDED'`; `formatPublishSummary` does not assume `PENDING_REVIEW` equals published; `store-upload` and `store-publish` cannot skip local quality/security/package gates via Task. | **Pass** |

## Findings

| ID | Title | Severity | Status | Owner |
|---|---|---|---|---|
| [`SEC-001`](findings/2026-12-04-sec-001-store-api-redirects-and-token-uri.md) | Unblocked HTTP redirects (`redirect: 'follow'`) on credential-bearing requests and unvalidated `token_uri` path/query/port in `tools/store-api.mjs` | High | Fixed | Tank |

## Root Causes and Verification Summary

- **`SEC-001` (Fixed & Verified):** Tank added `redirect: 'error'` to all 3 `fetchImpl` calls (`tools/store-api.mjs:319, 353, 376` — after `...init` in `apiRequest`) and pinned `validateGoogleTokenUrl` (`lines 10-13, 75-102`) to `https://oauth2.googleapis.com/token` and `https://accounts.google.com/o/oauth2/token` with empty port/search/hash/credentials, backed by loopback `307`/`302` redirect and `token_uri` regression tests (`test/bootstrap/store-api.test.mjs:627, 691-793`).
- **Hardening items (all 3 Implemented & Verified):**
  1. `CWS_ACCESS_TOKEN` control-char rejection (`/[\u0000-\u0020\u007f\s]/`, `tools/store-api.mjs:190`, tested lines `796-804`).
  2. Terminal escape stripping (`stripAllControlChars` + `redactSecrets` C0/C1/ESC filter), URL-encoded secret expansion, and `apiRequest` body-read error redaction (`tools/store-api.mjs:44-73, 274, 384-389, 624, 648, 665`, tested lines `806-844`).
  3. `assertRegularFile` (`lstat`) symlink/non-regular file rejection for `extension/manifest.json`, ZIP, and `.sha256` (`tools/store-api.mjs:451-480`, tested lines `846-858`) + `docs/webstore/SUBMISSION.md:44` `0600` outside-repo guidance.

## Sign-off

- **Re-review needed:** Only if `tools/store-api.mjs`, `Taskfile.yml`, credential handling, or dependencies change before release.
- **Risk acceptance:** None.
- **Verification:** `bobp make security-scan` PASS, `bobp make verify-hook` PASS (2026-12-05); Trin independent QA PASS (104/104 Node tests, `lint`, `store-check`, `agents/trin/store-api-qa.md`).

security gate (store-api): No blocking findings

Severity: Info | Verdict: No blocking findings | Owner: Bob
