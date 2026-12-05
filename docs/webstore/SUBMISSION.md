# Pinster 0.1.2 — prepared Web Store submission

Status, December 4, 2026: **owner reports the Web Store draft is created (holding 0.1.1). Not yet reported as submitted for review, approved, or published. Item ID not yet recorded.**

Owner also reports that their UX testing is working as expected. The report does not itemize which [manual checks](../MANUAL_VALIDATION.md) were run, so unlisted native and Gmail checks are not marked as passed. That report predates 0.1.2.

**Action required: the owner's draft holds 0.1.1. Upload `dist/pinster-0.1.2.zip` to replace it before submitting.** Version 0.1.2 adds the `alarms` permission and changes recovery behavior, so the listing text, single purpose, permission justifications, test instructions and public privacy policy must be updated too. The updated PRIVACY.md is not committed or pushed, so the public policy URL still shows the 0.1.1 text.

Intended publisher sign-in account: **drew@gs.works**, explicitly selected by the owner. The owner confirms an existing registered developer account; authenticated dashboard access and the associated publisher identity have not been verified. This account choice does not establish a public contact email or trader status.

## Prepared files

- Upload ZIP: `dist/pinster-0.1.2.zip`; SHA256 `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492`. The earlier `dist/pinster-0.1.1.zip` is kept for reference only.
- Runtime source SHA256: `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`; 19 runtime entries, Manifest V3, minimum Chrome158.
- Store icon: `assets/webstore/icon-128.png`; runtime icons16/32/48/128 are included in the ZIP.
- Screenshots: `assets/webstore/screenshot-01-setup.png`, `screenshot-02-ready.png`, `screenshot-03-app.png` (each1280×800). [Provenance](../../assets/webstore/provenance.json) records actual captures and file/source hashes.
- [Listing](LISTING.md), [reviewer instructions](REVIEWER_GUIDE.md), [privacy declarations](PRIVACY_DECLARATIONS.md), and [privacy policy](../../PRIVACY.md).
- Public privacy URL: https://github.com/drusifer/pinster/blob/main/PRIVACY.md. The 0.1.1 text was published in source commit `87b9d21`; the rendered policy was verified in the shared browser while GitHub offered Sign in, without requiring login, on December 3, 2026.

## Release evidence

0.1.2 independent automated verification (December 4, 2026; source `cc5934c9…`, ZIP `641a1047…`, 19/19 byte-identical entries): passed independent [QA](../../agents/trin/0.1.2-qa.md) (90/90 Node tests, 6 CFT 158 browser passes, 1 explicit opt-in diagnostic skip, `lint`, `store-check`), [security](../../agents/switch/0.1.2-review.md) (`No blocking findings`, `security-scan` 0 leaks / 0 npm vulnerabilities, `verify-hook` PASS), [lead code/architecture review](../../agents/morpheus/0.1.2-review.md) (`APPROVE`), and [Tank clean SDLC conformance](../../agents/tank/sdlc-check-0.1.2.md) (after earlier 0.1.2 builds failed QA — historical ZIPs `4553247f`, `63c2902c`, `a31e648c` — and were fixed). Smith 0.1.2 UAT and visual re-review of recaptured 0.1.2 screenshots remain pending. Recovery cases use CDP-emulated bookmark and address-bar transitions and a real alarm after closing the worker; native bookmark/address-bar input, native idle suspension, permission prompts, and real signed-in Gmail remain NOT RUN ([manual validation](../MANUAL_VALIDATION.md)). Recovery discards unsaved page state in the pin. Known limit: a script-opened sign-in with no redirect, form step or return address can be moved after settling. These checks do not certify publisher identity or Chrome's approval.

0.1.1 reviews (earlier package): [QA](../../agents/trin/bookmark-release.md), [security](../../agents/switch/bookmark-release.md), [UX](../../agents/smith/webstore-review.md), [code/package](../../agents/morpheus/bookmark-release.md), [assets](ASSETS.md).

