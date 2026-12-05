# Trin QA Report — Chrome Web Store API v2 Make/Task Targets

- **Date:** 2026-12-05 (Iteration 3 — Post-`SEC-001` & Hardening Re-verification)
- **Scope:** `tools/store-api.mjs`, `Taskfile.yml`, `Makefile`, `test/bootstrap/store-api.test.mjs`, and doc diffs (`docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, `README.md`).
- **Verdict:** **PASS** (bounded automated QA scope) → hand off to `@Switch *sec audit SEC-001`. All iteration-1 QA defects (D1–D5), advisories, Switch `SEC-001` fixes, and hardening changes verified with zero regressions.

## 1. Independent Command & Artifact Verification (Iteration 3)

All gates executed sequentially via `bobp make` (never bare `make`, never piped):

| Check | Command | Observed Result |
|---|---|---|
| Lint | `bobp make lint` | **PASS** (exit 0); JS `--check` (including `tools/store-api.mjs` & `test/bootstrap/store-api.test.mjs`) and MV3 constraints passed |
| Node tests | `bobp make test` | **PASS** (exit 0); **104/104 passed, 0 failed, 0 skipped** (2 bootstrap files / 16 tests [2 existing + 14 `store-api.test.mjs`], 7 product files / 88 tests [3 unit + 85 integration]) |
| Store check | `bobp make store-check` | **PASS** (exit 0); `v0.1.2`, ZIP SHA256 `641a1047...5492` |
| Prior iteration-1/2 checks retained | `bobp make help`, fail-fast `store-status` / `store-upload` / `store-publish` (`Taskfile.yml` unchanged since iter 1) | **PASS** |
| Artifact immutability | `packageHash('extension')`, `sha256sum dist/pinster-0.1.2.zip`, `git status` | **PASS**; `extension/`, `package.json`, `package-lock.json`, `Makefile` untouched; live `extension/` SHA256 = `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`; `dist/pinster-0.1.2.zip` SHA256 = `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` |

## 2. Iteration-3 `SEC-001` & Hardening Verification

- **`SEC-001` redirect blocking:** `redirect: 'error'` verified on all 3 `fetchImpl` calls (`tools/store-api.mjs:319, 353, 376` — placed after `...init` in `apiRequest` so callers cannot override); loopback test (`test/bootstrap/store-api.test.mjs:691-768`) verifies `307`/`302` across all 5 request paths (service-account token, OAuth refresh, `:fetchStatus`, `:upload`, `:publish`) with `targetHits === 0`.
- **`SEC-001` canonical Google token URLs:** `ALLOWED_GOOGLE_TOKEN_PATHS` (`tools/store-api.mjs:10-13`) and `validateGoogleTokenUrl` (`lines 75-102`) pin exact `https://oauth2.googleapis.com/token` and `https://accounts.google.com/o/oauth2/token` with empty port, query, fragment, and credentials; regression test (`test/bootstrap/store-api.test.mjs:770-793`) verifies 6 disallowed variants.
- **Hardening changes:**
  - Control chars rejected in `CWS_ACCESS_TOKEN` (`/[\u0000-\u0020\u007f\s]/`, `tools/store-api.mjs:190`).
  - Terminal escape stripping (`stripAllControlChars` + `redactSecrets` C0/C1/ESC filter) and URL-encoded secret expansion + `apiRequest` body-read error redaction (`tools/store-api.mjs:44-73, 384-389, 624, 648, 665`).
  - `assertRegularFile` (`lstat`) rejects symlinks/non-regular files for `extension/manifest.json`, ZIP, and `.sha256` (`tools/store-api.mjs:451-480`).
  - `docs/webstore/SUBMISSION.md` documents `0600` permissions outside repo for `CWS_SERVICE_ACCOUNT_FILE`.
  - Regression test (`test/bootstrap/store-api.test.mjs:795-859`) genuinely exercises all 4 hardening areas (including a real symlink to an external file).

## 3. Iteration-1 Defect & Advisory Closure (Retained Verified)

All 5 iteration-1 defects (D1 omit JWT `sub`, D2 Google token URL allowlist, D3 safe `parseTokenJsonResponse`, D4 `PUBLISHER_ID_RE` + `..` guard, D5 RSA-only `asymmetricKeyType === 'rsa'`) and all 3 advisories (multi-mode auth precedence test, `AbortSignal.timeout`, `warningInfo` summary) remain CLOSED with zero regressions.

## 4. Remaining Non-Blocking Notes & Unobserved Scope

- **Cosmetic note (`formatPublishSummary` warning fields):** Official Chrome Web Store API v2 `Warning` schema (`chromewebstore:v2` discovery rev `20261202`) uses `reason` and `description` rather than `warningCode`/`warningMessage`. Because `tools/store-api.mjs:634` falls back to `JSON.stringify(warning)`, official v2 warnings still render cleanly without dropping data.
- **Unobserved / NOT RUN (explicitly NOT claimed as passed):** Live Google OAuth 2.0 token exchange (`oauth2.googleapis.com/token`), live Chrome Web Store API v2 endpoints (`chromewebstore.googleapis.com`, including `X-Goog-Upload-Protocol: raw` + `X-Goog-Upload-File-Name` on `.zip`), native Chrome Stable UI/prompts/idle, and real Gmail checks (`docs/MANUAL_VALIDATION.md`).
