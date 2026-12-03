# Pinster — SDLC

Owned by Tank. **Development candidate implemented:** pin management and bounded link protection have independent automated QA/security evidence. Final code/UX/package reviews and native Stable/Gmail acceptance remain distinct; no launch approval is claimed. See [delivery evidence](../agents/tank/delivery.md), [architecture](ARCH.md), and [quality strategy](TEST_STRATEGY.md).

## 1. Toolchain

Packaged JavaScript/HTML/CSS, Manifest V3, no runtime dependencies/framework/bundler. Exact pins: Node26.3.1, npm11.16.0, Task3.55.0, gitleaks8.30.1 in `mise.toml`; Node also in `.node-version`/package engines. npm/package-lock.json with Puppeteer26.0.0 dev-only. Full CFT158.0.8127.107 Stable from official CFT JSON, recorded in `tools/browser.json`; manifest minimum158. Browser cache `.cache/puppeteer/`; dependencies `node_modules/`; local mise2026.12.1 and tools `.tools/`. These and artifacts are ignored. Bootstrap currently supports Linux x86_64; curl, sha256sum, Git, make, zip/unzip and working Chrome system libraries are prerequisites. [Official mise installation](https://mise.jdx.dev/getting-started.html), [Task installation](https://taskfile.dev/docs/installation), [CFT Stable provenance](https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json).

## 2. Setup

Run `bobp make bootstrap` (pinned SHA256-checked mise download, trust project config, install exact toolchain); initialize local Git with `git init` if absent; then `bobp make install`, `bobp make test`, `bobp make test-browser`. No commit is required. The thin Makefile exports the project mise data/shims, so activation is unnecessary. Install uses `npm ci --ignore-scripts`, explicitly invokes the pinned Puppeteer browser installer, and installs the staged hook. No arbitrary dependency lifecycle scripts run. Clean setup twice and an additional idempotent install passed; see evidence. User-mode bootstrap never needs sudo. Download/audit targets use network.

## 3. Make targets

All recipes are in `Taskfile.yml`, fronted by thin Makefile; agents use `bobp make <target>`.

| Target | Actual operation |
|---|---|
| `bootstrap`, `help` | Install pinned tools; list Task recipes |
| `install`, `lock` | Locked npm install + pinned CFT + hook; deliberately update lockfile after manifest changes |
| `test` | node:test bootstrap contracts plus any `test/unit/` and `test/integration/` tests |
| `test-browser` | Build then node:test bootstrap/product `test/browser/` with full headless CFT |
| `lint` | JavaScript syntax and MV3 permissions/CSP/resource/package checks |
| `build`, `package` | Validate/copy only `extension/` to `build/extension/`; ZIP root manifest + SHA256 in `dist/` |
| `run` | Build/load extension options in interactive CFT with disposable profile; helper not exercised as an interactive operator session |
| `clean`, `distclean` | Remove outputs/results; additionally remove node_modules/browser cache; preserve toolchain and bobp capture |
| `install-hooks`, `verify-hook` | Install staged fail-closed hook; prove fabricated credential rejection using temporary index |
| `security-scan` | Git history + all nonignored working source via temporary staged index, then locked npm audit (all severities) |

Individual `security-scan-secrets`/`security-scan-npm` targets also exist. `ARGS="--test-name-pattern=..."` passes through test targets. Empty test discovery fails; when no product suites exist, output explicitly says bootstrap evidence only. No separate formatter is selected; lint does not rewrite source.

Web Store preparation targets: `store-icons` rasterizes original assets/pinster.svg into extension/icons/icon-{16,32,48,128}.png plus assets/webstore/icon-128.png using pinned CFT canvas; `store-screenshots` builds and captures actual extension settings/managed local-demo content at1280×800; `store-check` checks PNG dimensions, literal release permissions, icon manifest mappings, listing/package versions, current ZIP/file bytes and screenshot source provenance. `store-prepare` runs icons→package→screenshots→checks sequentially. No runtime dependencies, remote publishing or account access is added. Coordinate all builds/captures with other agents; ready-state screenshots use disclosed scratch-only loopback grants, not native prompt evidence.

## 4. Dependencies

Neo owns application dependencies; Tank owns toolchain mechanism. Edit reviewed package.json, use `bobp make lock` to regenerate package-lock.json, then `bobp make install` and applicable checks. Keep exact direct dev pins and one lockfile; include both in version control. Browser upgrades update `tools/browser.json`, Puppeteer config/install version and manifest minimum together, rechecking official Stable and rerunning browser gates. Runtime code is packaged locally; no CDN executable code.

## 5. Quality gates

Before handoff: relevant test contracts, lint, build, applicable browser checks and security scan. Before delivery: product suites, package identity/load, full TEST_STRATEGY matrix and independent QA/security/UX/architecture reviews. Phase2 independent QA passed31 Node tests and4 browser cases; one optional broad-CDP worker-stop diagnostic is explicitly skipped by default. Controlled fixtures exercise shipped scripts; API-seeded grants/fault injection are not native prompt or Gmail evidence. Gitleaks scans history plus working source through a temporary Git index without changing the real index; the recorded pre-snapshot scans had zero history commits. Hook uses `gitleaks git --pre-commit --staged --redact`; no secret allowlisting or baseline. npm audit includes dev dependencies and fails on any reported severity. `verify-hook` checks a fabricated high-entropy token, then deletes it.

## 6. Change management

| Class | Proposed by / reviewed by | Gate and record |
|---|---|---|
| Routine | Relevant persona / role reviewer; Smith for UX | Relevant evidence; project artifact and CHAT.md |
| Mechanism | Any persona / Tank; Trin and Switch for checks/security | Clean setup and applicable gates after bootstrap; SDLC and CHAT.md |
| Release | Delivery owner unset | Set distribution/authorization policy before publication; package evidence and release record |
| Emergency | No special procedure established | Applicable ordinary review/gates until explicit policy exists |

Flow: approved stories/design → task.md phase → implementation/tests → sequential QA/security/UX/architecture gates → local reviewed package. Owner delegated routine team gates. Phase0 initially had no commits/remotes; the owner later supplied the existing GitHub repository and authorized connection/push, delegated to Tank by the conductor. Origin is git@github.com:drusifer/pinster.git; main tracks origin/main. SHA256 Git metadata preserves converted local history and the original remote history through a normal merge; original metadata/OID mapping is backed up outside the workspace (see Tank state). No force push or store publication. Record decisions/evidence in artifacts and CHAT.md. Disable Pinster to stop intervention while preserving tabs; use reviewed versioned snapshots for code rollback. Only Tank edits this document.

## 7. Versioning and release

Version0.1.1 lives in extension/manifest.json and package.json; update consistently for a reviewed delivery. Outputs: `build/extension/`, `build/package.json` source identity and `dist/pinster-0.1.1.zip` plus `.sha256`. ZIP includes only extension source files with manifest at archive root; current Web Store asset/package evidence is in docs/webstore/ASSETS.md and assets/webstore/provenance.json. Neo's bookmark recovery adds required webNavigation; final release privacy/security/QA reviews must reconcile that boundary. Full CFT158.0.8127.107 matches official Stable metadata rechecked2026-12-03 (metadata timestamp10:17:35UTC); manifest minimum158. Real1280×800 screenshots and original icons are prepared; native installed Stable lifecycle/prompts and signed-in Gmail remain distinct pending evidence. README documents load/reload/disable; MANUAL_VALIDATION.md records operator steps. User requested Web Store submission, but build/store-* targets never upload or publish.

## 8. CI / deploy

No hosted CI or service is configured. User subsequently requested Chrome Web Store publication. Preparation is reproducible through the store-* targets above; first item creation/upload is an explicit dashboard-only exception to deploy-as-code because the official current API cannot create new items. Root uses the authenticated owner's Developer Dashboard for the initial ZIP/listing/privacy/distribution/test-instruction submission after applicable reviews; no account identity, fee, agreement or certification is invented. Publisher access/registration and a public reviewed privacy-policy URL remain external prerequisites. Submission, review approval and actual publication are separate observed outcomes. No fake API deploy target or success claim is provided. [Official first-upload/dashboard flow](https://developer.chrome.com/docs/webstore/publish), [API initial-item restriction](https://developer.chrome.com/docs/webstore/api).

After an item exists, a future authenticated v2 path can upload a versioned ZIP, poll fetchStatus, submit publish, and poll review/publication status using the publisher/item IDs and appropriately scoped OAuth/service account. That automation is not implemented or configured here. No secrets are written to repository artifacts. [Current v2 workflow](https://developer.chrome.com/docs/webstore/using-api).

## 9. Known deviations

Native Stable startup/session restoration on/off/delayed, actual permission prompts, native idle-worker behavior and real Gmail/sign-in acceptance remain pending. Normal browser fixtures cover controlled worker termination/wake; one optional broad-CDP diagnostic remains skipped, with its earlier failure retained in Phase1 evidence. Interactive run helper was not launched. Recorded pre-snapshot history scans had zero commits; working-source scanning covered nonignored files independently. Clean preserves `build/build.out` and installed toolchain; coordinate with active QA scratch copies before rebuild/cleanup. Browser launch waits for worker readiness before extension enumeration. Dependency lifecycle scripts are disabled; only explicit pinned browser download executes. No CI/cloud setup. GitHub source connection/push is complete; the repository uses SHA256 objects and requires compatible Git (verified2.56.1). This source-delivery step does not change pending native/Gmail acceptance.

## 10. Conformance check

At sprint close, run separately: `bobp make distclean`, `install`, `lint`, `test`, `build`, `package`, `test-browser`, `security-scan`, `verify-hook`. Check package/lockfile/tool pins, ignored outputs, hook configuration and target bindings; inspect source/ZIP identity and browser minimum against actual tested build; review task/evidence records and pending acceptance. C5 local mechanism conformance passed2026-12-03 after one full clean product bookend:31Node tests,4browserPASS+1explicitDiagnosticSKIP, lint/package/scans/hookPASS; source/ZIP/lockfile identities unchanged. This does not establish native acceptance or authorize sprint close/launch while those gates remain pending.

Last verified: 2026-12-03 by Tank, Web Store0.1.1 preparation working source ca81d678; store-icons/screenshots/package/store-check passed as recorded in docs/webstore/ASSETS.md. Earlier0.1.0 clean-conformance evidence remains in agents/tank/delivery.md; account/release/native acceptance is not inferred from preparation checks.
