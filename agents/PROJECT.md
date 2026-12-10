# Project: pinster

<!--
Project facts and rules for agents. `bobp install` creates agents/PROJECT.md from this
template when it is missing, and no later command overwrites it. AGENTS.md is overwritten
by `bobp update`, so project instructions belong here. Keep it short; link to detail.
-->

## What this is
Pinster is a local Manifest V3 Chrome extension: one bookmark folder defines ordered app pins in one primary normal Chrome window per profile (with Option A auto-failover and explicit `SET_PRIMARY_WINDOW` switch), bounded external-link protection, and off-host pin recovery. Version `0.1.3` (source `9b0bed05`, ZIP `80f057c0`, CWS Item ID `alnbdpnapihdkigplnhidajfoobojfmb`) adds single-primary-window scoping (`ADR-0006`) and startup duplicate-pin guards (B1 `pendingUrl`, B2 `STARTUP` live binding/mutation preservation, B3 pre-create re-query + L1–L3 polish) on top of `0.1.2` off-host recovery (`ADR-0005`: immediate bookmark/address-bar recovery + 30-second alarm sweep; redirect/form sign-ins stay in the pin; reload discards volatile page state). Automated and review gates pass (`lint`, `119/119` Node, `6 PASS / 0 FAIL / 1 opt-in SKIP` CFT 158, `package`, `store-screenshots`, `store-check`, `security-scan`, `verify-hook`, Morpheus `APPROVE`, Smith `APPROVE`, Switch `No blocking findings`). **Web Store `0.1.3` submitted for review on Dec 9, 2026 (under review; awaiting Chrome approval/publication).** Native Chrome Stable lifecycle/prompts/idle/UI and real Gmail manual acceptance (`docs/MANUAL_VALIDATION.md`) remain operator-side NOT RUN.

## Stack and layout
- **Languages/runtimes:** JavaScript ES modules, Node26.3.1/npm11.16.0; no runtime dependencies. Dev-only Puppeteer26.0.0/full CFT158.0.8127.107 Stable; manifest minimum158.
- **Entry points:** extension/manifest.json, background/worker.js, ui/options.html.
- **Layout:** extension/ ships; tools/ owns build helpers; test/bootstrap/, test/unit/, test/integration/, and test/browser/ verify setup and product behavior. mise/Task/Make provide local automation.

## Commands
Run through `bobp make <target>` where a Makefile exists; `docs/SDLC.md` is authoritative.

| Task | Command |
|---|---|
| Set up | `bobp make bootstrap`, `bobp make install` (local Git required for hooks) |
| Test | `bobp make test`; `bobp make test-browser` |
| Lint/security | `bobp make lint`; `bobp make security-scan`; `bobp make verify-hook` |
| Build/package | `bobp make build`; `bobp make package` |
| Run locally | `bobp make run` (disposable interactive CFT profile) |

## Key documents
- `docs/SDLC.md`: exact tools, commands, gates and known gaps; Tank owns edits.
- `docs/ARCH.md`, `docs/DECISIONS.md`: architecture/contracts.
- `docs/USER_STORIES.md`, `docs/TEST_STRATEGY.md`: outcomes/evidence.
- `task.md`: current sprint board

## Working rules
- Owner delegated routine decisions/review gates; use persona subagents and task.md phases.
- Root conductor handles separately requested GitHub repo; no incidental commits/remotes/publication by persona agents.
- **Never release anything that hasn't been merged first:** nothing may be released (`store-upload` / `store-publish`) unless committed on a clean working tree, merged to `main`, and pushed to `origin/main` first (enforced fail-closed by `verifyGitReleaseState` in `tools/store-api.mjs`; no env-var bypass).
- Preserve app state/surplus/unrelated tabs. Per-host grants are required for unbound restoration as well as link protection.

## Do not touch
- Never operate on the owner's real browser profile/private Gmail to manufacture acceptance. Use isolated test profiles; mark unavailable real Gmail evidence pending.

## Known traps
- A browser load smoke or CFT fixture run is not native Chrome Stable or real Gmail acceptance (`docs/MANUAL_VALIDATION.md` remains NOT RUN). Prefix `TMPDIR=/tmp` before `bobp make test-browser` if the shell `TMPDIR` is long (Linux 108-byte `sun_path` limit; see `docs/SDLC.md` §9).
- CFT is full browser, not old headless shell. Wait for worker startup before enumerating extensions.
- Secret source scans use a temporary index and leave the real Git index intact. Root handles the separately authorized repository snapshot and GitHub setup.
