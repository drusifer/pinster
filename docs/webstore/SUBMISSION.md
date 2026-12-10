# Pinster 0.1.3 — prepared Web Store submission

Status, December 9, 2026: **Chrome Web Store Item ID recorded: `alnbdpnapihdkigplnhidajfoobojfmb` (owner-provided).** Not yet reported as approved or published. Version 0.1.3 supersedes unuploaded 0.1.2 by restricting pin management to one primary normal window per profile (with Option A auto-failover and explicit primary switching) and fixing three startup duplicate-pin defects (`pendingUrl` adoption, `BOOT`→`STARTUP` live-state preservation, pre-create re-query).

**Action required: upload `dist/pinster-0.1.3.zip` to item `alnbdpnapihdkigplnhidajfoobojfmb` (replacing 0.1.1) before submitting.** Compared to 0.1.1, 0.1.3 adds the `alarms` permission (introduced in 0.1.2), off-host recovery, and single-primary-window management, so the listing text, single purpose, permission justifications, screenshots, test instructions and public privacy policy must be updated too (`PRIVACY.md` is already pushed to `main` in `abb66d9`).

Intended publisher sign-in account: **drew@gs.works**, explicitly selected by the owner. The owner confirms an existing registered developer account; authenticated dashboard access and the associated publisher identity have not been verified. This account choice does not establish a public contact email or trader status.

## Prepared files

- Upload ZIP: `dist/pinster-0.1.3.zip`; SHA256 `80f057c0d925f69ea9e0a1971d8856ea3c2b31e0f87fc5784edba51a115862b3`. Earlier `dist/pinster-0.1.2.zip` and `dist/pinster-0.1.1.zip` are superseded.
- Runtime source SHA256: `9b0bed05069405b741b5f336924be2239d52532349dde7579d20604456f8d01c`; 19 runtime entries, Manifest V3, minimum Chrome 158.
- Store icon: `assets/webstore/icon-128.png`; runtime icons 16/32/48/128 are included in the ZIP.
- Screenshots: `assets/webstore/screenshot-01-setup.png` (`b84a112e…`), `screenshot-02-ready.png` (`da371964…`), `screenshot-03-app.png` (`597e0711…`) (each 1280×800, visually reviewed and approved by Smith). [Provenance](../../assets/webstore/provenance.json) records actual captures and file/source hashes.
- [Listing](LISTING.md), [reviewer instructions](REVIEWER_GUIDE.md), [privacy declarations](PRIVACY_DECLARATIONS.md), and [privacy policy](../../PRIVACY.md).
- Public privacy URL: https://github.com/drusifer/pinster/blob/main/PRIVACY.md. Push the 0.1.3 `PRIVACY.md` commit to `main` so the live URL serves the 0.1.3 policy before submission.

## Release evidence

0.1.3 automated, security & UX verification (December 9, 2026; source `9b0bed05…`, ZIP `80f057c0…`): passed `bobp make lint`, `bobp make test` (`119/119` Node tests), `TMPDIR=/tmp bobp make test-browser` (`6 PASS, 0 FAIL, 1 opt-in SKIP` in CFT 158.0.8127.107), `bobp make store-check`, `bobp make security-scan` (gitleaks 0 leaks, npm audit 0 vulns), `bobp make verify-hook`, Morpheus `/fix` review (`APPROVE`), Smith UX/a11y + visual screenshot review (`APPROVE`), and Switch 0.1.3 security review (`No blocking findings`). Native Chrome Stable session-restore/UI/prompts/idle and real signed-in Gmail remain NOT RUN ([manual validation](../MANUAL_VALIDATION.md)). These checks do not certify publisher identity or Chrome's approval.

Prior baseline reviews: 0.1.2 ([QA](../../agents/trin/0.1.2-qa.md), [security](../../agents/switch/0.1.2-review.md), [lead](../../agents/morpheus/0.1.2-review.md), [SDLC conformance](../../agents/tank/sdlc-check-0.1.2.md)); 0.1.1 ([QA](../../agents/trin/bookmark-release.md), [security](../../agents/switch/bookmark-release.md), [UX](../../agents/smith/webstore-review.md), [code/package](../../agents/morpheus/bookmark-release.md), [assets](ASSETS.md)).

