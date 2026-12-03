# Project: pinster

<!--
Project facts and rules for agents. `bobp install` creates agents/PROJECT.md from this
template when it is missing, and no later command overwrites it. AGENTS.md is overwritten
by `bobp update`, so project instructions belong here. Keep it short; link to detail.
-->

## What this is
Pinster is a local Manifest V3 Chrome extension: one bookmark folder defines ordered app pins in normal windows, with bounded external-link protection and direct-bookmark recovery. Reviewed version0.1.1 adds `webNavigation` and guarded Back/reload recovery; reload can lose volatile page state. Automated QA/security/UX/code and store-kit checks passed; native lifecycle/Gmail acceptance and authenticated Web Store submission remain pending.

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
- Preserve app state/surplus/unrelated tabs. Per-host grants are required for unbound restoration as well as link protection.

## Do not touch
- Never operate on the owner's real browser profile/private Gmail to manufacture acceptance. Use isolated test profiles; mark unavailable real Gmail evidence pending.

## Known traps
- Test commands print bootstrap-only status until product suites exist. A load smoke is not product acceptance.
- CFT is full browser, not old headless shell. Wait for worker startup before enumerating extensions.
- Secret source scans use a temporary index and leave the real Git index intact. Root handles the separately authorized repository snapshot and GitHub setup.
