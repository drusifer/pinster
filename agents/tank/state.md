# Tank state

## Context

Pinster `0.1.2` release artifacts remain byte-identical and untouched:
- Version `0.1.2`, `minimum_chrome_version: "158"`, 19 runtime entries (`background/recovery.js`), required permissions `alarms`, `bookmarks`, `scripting`, `storage`, `webNavigation` + optional HTTP(S) hosts.
- Source SHA256 (`extension/` and `build/package.json`): `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`
- ZIP SHA256 (`dist/pinster-0.1.2.zip` + `.sha256`): `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492`
- Repository metadata: `origin` is `git@github.com:drusifer/pinster.git` (`main` tracks `origin/main`), SHA256 Git objects; original SHA1→SHA256 migration backup preserved at `/var/home/drusifer/.cache/pinster-git-migrations/20261203T185439Z/`.

## Current Task

Status: Closed `SEC-001` (High) and all 3 Low/Info hardening notes from `agents/switch/store-api-audit.md` with red→green regression tests (**ready for `@Trin *qa verify` and `@Switch *sec audit SEC-001`**) on 2026-12-05.

- **`SEC-001` (High) fixes in `tools/store-api.mjs`:**
  - Passed `redirect: 'error'` on all 3 `fetchImpl` calls (`acquireAccessToken` service-account POST, `acquireAccessToken` OAuth refresh POST, and `apiRequest` placed after `...init` so callers cannot override it).
  - Tightened `validateGoogleTokenUrl` with `ALLOWED_GOOGLE_TOKEN_PATHS` (`https://oauth2.googleapis.com/token` and `https://accounts.google.com/o/oauth2/token` only), rejecting custom ports, query strings, fragments, embedded credentials, and non-canonical paths.
- **Low/Info hardening fixes:**
  - Rejected ASCII control chars (`[\u0000-\u0020\u007f\s]`) in `CWS_ACCESS_TOKEN` at preflight.
  - Stripped C0/C1/ESC control characters (`[\u0000-\u001f\u007f-\u009f]`) from `parseErrorSnippet`, printed status/publish/upload summaries, and `redactSecrets` (preserving LF for multi-line preflight help); added `encodeURIComponent(secret)` variants to `redactSecrets`; wrapped `await response.text()` in `apiRequest` inside redacted `try/catch`.
  - Added `lstat().isFile()` regular-file / no-symlink guard in `verifyPackageZip` for `manifest.json`, ZIP, and `.sha256` sidecar; added outside-repo `0600` operational hygiene note for `CWS_SERVICE_ACCOUNT_FILE` in `docs/webstore/SUBMISSION.md`.
- **Tests (`test/bootstrap/store-api.test.mjs`) & Docs:**
  - Added 3 new test suites (red→green verified) covering `307`/`302` redirect blocking across token & API endpoints (with secondary redirect target proving 0 hits), non-canonical `token_uri` rejection, control-char token rejection, terminal escape stripping, URL-encoded secret & body-read error redaction, and `verifyPackageZip` symlink rejection.
  - Updated `docs/SDLC.md` `Last verified` to `104/104 Node tests`.
- **Verification via `bobp make`:**
  - `lint` PASS, `test` PASS (104/104; 90 existing + 14 `store-api.test.mjs`), `security-scan` PASS (gitleaks 0 leaks across ~114.53 KB + history / npm audit 0 vulnerabilities), `verify-hook` PASS, `store-check` PASS.
  - `extension/` (`cc5934c9...`), `dist/pinster-0.1.2.zip` (`641a1047...`), `package.json`, `package-lock.json`, and `Makefile` completely untouched.

## Next Steps

1. Hand off to `@Trin *qa verify` and `@Switch *sec audit SEC-001` for re-verification and final sign-off.
2. Owner/conductor retains control of commits/pushes, Developer Dashboard one-time listing/privacy/`alarms` fields, native Chrome Stable manual validation (`docs/MANUAL_VALIDATION.md`), and live `CWS_*` credentials.