## Remaining account/submission steps

The draft now exists, so do not create a second item. Replace its 0.1.1 package with 0.1.3, then continue with the listing, privacy, distribution and test fields. The sign-in steps below are kept for reference.

1. Authenticate **drew@gs.works** at the [Developer Dashboard](https://chrome.google.com/webstore/devconsole/). The last observed session was Google Sign-In; publisher name/contact verification remain unknown (Item ID is `alnbdpnapihdkigplnhidajfoobojfmb`). A secure sign-in confirmation request expired without dashboard access; no passwords or verification codes were requested in chat.
2. Verify the existing publisher account and complete any outstanding verification or account declarations with the owner. Registration is already confirmed by the owner. Do not infer identity, trader status or payment consent from Git metadata.
3. Inspect existing items before creating a new draft, especially after an interruption. Upload the exact 0.1.3 ZIP to item `alnbdpnapihdkigplnhidajfoobojfmb` through the dashboard (or via `bobp make store-upload` once `CWS_PUBLISHER_ID` and API credentials are set), replacing 0.1.1, and add the `alarms` justification from [PRIVACY_DECLARATIONS.md](PRIVACY_DECLARATIONS.md).
4. Complete the live listing/privacy/distribution/test fields using the prepared files (including the updated 0.1.3 screenshots). Verify current dashboard data definitions and certifications against the reviewed implementation, and verify the public privacy URL. Prepared default is free/public/English/Productivity, subject to actual available form choices and account settings.
5. Submit for review under the owner's publication authorization; record publisher ID, package identity, timestamp, dashboard result and eventual item URL. A successful submission is **under review**, not published. Do not duplicate a potentially successful upload/submit after a disconnect without checking status first.

`bobp make store-prepare` regenerates the kit when the source changes. Do not regenerate unchanged passing artifacts merely to repeat work, and never upload a ZIP whose identity does not match the screenshot and review provenance.

## Automated API v2 targets

With Item ID `alnbdpnapihdkigplnhidajfoobojfmb` recorded, `tools/store-api.mjs` supports authenticated Chrome Web Store API v2 operations via Make/Task without storing credentials in the repository:

- **Required environment variables:** `CWS_PUBLISHER_ID` (safe identifier) and `CWS_ITEM_ID=alnbdpnapihdkigplnhidajfoobojfmb` (32-char lowercase `[a-p]{32}` extension ID), plus one auth mode (checked in order, fail closed if missing/partial):
  1. `CWS_ACCESS_TOKEN` (pre-minted Bearer token)
  2. `CWS_SERVICE_ACCOUNT_FILE` (path to JSON — store outside this repository with `0600` permissions) **or** `CWS_SERVICE_ACCOUNT_JSON` (inline JSON) — signs RS256 JWT with readonly scope for status and write scope for upload/publish
  3. `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, and `CWS_REFRESH_TOKEN` (OAuth 2.0 refresh token)
- **Git release prerequisite (fail-closed, no env-var bypass):** Never release anything that hasn't been merged first. `store-upload` and `store-publish` require a clean Git working tree (`build/` and `dist/` remain gitignored), checked out on `main` (not detached `HEAD` or a feature branch), with `HEAD` merged into and pushed to `origin/main`. Read-only `store-status` has no Git release-state restriction.
- **Targets:**
  - `bobp make store-status` — preflight env vars, then `GET :fetchStatus` (read-only).
  - `bobp make store-upload` — fail-fast `puppeteer`, clean merged `main` (`origin/main`), and `CWS_*` preflight, then sequential `lint` → `test` → `test-browser` → `security-scan` → `package` → `store-check`, then SHA256-verified ZIP `:upload` and bounded status polling until `SUCCEEDED`.
  - `bobp make store-publish` — fail-fast `puppeteer`, clean merged `main` (`origin/main`), and `CWS_*` preflight, then `store-upload`, then `:publish` submission (reports exact returned state such as `PENDING_REVIEW` without assuming publication before Chrome approves).
- **Dashboard-only scope caveat:** Initial item creation, store listing copy, privacy declarations, `alarms` permission justification, distribution settings, and live `PRIVACY.md` URL verification still happen once in the Chrome Web Store Developer Dashboard; API targets only check status, upload the verified ZIP draft, and submit for review.
