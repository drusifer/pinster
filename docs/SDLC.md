# Pinster — SDLC

Owned by Tank. **0.1.2 release candidate verified (automated scope):** pin management, bounded external-link protection, and unified off-host pin recovery (with `webNavigation` and 30s `alarms` catch-all sweep) passed independent automated QA ([`0.1.2-qa.md`](../agents/trin/0.1.2-qa.md)), security ([`0.1.2-review.md`](../agents/switch/0.1.2-review.md)), lead code/architecture review ([`0.1.2-review.md`](../agents/morpheus/0.1.2-review.md)), and clean conformance rebuild ([`sdlc-check-0.1.2.md`](../agents/tank/sdlc-check-0.1.2.md)). Native Chrome Stable lifecycle/prompts/idle/bookmark/address-bar UI, real Gmail acceptance ([`MANUAL_VALIDATION.md`](MANUAL_VALIDATION.md)), and Chrome Web Store upload/submission remain pending; no launch approval or publication is claimed. See [architecture](ARCH.md) and [quality strategy](TEST_STRATEGY.md).

## 1. Toolchain

Packaged JavaScript/HTML/CSS, Manifest V3, no runtime dependencies, framework, or bundler. Exact pins in `mise.toml`: Node `26.3.1`, npm `11.16.0`, Task `3.55.0`, gitleaks `8.30.1`; Node `26.3.1` is also pinned in `.node-version` and `package.json` `engines` (`npm@11.16.0` in `packageManager`). Dev-only dependency: `puppeteer@26.0.0` in `package.json` and committed `package-lock.json`. Browser: full Chrome for Testing `158.0.8127.107` Stable (`linux64`) from official CFT JSON, recorded in `tools/browser.json` and `.puppeteerrc.cjs`; manifest `minimum_chrome_version: "158"`. Local paths (all gitignored): browser cache `.cache/puppeteer/`, dev dependencies `node_modules/`, local `mise 2026.12.1` and pinned tools `.tools/`, Task cache `.task/`, and outputs `build/`, `dist/`, `test-results/`, `coverage/`. Bootstrap supports Linux x86_64; prerequisites are `bobp`, `curl`, `sha256sum`, Git (SHA256-capable, verified `2.56.1`), `make`, `zip`/`unzip`, and Chrome system libraries. [Official mise installation](https://mise.jdx.dev/getting-started.html), [Task installation](https://taskfile.dev/docs/installation), [CFT Stable provenance](https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json).

## 2. Setup

From a clean checkout: run `bobp make bootstrap` (SHA256-checked `mise` download, trust config, install exact toolchain); initialize local Git with `git init` if absent; then run `bobp make install`, `bobp make test`, and `bobp make test-browser` (prefix with `TMPDIR=/tmp` if the shell `TMPDIR` is long — see §9). No commit is required. The thin `Makefile` exports project `MISE_DATA_DIR` and shims on `PATH`, so shell activation is unnecessary. `install` runs `PUPPETEER_SKIP_DOWNLOAD=true npm ci --ignore-scripts`, explicitly installs `chrome@158.0.8127.107`, and runs `install-hooks`; no arbitrary dependency lifecycle scripts execute. User-mode setup never requires `sudo`. Only `bootstrap`, `install`, `lock`, `security-scan-npm`, and the explicitly authenticated `store-status`/`store-upload`/`store-publish` targets use the network.

## 3. Make targets

All recipes live in `Taskfile.yml`, fronted by the thin `Makefile` shim; agents invoke targets via `bobp make <target>`.

| Target | Actual operation |
|---|---|
| `bootstrap`, `help` | Install pinned tools in `.tools/`; list `Taskfile.yml` recipes |
| `install`, `lock` | Locked `npm ci --ignore-scripts` + pinned CFT `158.0.8127.107` + hook; deliberately update lockfile after manifest edits |
| `test` | `node:test` bootstrap contracts plus `test/unit/` and `test/integration/` suites |
| `test-browser` | `build`, then `node:test` bootstrap and product `test/browser/` suites in headless CFT `158.0.8127.107` |
| `lint` | JavaScript `--check` syntax and MV3 permissions/CSP/resource/package constraints |
| `build`, `package` | Validate and copy only `extension/` to `build/extension/` + `build/package.json`; ZIP root manifest + `.sha256` in `dist/` |
| `run` | Build and load `build/extension/` in interactive CFT with a disposable profile (not exercised as an interactive session) |
| `clean`, `distclean` | Remove outputs/results/`.task/`; `distclean` also removes `node_modules/` and `.cache/` while preserving `.tools/` and `build/build.out` |
| `install-hooks`, `verify-hook` | Configure executable `.githooks/pre-commit` via `core.hooksPath`; prove fabricated credential rejection in a temporary Git index |
| `security-scan` | `security-scan-secrets` (git history + nonignored working source via temporary index) and `security-scan-npm` (`npm audit --audit-level=low`) |
| `store-icons`, `store-screenshots`, `store-check`, `store-prepare` | Local Web Store icon rasterization, `1280×800` captures, consistency verification, and combined local kit prep (all require `node_modules/puppeteer`; never upload or publish) |
| `store-status` | Preflight `CWS_*` env vars, then `GET :fetchStatus` (read-only; no Git release-state restriction) via `tools/store-api.mjs` |
| `store-upload` | Fail-fast `puppeteer`, clean merged `main` (`origin/main`), and `CWS_*` preflight, then sequential `lint` → `test` → `test-browser` → `security-scan` → `package` → `store-check` → verified SHA256 ZIP `:upload` + async poll via `tools/store-api.mjs` |
| `store-publish` | Fail-fast `puppeteer`, clean merged `main` (`origin/main`), and `CWS_*` preflight, then `store-upload` → `:publish` submission via `tools/store-api.mjs` |

Individual `security-scan-secrets` and `security-scan-npm` targets also exist. `ARGS="--test-name-pattern=..."` passes through `test` and `test-browser`. Empty test discovery fails. Standard target `format` is deliberately absent: no separate formatter is configured, and `lint` never rewrites source.

Web Store preparation targets (`store-icons`, `store-screenshots`, `store-check`, `store-prepare`) all enforce `test -d node_modules/puppeteer`: `store-icons` rasterizes original `assets/pinster.svg` into `extension/icons/icon-{16,32,48,128}.png` and `assets/webstore/icon-128.png` using pinned CFT canvas; `store-screenshots` builds and captures real extension settings and managed local-demo content at `1280×800`; `store-check` verifies PNG dimensions, all 5 literal release permissions, icon manifest mappings, listing/package versions, ZIP/source byte equality, and screenshot provenance; `store-prepare` runs `store-icons` → `package` → `store-screenshots` → `store-check` without uploading or publishing. Ready-state captures use disclosed scratch-only loopback grants, not native prompt evidence. Chrome Web Store API v2 targets (`store-status`, `store-upload`, `store-publish`) use zero-dependency `tools/store-api.mjs` (`node:crypto` RS256 JWT / OAuth / Bearer auth, hardcoded Google HTTPS hosts, fail-closed preflight, redacted errors).

## 4. Dependencies

Neo owns application/dev dependencies; Tank owns the toolchain mechanism. Edit reviewed `package.json`, run `bobp make lock` to regenerate `package-lock.json`, then run `bobp make install` and applicable quality gates. Keep exact direct dev pins and one committed lockfile (`package-lock.json`); zero runtime dependencies are permitted in `extension/`. Browser upgrades update `tools/browser.json`, `Taskfile.yml`, and `extension/manifest.json` `minimum_chrome_version` together after checking official CFT Stable and rerunning browser gates. All runtime code is packaged locally; no remote/CDN executable code is allowed.

## 5. Quality gates

Before handoff: relevant `test`, `lint`, `build`, applicable `test-browser`, and `security-scan`. Before sprint close / release delivery: full Node and browser suites, `package`, `store-check`, `security-scan`, `verify-hook`, clean conformance check (§10), and independent QA, security, UX (when UI/copy changes), and lead architecture/code reviews.

0.1.2 automated verification (2026-12-04): **90/90 Node tests** (`bobp make test`), **6 CFT 158 browser tests PASS + 1 explicit opt-in `worker-stop-diagnostic` SKIP** (`TMPDIR=/tmp bobp make test-browser`), plus `lint`, `build`, `package`, `store-check`, `security-scan`, and `verify-hook` PASS across independent QA (`agents/trin/0.1.2-qa.md`), security (`agents/switch/0.1.2-review.md`), lead review (`agents/morpheus/0.1.2-review.md`), and Tank clean rebuild (`agents/tank/sdlc-check-0.1.2.md`). Browser fixtures exercise shipped scripts with CDP-emulated `auto_bookmark`/`address_bar` transitions, real `chrome.alarms` wake after `worker.close()`, and scratch loopback manifest grants — they are not native prompt, native UI, or real Gmail evidence.

Gitleaks (`8.30.1`) runs `gitleaks detect --source . --redact` on Git history plus `gitleaks git --pre-commit --staged --redact` across all nonignored working files through a disposable index without modifying the real index; zero secret allowlisting or baseline exists. `npm audit --audit-level=low` audits locked dev dependencies and fails on any severity (currently 0 vulnerabilities). `verify-hook` proves `.githooks/pre-commit` rejects a fabricated high-entropy token and deletes the probe file.

## 6. Change management

| Class | Proposed by / reviewed by | Gate and record |
|---|---|---|
| Routine | Relevant persona / role reviewer; Smith for UX | §5 gates; role report, `task.md`, and `CHAT.md` |
| Mechanism | Any persona via `@Tank *devops sdlc` / Tank; Trin and Switch for checks/security | Clean rebuild (§10) + §5 gates; `docs/SDLC.md` and `CHAT.md` |
| Release | Owner / conductor; independent QA, security, UX, lead, Tank conformance | §5 + §10 gates, exact source/ZIP identity; release/submission docs and `CHAT.md` |
| Emergency | No special procedure established | Applicable ordinary review and §5 gates until explicit policy exists |

Flow: approved stories/design → `task.md` phase → implementation/tests via `bobp make` → sequential QA/security/UX/lead gates → Tank clean conformance → reviewed local package → commit, merge to `main`, and push to `origin/main` → authorized release/submission. **Standing release rule:** never release anything that hasn't been merged first — `store-upload` and `store-publish` fail closed via `verifyGitReleaseState` in `tools/store-api.mjs` unless run inside a clean Git work tree (`build/` and `dist/` remain gitignored) checked out on `main` whose `HEAD` is merged into and pushed to `origin/main` (no environment-variable bypass). Owner delegated routine team gates; agents never commit or push without explicit owner/conductor authorization. Remote `origin` is `git@github.com:drusifer/pinster.git` (`main` tracks `origin/main`), using SHA256 Git objects with the pre-migration metadata backup preserved outside the workspace (see `agents/tank/state.md`); no force pushes. Disable Pinster in `chrome://extensions` to stop intervention while preserving tabs; roll back code via reviewed versioned snapshots. Only Tank edits `docs/SDLC.md`.

## 7. Versioning and release

Version `0.1.2` lives in `extension/manifest.json` and `package.json` (mirrored in `package-lock.json`); update all consistently for a reviewed release. Required permissions are `bookmarks`, `storage`, `scripting`, `webNavigation`, and `alarms` (added in `0.1.2` for the 30s catch-all off-host recovery sweep), with `optional_host_permissions` (`http://*/*`, `https://*/*`) and no required `host_permissions`.

Reviewed 0.1.2 build outputs (deterministic across clean rebuild):
- `build/extension/` and `build/package.json`: version `0.1.2`, `minimum_chrome_version: "158"`, source SHA256 `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`.
- `dist/pinster-0.1.2.zip` + `.sha256`: SHA256 `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492`, 19 runtime entries (`background/recovery.js` replaces `background/bookmarks.js`), `manifest.json` at archive root, zero dev/private files.

Full CFT `158.0.8127.107` matches pinned official Stable metadata (`tools/browser.json`); manifest minimum is `158`. Web Store asset and capture provenance lives in `docs/webstore/ASSETS.md` and `assets/webstore/provenance.json` (0.1.2 screenshots recaptured via `store-prepare`; visual re-review of 0.1.2 captures noted as pending in `ASSETS.md`). Owner reported creating the initial Chrome Web Store draft (holding 0.1.1); replacing that draft with `dist/pinster-0.1.2.zip`, updating listing/privacy/test fields, pushing updated `PRIVACY.md` to `main`, and submitting for review remain pending (`docs/webstore/SUBMISSION.md`). Prior reviewed provenance (`0.1.0` in `agents/tank/delivery.md`; `0.1.1` pushed in `87b9d21` and `docs/webstore/ASSETS.md`) is retained for history. `README.md` documents local load/reload/disable; `docs/MANUAL_VALIDATION.md` holds pending operator checks. Build and `store-prepare` targets never upload or publish; `store-status`, `store-upload`, and `store-publish` fail closed unless the operator supplies runtime `CWS_*` credentials.

## 8. CI / deploy

No hosted CI or cloud service is configured; all gates run locally via `bobp make`. Chrome Web Store asset/package preparation is reproducible through `store-icons`, `store-screenshots`, `store-check`, and `store-prepare`. Initial Web Store item creation was an explicit dashboard-only exception because the official API cannot create new items; the owner created the draft manually. Listing text, privacy declarations, `alarms` justification, distribution/test fields, and live public `PRIVACY.md` verification still happen once in the authenticated Developer Dashboard (`docs/webstore/SUBMISSION.md`). [Official dashboard publish flow](https://developer.chrome.com/docs/webstore/publish), [API initial-item restriction](https://developer.chrome.com/docs/webstore/api).

Once an item ID exists, `tools/store-api.mjs` provides zero-dependency Chrome Web Store API v2 automation (`https://chromewebstore.googleapis.com`) through `bobp make store-status`, `bobp make store-upload`, and `bobp make store-publish` with fail-closed env-var preflight (`CWS_PUBLISHER_ID`, `CWS_ITEM_ID`, plus one of `CWS_ACCESS_TOKEN`, `CWS_SERVICE_ACCOUNT_FILE`/`CWS_SERVICE_ACCOUNT_JSON`, or `CWS_CLIENT_ID`+`CWS_CLIENT_SECRET`+`CWS_REFRESH_TOKEN`), hardcoded HTTPS API/token hosts (never env-overridable), `redirect: 'error'` on all HTTP calls, ZIP `.sha256` verification, bounded async upload polling, and redacted error output. For release mutations (`store-upload` and `store-publish`, not read-only `store-status`), `preflight`, `uploadPackage`, and `publishItem` enforce the fail-closed Git release guard (`verifyGitReleaseState`): Git work tree required, clean `git status --porcelain` (gitignored `build/` and `dist/` stay clean), checked out on `main` (rejecting detached `HEAD` and feature/release branches), `refs/remotes/origin/main` present, and `HEAD` an ancestor of `refs/remotes/origin/main`, with no environment-variable bypass. `store-upload` enforces the full local gate chain (`lint` → `test` → `test-browser` → `security-scan` → `package` → `store-check`) before uploading; `store-publish` chains `store-upload` before `:publish`. Zero credentials are stored in the repository; submission (`PENDING_REVIEW`), review approval, and publication remain distinct observed outcomes. [Current v2 workflow](https://developer.chrome.com/docs/webstore/using-api).

## 9. Known deviations

- **Pending manual acceptance (`docs/MANUAL_VALIDATION.md`):** Native Chrome Stable startup/session restoration (on/off/delayed), actual grant/deny/revoke permission prompts, natural idle-worker suspension, native bookmark/address-bar UI input, and real signed-in Gmail/sign-in behavior remain **NOT RUN**.
- **Long `TMPDIR` Linux `sun_path` limit:** When the shell/harness `TMPDIR` is long (e.g., 71 bytes), Chromium's `SingletonSocket` under `os.tmpdir()` can exceed Linux's 108-byte Unix socket path limit; run `TMPDIR=/tmp bobp make test-browser` in such environments (environment path-length workaround, not a product defect).
- **Opt-in worker-stop diagnostic:** `test/browser/worker-stop-diagnostic.browser.test.js` (broad CDP `stopAllWorkers`) remains explicitly skipped by default (Phase 1 failure retained in `agents/neo/phase1.md`); normal browser tests use documented `worker.close()` plus real alarm wake.
- **Other bounded deviations:** Interactive `run` helper has not been exercised as a live session; `clean`/`distclean` intentionally preserve `build/build.out` (owned by `bobp`) and `.tools/`; npm lifecycle scripts are disabled (`--ignore-scripts`) with only explicit pinned browser download enabled; no hosted CI/cloud exists; the SHA256 Git repository requires SHA256-capable Git (verified `2.56.1`); early Phase 0 pre-snapshot history scans had zero commits (current scans inspect full Git history plus working tree).

## 10. Conformance check

At sprint close (`*devops sdlc-check`), Tank runs separately:
1. `bobp make distclean`
2. `bobp make install`
3. `bobp make lint`
4. `bobp make test`
5. `bobp make build`
6. `bobp make package`
7. `TMPDIR=/tmp bobp make test-browser` (or `bobp make test-browser` when `TMPDIR` is short)
8. `bobp make security-scan`
9. `bobp make verify-hook`
10. `bobp make store-check`

Then inspect: exact pins (`mise.toml`, `.node-version`, `package.json`, `package-lock.json`, `tools/browser.json`, `.puppeteerrc.cjs`, `extension/manifest.json`), zero runtime dependencies and no undeclared imports, `Makefile`/`Taskfile.yml` target parity, absence of side-door setup instructions, `.gitignore` rules, `.githooks/pre-commit` + `core.hooksPath`, deterministic source/ZIP hashes and 19/19 entry parity, and honest pending-acceptance boundaries.

**0.1.2 clean conformance result (2026-12-04):** **PASS** across all 10 commands from clean (`agents/tank/sdlc-check-0.1.2.md`): 90/90 Node tests, 6 CFT 158 browser PASS + 1 opt-in diagnostic SKIP, `lint`/`build`/`package`/`security-scan` (0 leaks, 0 vulnerabilities)/`verify-hook`/`store-check` PASS; source SHA256 `cc5934c9...` and ZIP SHA256 `641a1047...` (19/19 entries) matched reviewed 0.1.2 artifacts byte-for-byte. This confirms local build/mechanism conformance only; it does not establish native/Gmail acceptance or authorize store publication claims.

Last verified: 2026-12-05 by Tank against 0.1.2 release candidate (source `cc5934c9`, ZIP `641a1047`); clean conformance check passed (`agents/tank/sdlc-check-0.1.2.md`) and Chrome Web Store API v2 Make/Task targets (`tools/store-api.mjs`, `store-status`/`store-upload`/`store-publish`, fail-closed `verifyGitReleaseState` merge-before-release guard, 106/106 Node tests) verified pending QA/security review. Prior 0.1.0/0.1.1 provenance retained in `agents/tank/delivery.md` and `docs/webstore/ASSETS.md`; native Chrome Stable/Gmail acceptance and actual Web Store upload/submission remain pending.