## Remaining account/submission steps

The draft now exists, so do not create a second item. Replace its 0.1.1 package with 0.1.2, then continue with the listing, privacy, distribution and test fields. The sign-in steps below are kept for reference.

1. Authenticate **drew@gs.works** at the [Developer Dashboard](https://chrome.google.com/webstore/devconsole/). The last observed session was Google Sign-In; publisher name/contact verification and item ID remain unknown. A secure sign-in confirmation request expired without dashboard access; no passwords or verification codes were requested in chat.
2. Verify the existing publisher account and complete any outstanding verification or account declarations with the owner. Registration is already confirmed by the owner. Do not infer identity, trader status or payment consent from Git metadata.
3. Inspect existing items before creating a new draft, especially after an interruption. Upload the exact 0.1.2 ZIP to the existing draft through the dashboard, replacing 0.1.1, and add the `alarms` justification from [PRIVACY_DECLARATIONS.md](PRIVACY_DECLARATIONS.md).
4. Complete the live listing/privacy/distribution/test fields using the prepared files. Verify current dashboard data definitions and certifications against the reviewed implementation, and verify the public privacy URL. Prepared default is free/public/English/Productivity, subject to actual available form choices and account settings.
5. Submit for review under the owner's publication authorization; record publisher/item IDs, package identity, timestamp, dashboard result and eventual item URL. A successful submission is **under review**, not published. Do not duplicate a potentially successful upload/submit after a disconnect without checking status first.

`bobp make store-prepare` regenerates the kit when the source changes. Do not regenerate unchanged passing artifacts merely to repeat work, and never upload a ZIP whose identity does not match the screenshot and review provenance.

## Automated API v2 targets (after item ID exists)

Once the item ID and publisher ID exist, `tools/store-api.mjs` supports authenticated Chrome Web Store API v2 operations via Make/Task without storing credentials in the repository:

- **Required environment variables:** `CWS_PUBLISHER_ID` (safe identifier) and `CWS_ITEM_ID` (32-char lowercase `[a-p]{32}` extension ID), plus one auth mode (checked in order, fail closed if missing/partial):
  1. `CWS_ACCESS_TOKEN` (pre-minted Bearer token)
  2. `CWS_SERVICE_ACCOUNT_FILE` (path to JSON — store outside this repository with `0600` permissions) **or** `CWS_SERVICE_ACCOUNT_JSON` (inline JSON) — signs RS256 JWT with readonly scope for status and write scope for upload/publish
  3. `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, and `CWS_REFRESH_TOKEN` (OAuth 2.0 refresh token)
- **Git release prerequisite (fail-closed, no env-var bypass):** Never release anything that hasn't been merged first. `store-upload` and `store-publish` require a clean Git working tree (`build/` and `dist/` remain gitignored), checked out on `main` (not detached `HEAD` or a feature branch), with `HEAD` merged into and pushed to `origin/main`. Read-only `store-status` has no Git release-state restriction.
- **Targets:**
  - `bobp make store-status` — preflight env vars, then `GET :fetchStatus` (read-only).
  - `bobp make store-upload` — fail-fast `puppeteer`, clean merged `main` (`origin/main`), and `CWS_*` preflight, then sequential `lint` → `test` → `test-browser` → `security-scan` → `package` → `store-check`, then SHA256-verified ZIP `:upload` and bounded status polling until `SUCCEEDED`.
  - `bobp make store-publish` — fail-fast `puppeteer`, clean merged `main` (`origin/main`), and `CWS_*` preflight, then `store-upload`, then `:publish` submission (reports exact returned state such as `PENDING_REVIEW` without assuming publication before Chrome approves).
- **Dashboard-only scope caveat:** Initial item creation, store listing copy, privacy declarations, `alarms` permission justification, distribution settings, and live `PRIVACY.md` URL verification still happen once in the Chrome Web Store Developer Dashboard; API targets only check status, upload the verified ZIP draft, and submit for review.
