# Tank state

## Context

Pinster `0.1.2` release artifacts remain byte-identical and untouched:
- Version `0.1.2`, `minimum_chrome_version: "158"`, 19 runtime entries (`background/recovery.js`), required permissions `alarms`, `bookmarks`, `scripting`, `storage`, `webNavigation` + optional HTTP(S) hosts.
- Source SHA256 (`extension/` and `build/package.json`): `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`
- ZIP SHA256 (`dist/pinster-0.1.2.zip` + `.sha256`): `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492`
- Repository metadata: `origin` is `git@github.com:drusifer/pinster.git` (`main` tracks `origin/main`), SHA256 Git objects; original SHA1→SHA256 migration backup preserved at `/var/home/drusifer/.cache/pinster-git-migrations/20261203T185439Z/`.

## Current Task

Status: Implemented and codified the owner's standing merge-before-release rule ("never release anything that hasn't been merged first") on 2026-12-05 (**ready for `@Trin *qa verify` and `@Switch *sec audit`**).

- **Mechanical Git release guard (`tools/store-api.mjs`):**
  - Added and exported `verifyGitReleaseState({ rootDir = root, runGit } = {})` using safe argv `execFileSync('git', args, ...)` with stripped `GIT_DIR`/`GIT_WORK_TREE`/`GIT_CONFIG*`/`GIT_CONFIG_KEY_*`/`GIT_CONFIG_VALUE_*` override env vars and zero env-var bypasses.
  - Fails closed unless: (a) inside a Git work tree (`rev-parse --is-inside-work-tree === 'true'`), (b) clean working tree (`status --porcelain --untracked-files=all` empty, immune to `status.showUntrackedFiles=no`; gitignored `build/`/`dist/` remain clean), (c) checked out on `main` (`symbolic-ref --short HEAD === 'main'`, rejecting detached HEAD and feature/release branches), (d) `refs/remotes/origin/main` exists (`rev-parse --verify --quiet`) and `HEAD` is an ancestor of `refs/remotes/origin/main` (`merge-base --is-ancestor`, supporting both 40-char SHA1 and 64-char SHA256 objects).
  - Enforced on `upload` and `publish` (NOT read-only `status`) in `preflight`, `uploadPackage`, and `publishItem`; `preflight` checks both Git release state and `CWS_*` env/credential config cleanly.
- **Tests (`test/bootstrap/store-api.test.mjs`):**
  - Updated existing loopback `preflight('upload'|'publish')`, `uploadPackage`, and `publishItem` tests to inject mock `runGit`.
  - Added unit tests covering all pass/fail states (SHA1/SHA256 clean `main`, modified/untracked dirty tree, feature branch, detached `HEAD`, unpushed commit, missing `origin/main`, non-work-tree, zero network calls on block, no env-var bypass, combined preflight reporting, and read-only `status` exemption) plus an end-to-end real temporary Git repo test (`git init` + local bare `origin`, cleaned up in `finally`, verifying real `git` CLI behavior, `GIT_DIR` override resistance, and `status.showUntrackedFiles=no` resistance via both repo config and `GIT_CONFIG_*` env vars).
- **Policy & documentation:**
  - Updated `agents/PROJECT.md` (`## Working rules`), `docs/SDLC.md` (§3, §6, §8, and `Last verified`), `docs/webstore/SUBMISSION.md`, `README.md`, and `Taskfile.yml` `store-upload`/`store-publish` precondition messages.
- **Verification via `bobp make`:**
  - `bobp make lint` PASS, `bobp make test` PASS (106/106; 90 existing + 16 `store-api.test.mjs`), `bobp make security-scan` PASS (gitleaks 0 leaks / npm audit 0 vulnerabilities).
  - `extension/` (`cc5934c9...`), `dist/pinster-0.1.2.zip` (`641a1047...`), `package.json`, `package-lock.json`, and `Makefile` completely untouched.

## Next Steps

1. Hand off to `@Trin *qa verify` and `@Switch *sec audit` for verification of the fail-closed Git release guard before Root commits and pushes to `origin/main`.
2. Owner/conductor retains control of commits/pushes, Developer Dashboard one-time listing/privacy/`alarms` fields, native Chrome Stable manual validation (`docs/MANUAL_VALIDATION.md`), and live `CWS_*` credentials.
