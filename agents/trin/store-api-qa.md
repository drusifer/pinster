# Trin QA Report — Chrome Web Store API v2 Make/Task Targets

- **Date:** 2026-12-05 (Iteration 4 — Fail-Closed Git Release Guard & Standing Merge-Before-Release Policy)
- **Scope:** Uncommitted diff on `tools/store-api.mjs`, `test/bootstrap/store-api.test.mjs`, `Taskfile.yml`, `agents/PROJECT.md`, `docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, and `README.md`.
- **Verdict:** **PASS** (bounded automated QA scope; 1 non-blocking LOW advisory noted below) → hand off to `@Switch *sec audit`. All gates pass with zero regressions and protected release artifacts remain byte-identical.

## 1. Independent Command & Artifact Verification (Iteration 4)

All gates executed sequentially via `bobp make` (never bare `make`, never piped):

| Check | Command | Observed Result |
|---|---|---|
| Lint | `bobp make lint` | **PASS** (exit 0); JS syntax `--check` and MV3 source/package constraints passed |
| Node tests | `bobp make test` | **PASS** (exit 0); **106/106 passed, 0 failed, 0 skipped** (2 bootstrap files / 18 tests [2 existing + 16 `store-api.test.mjs`], 7 product files / 88 tests [3 unit + 85 integration]) |
| Store check | `bobp make store-check` | **PASS** (exit 0); `v0.1.2`, ZIP SHA256 `641a1047...5492` |
| Dirty-tree CLI preflight (`upload`, no env) | `node tools/store-api.mjs preflight upload` | **PASS (failed closed, exit 1)**; reported both dirty-tree Git release guard failure (`M README.md, M Taskfile.yml, ... (+5 more)`) and missing `CWS_*` env vars |
| Dirty-tree CLI preflight (`upload` & `publish`, synthetic valid env) | `CWS_PUBLISHER_ID=... CWS_ITEM_ID=... CWS_ACCESS_TOKEN=... node tools/store-api.mjs preflight upload\|publish` | **PASS (failed closed, exit 1)**; rejected dirty working tree before proceeding |
| Dirty-tree direct CLI (`upload` & `publish`, synthetic valid env) | `CWS_PUBLISHER_ID=... CWS_ITEM_ID=... CWS_ACCESS_TOKEN=... node tools/store-api.mjs upload\|publish` | **PASS (failed closed, exit 1)**; `uploadPackage` and `publishItem` independently fail closed on dirty tree before reading ZIP or calling network |
| Dirty-tree CLI preflight (`status`, synthetic valid env) | `CWS_PUBLISHER_ID=... CWS_ITEM_ID=... CWS_ACCESS_TOKEN=... node tools/store-api.mjs preflight status` | **PASS (exit 0)**; `Chrome Web Store preflight OK (status): publisher=pub-1234, item=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa, auth=access_token` (read-only exemption verified) |
| Artifact & file immutability | `packageHash('extension')`, `sha256sum dist/pinster-0.1.2.zip`, `git diff HEAD -- extension package.json package-lock.json Makefile` | **PASS**; zero diff on `extension/`, `package.json`, `package-lock.json`, `Makefile`; `extension/` SHA256 = `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`; `dist/pinster-0.1.2.zip` SHA256 = `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` |

## 2. Diff Review & Edge-Case Verification (`verifyGitReleaseState`)

- **Clean tree check (`tools/store-api.mjs:457-471`):** Inspects `git status --porcelain`, strips control chars from filenames before formatting preview, and fails closed on modified, staged, or untracked files while allowing gitignored `build/` and `dist/` (verified `.gitignore:6-7` and temp-repo test).
- **Branch & detached `HEAD` (`lines 473-481`):** `git symbolic-ref --short HEAD` fails closed on detached `HEAD` and any branch other than `main`.
- **SHA-1 & SHA-256 support (`lines 24, 483-501`):** `GIT_SHA_RE = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/i` accepts both 40-char SHA-1 and 64-char SHA-256 commits. Verified both in mock tests and via independent isolated real-git `--object-format=sha256` temp-repo probe (`len=64` PASS).
- **`refs/remotes/origin/main` existence + ancestry (`lines 493-507`):** Verifies `refs/remotes/origin/main` exists and `git merge-base --is-ancestor HEAD refs/remotes/origin/main` succeeds; fails closed on missing remote ref, unpushed local commits, and diverged `main` (independently probed).
- **Enforcement & read-only exemption (`lines 512-547, 634-646, 712-721`):** Enforced in `preflight('upload')`, `preflight('publish')`, `uploadPackage()`, and `publishItem()` with zero env-var bypass flags and `GIT_DIR`/`GIT_WORK_TREE`/etc. stripped via `sanitizedGitEnv()`. `preflight('status')` and `fetchStatus()` do not invoke `verifyGitReleaseState`.
- **Operational check (`Taskfile.yml` + `.gitignore`):** `store-upload` and `store-publish` preconditions document and run `preflight upload|publish`; chained tasks (`lint`, `test`, `test-browser`, `security-scan`, `package`, `store-check`) do not dirty tracked files (`build/` and `dist/` remain gitignored).
- **Policy documentation consistency:** `agents/PROJECT.md`, `docs/SDLC.md`, `docs/webstore/SUBMISSION.md`, `README.md`, and `Taskfile.yml` all accurately document the standing merge-before-release rule, clean `main` + `origin/main` requirement, no env-var bypass, and read-only `store-status` exemption.

## 3. Non-Blocking LOW Advisory (Observed via Independent Real-Git Probes)

- **LOW (`tools/store-api.mjs:459`, `status --porcelain` & `status.showUntrackedFiles=no`):** `git status --porcelain` honors `status.showUntrackedFiles=no` from user/repo Git config (`~/.gitconfig`, `.git/config`) or `GIT_CONFIG_COUNT`/`GIT_CONFIG_PARAMETERS` env vars. Independently reproduced in an isolated temp repo: both `git config status.showUntrackedFiles no` and `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=status.showUntrackedFiles GIT_CONFIG_VALUE_0=no` allowed an untracked file to pass `verifyGitReleaseState` (tracked modifications, branch, detached `HEAD`, and `origin/main` ancestry still failed closed; `GIT_CONFIG_COUNT` `core.worktree` was rejected). Because `tools/build.mjs` packages files in `extension/` from disk (including untracked files), recommend passing `['status', '--porcelain', '--untracked-files=normal']` (or `'--untracked-files=all'`) and optionally stripping `GIT_CONFIG_PARAMETERS`/`GIT_CONFIG_COUNT`/`GIT_CONFIG_KEY_*`/`GIT_CONFIG_VALUE_*` in `sanitizedGitEnv()`. Flagged for `@Switch *sec audit` / `@Tank` hardening.

## 4. Prior Iteration Verifications Retained

- **Iteration 3 (`SEC-001` & hardening):** `redirect: 'error'` on all 3 `fetchImpl` calls, exact canonical Google token URLs (`/token`, `/o/oauth2/token`, no port/query/hash), control-char/escape/URL-encoded redaction, and `assertRegularFile` symlink guard remain verified with zero regressions.
- **Iterations 1–2 (D1–D5 & advisories):** All 5 QA defects and 3 advisories remain CLOSED.
- **Cosmetic note (`formatPublishSummary`):** Official CWS API v2 `Warning` schema uses `reason`/`description`; JSON fallback at `tools/store-api.mjs:774` preserves warning details.

## 5. Unobserved / NOT RUN Scope

- Live Google OAuth 2.0 token exchange (`oauth2.googleapis.com/token`), live Chrome Web Store API v2 endpoints (`chromewebstore.googleapis.com`), native Chrome Stable UI/prompts/idle, and real Gmail checks (`docs/MANUAL_VALIDATION.md`) remain **NOT RUN** and are explicitly NOT claimed as passed.
