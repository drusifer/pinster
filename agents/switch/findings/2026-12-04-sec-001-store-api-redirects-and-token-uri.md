# SEC-001: Unblocked HTTP redirects (`redirect: 'follow'`) on credential-bearing requests and unvalidated `token_uri` path/query/port in `tools/store-api.mjs`

- **Severity:** High (Resolved) — `fetch` previously defaulted to `redirect: 'follow'` on OAuth2 token exchanges and Bearer-authenticated Chrome Web Store API v2 calls, and `validateGoogleTokenUrl` permitted arbitrary paths, query strings, fragments, and ports on `accounts.google.com` / `oauth2.googleapis.com`, creating a credential exfiltration path for production Chrome Web Store publishing secrets.
- **Status:** Fixed
- **Verdict:** No blocking findings
- **Date / author:** 2026-12-04 (opened) / 2026-12-05 (verified fixed) / Switch
- **Affected:** `tools/store-api.mjs:10-14, 75-102` (`ALLOWED_GOOGLE_TOKEN_PATHS` & `validateGoogleTokenUrl`), `tools/store-api.mjs:315-321` (`acquireAccessToken` service account POST), `tools/store-api.mjs:349-355` (`acquireAccessToken` OAuth refresh POST), `tools/store-api.mjs:376` (`apiRequest` GET/POST)
- **Class / reference:** CWE-601 (URL Redirection to Untrusted Site) / CWE-918 (Server-Side Request Forgery) / CWE-200 (Exposure of Sensitive Information)

## Next Action

| Who | Does what | By / trigger |
|---|---|---|
| Bob | Proceed with Chrome Web Store API v2 release pipeline acceptance / handoff using Trin QA PASS (`agents/trin/store-api-qa.md`) and Switch clear security gate (`agents/switch/store-api-audit.md`). | Next release step |

## Evidence

- **Original detection (2026-12-04):**
  1. All 3 `fetchImpl` calls in `tools/store-api.mjs` omitted `redirect: 'error'` (defaulting to `'follow'`). Non-destructive loopback confirmation against this project's Node runtime showed HTTP `307` preserved `POST` and forwarded the full secret body (`assertion=...&client_secret=...`) cross-origin.
  2. `validateGoogleTokenUrl` checked only `protocol`, `username`/`password`, and `hostname`, permitting arbitrary `pathname`, `search`, `hash`, and `port` on `accounts.google.com` and `oauth2.googleapis.com`.
- **Fix verification (2026-12-05):**
  1. **Redirect blocking verified:** `redirect: 'error'` is now explicitly set on all 3 `fetchImpl` calls: `tools/store-api.mjs:319` (service-account token POST), `tools/store-api.mjs:353` (OAuth refresh POST), and `tools/store-api.mjs:376` (`apiRequest`, placed after `...init` so callers cannot override it).
  2. **Canonical Google token URLs verified:** `ALLOWED_GOOGLE_TOKEN_PATHS` (`tools/store-api.mjs:10-13`) and `validateGoogleTokenUrl` (`tools/store-api.mjs:75-102`) reject non-HTTPS, embedded `username`/`password`, non-empty `port`, non-empty `search`/`hash`, non-allowlisted hosts, and any `pathname` other than `/token` (`oauth2.googleapis.com`) or `/o/oauth2/token` (`accounts.google.com`).
  3. **Regression tests & scans verified:**
     - `test/bootstrap/store-api.test.mjs:627, 691-768` proves `307`/`302` redirects fail closed across all 5 request paths (service-account token, OAuth refresh, `:fetchStatus`, `:upload`, `:publish`) with `targetHits === 0`.
     - `test/bootstrap/store-api.test.mjs:770-793` proves rejection of all 6 non-canonical `token_uri` variants (`ServiceLogin?continue=...`, `:8443/token`, `?foo=1`, `#frag`, `user:pass@`, `/other`).
     - Trin independent QA (`agents/trin/store-api-qa.md`): 104/104 Node tests PASS, `lint` PASS, `store-check` PASS.
     - Switch independent scans: `bobp make security-scan` PASS (gitleaks 8.30.1: 22 commits ~3.37 MB + ~116.16 KB staged working tree clean; `npm audit --audit-level=low`: 0 vulns) and `bobp make verify-hook` PASS.
- **Confidence:** High — fix directly verified in source, regression tests, and independent security scans.

## Impact and Reachability

- **Scope:** Release pipeline tooling (`tools/store-api.mjs`); not part of `extension/`.
- **Post-fix status:** Redirect-based credential exfiltration and non-canonical `token_uri` path/query/port bypasses are closed fail-closed prior to network transmission.

## Recommendation

- **Fix applied:** `redirect: 'error'` on all `fetchImpl` calls; canonical host-to-pathname map with empty port/search/hash in `validateGoogleTokenUrl`; regression tests in `test/bootstrap/store-api.test.mjs`.
- **Verify:** Completed — `bobp make test` (104/104), `bobp make lint`, `bobp make security-scan`, and `bobp make verify-hook` all PASS.
- **Alternatives rejected:** `redirect: 'manual'` rejected in favor of fail-closed `redirect: 'error'`.

## Risk Acceptance

Not accepted (remediated and verified closed).

Severity: Info | Verdict: No blocking findings | Owner: Bob
