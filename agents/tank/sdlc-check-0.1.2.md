# Pinster 0.1.2 Clean Conformance Check (`*devops sdlc-check`)

- **Date:** 2026-12-04
- **Inspector:** Tank (DevOps Engineer)
- **Verdict:** **CONFORMS (PASS)** (local build/mechanism conformance; native Chrome Stable UI/prompts/idle, real Gmail, and Chrome Web Store upload/submission remain **NOT RUN / pending**)
- **Target build (uncommitted, base HEAD `b588f07`):**
  - Version: `0.1.2`, `minimum_chrome_version: "158"`
  - Permissions: `alarms`, `bookmarks`, `scripting`, `storage`, `webNavigation` (required); `http://*/*`, `https://*/*` (`optional_host_permissions`, zero `host_permissions`)
  - Source SHA256 (`build/package.json`): `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0` (exact match to Trin/Switch/Morpheus reviewed build)
  - ZIP SHA256 (`dist/pinster-0.1.2.zip` + `.sha256`): `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` (deterministic exact match)
  - Entries: `19/19` runtime entries in `dist/pinster-0.1.2.zip` match `extension/` (`background/recovery.js` replaces `background/bookmarks.js`), `manifest.json` at root, 0 byte mismatches

## Clean Rebuild & Gate Results

| # | Command | Result | Observed Output |
|---|---|---|---|
| 1 | `bobp make distclean` | **PASS** (exit 0) | Removed `build/extension`, `build/package.json`, `dist`, `test-results`, `coverage`, `.task`, `node_modules`, `.cache`; preserved `.tools/` and `build/build.out` |
| 2 | `bobp make install` | **PASS** (exit 0) | `npm ci --ignore-scripts` (0 vulnerabilities), installed pinned `chrome@158.0.8127.107` into `.cache/puppeteer/`, ran `install-hooks` |
| 3 | `bobp make lint` | **PASS** (exit 0) | JavaScript syntax and MV3 source/package constraints passed |
| 4 | `bobp make test` | **PASS** (exit 0) | 90/90 tests passed, 0 fail, 0 skip (624.1ms) |
| 5 | `bobp make build` | **PASS** (exit 0) | Built `0.1.2`; source SHA256 `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0` |
| 6 | `bobp make package` | **PASS** (exit 0) | `dist/pinster-0.1.2.zip` SHA256 `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` |
| 7 | `TMPDIR=/tmp bobp make test-browser` | **PASS** (exit 0) | 6 PASS, 1 explicit opt-in diagnostic SKIP (`worker-stop-diagnostic`), 0 FAIL (94134.3ms, CFT `158.0.8127.107`). Shell default `TMPDIR` was 71 bytes, so `TMPDIR=/tmp` kept Chromium `SingletonSocket` under Linux's 108-byte `sun_path` limit |
| 8 | `bobp make security-scan` | **PASS** (exit 0) | `gitleaks 8.30.1` history + ~198.57 KB working-source temp-index scan: `no leaks found`; `npm audit --audit-level=low`: `found 0 vulnerabilities` |
| 9 | `bobp make verify-hook` | **PASS** (exit 0) | `.githooks/pre-commit` rejected fabricated token in disposable index; real Git index untouched (`git diff --staged` empty) |
| 10 | `bobp make store-check` | **PASS** (exit 0) | `v0.1.2` icons/dimensions/manifest/listing/ZIP/source/screenshots/provenance verified; ZIP SHA256 `641a1047...` |

## Conformance Checklist

- **Exact pins verified:**
  - `mise.toml`: `node = "26.3.1"`, `"npm:npm" = "11.16.0"`, `task = "3.55.0"`, `gitleaks = "8.30.1"` (installed versions in `.tools/`: `v26.3.1`, `11.16.0`, `3.55.0`, `8.30.1`, `mise 2026.12.1`).
  - `.node-version`: `26.3.1`.
  - `package.json` & `package-lock.json`: `version: "0.1.2"`, `engines: { node: "26.3.1", npm: "11.16.0" }`, `packageManager: "npm@11.16.0"`, zero runtime `dependencies`, dev-only `puppeteer: "26.0.0"`.
  - `tools/browser.json` & `.puppeteerrc.cjs` & `Taskfile.yml`: `158.0.8127.107` Stable (`linux64`), `.cache/puppeteer/`.
  - `extension/manifest.json`: `version: "0.1.2"`, `minimum_chrome_version: "158"`, 5 sorted required permissions (`alarms`, `bookmarks`, `scripting`, `storage`, `webNavigation`), strict CSP.
- **Dependencies & imports:** Zero non-relative imports in `extension/`; only `puppeteer` + `node:*` built-ins in `tools/` and `test/`.
- **Targets & side doors:** All `Makefile` (`bootstrap`, `help`, `%:` shim) and `Taskfile.yml` (20 recipes) match `docs/SDLC.md` §3 (`format` absence explained). Zero side-door install instructions (`sudo`, `npm install -g`, `--break-system-packages`) in `README.md`, `docs/`, or `tools/`.
- **Hooks & ignores:** `.githooks/pre-commit` (`-rwxr-xr-x`, `gitleaks git --pre-commit --staged --redact`) wired via `git config core.hooksPath = .githooks`; `.gitignore` ignores `node_modules/`, `.tools/`, `.cache/`, `.task/`, `build/`, `dist/`, `.env`, `.env.*`, `test-results/`, `coverage/`, `.security-hook-probe`.
- **`docs/SDLC.md` refreshed:** Updated header, §§1–10, and `Last verified:` for `0.1.2`, `alarms`, 90 Node / 6+1 skip CFT evidence, exact source/ZIP hashes, `TMPDIR=/tmp` Linux `sun_path` note, and honest pending manual/store boundaries. Self-checked against SDLC rubric (`TRUE`, `WHOLE`, `CLEAN`, `CLASS`, `CHECK`, `GAPS`).
- **Boundaries observed:** No edits to `extension/` or `package.json`; no `git commit`, `git push`, or store upload performed.

## Handoff

Hand off to `@Oracle *ora groom` for Sprint Close documentation grooming and SDLC rubric verification.
