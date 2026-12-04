# Pinster 0.1.1 — prepared Web Store submission

Status, December 3, 2026: **reviewed release kit ready; publisher sign-in required. No store item has been uploaded, submitted for review, approved, or published.**

## Prepared files

- Upload ZIP: `dist/pinster-0.1.1.zip`; SHA256 `163f95a9944ba5f6057089cf4416d5dfaeda42bfea47aa08d2bf46a34c500459`.
- Runtime source SHA256: `ca81d678797593ba6dc5ab54bb348f78b576e77eb97904f09cd40172c94914bb`; 19 runtime entries, Manifest V3, minimum Chrome158.
- Store icon: `assets/webstore/icon-128.png`; runtime icons16/32/48/128 are included in the ZIP.
- Screenshots: `assets/webstore/screenshot-01-setup.png`, `screenshot-02-ready.png`, `screenshot-03-app.png` (each1280×800). [Provenance](../../assets/webstore/provenance.json) records actual captures and file/source hashes.
- [Listing](LISTING.md), [reviewer instructions](REVIEWER_GUIDE.md), [privacy declarations](PRIVACY_DECLARATIONS.md), and [privacy policy](../../PRIVACY.md).
- Public privacy URL: https://github.com/drusifer/pinster/blob/main/PRIVACY.md. Published in source commit `87b9d21`; the rendered policy was verified in the shared browser while GitHub offered Sign in, without requiring login, on December 3, 2026.

## Verified release evidence

Independent QA:50 Node tests,5 browser passes,1 explicit opt-in diagnostic skip; lint and store-check passed. Security/privacy/tooling review found no blocking findings; secret scanning and npm audit passed. Store UX/assets and final code/package review approved the bounded candidate. [QA](../../agents/trin/bookmark-release.md), [security](../../agents/switch/bookmark-release.md), [UX](../../agents/smith/webstore-review.md), [code/package](../../agents/morpheus/bookmark-release.md), [assets](ASSETS.md).

The bookmark case uses shipped recovery with CDP-emulated bookmark intent, not a native bookmark-bar click. Back preserved a controlled draft in the fixture; guarded reload can lose unsaved state. Redirect/history/already-off-host cases remain native. Earlier timing/diagnostic limits and unrun native/Gmail checks remain disclosed; these reviews do not certify publisher identity or Chrome's approval.

## Remaining account/submission steps

1. Authenticate the intended publisher at the [Developer Dashboard](https://chrome.google.com/webstore/devconsole/). Current observed session is Google Sign-In; registration/payment status, publisher name/contact verification and item ID are unknown. A secure sign-in confirmation request expired without dashboard access; no passwords or verification codes were requested in chat.
2. Complete any genuine registration, verification or account declarations with the owner. Do not infer identity, trader status or payment consent from Git metadata.
3. Inspect existing items before creating a new draft, especially after an interruption. Upload the exact0.1.1 ZIP through the dashboard: the [official API](https://developer.chrome.com/docs/webstore/api) requires first-item creation there; subsequent updates can use the API.
4. Complete the live listing/privacy/distribution/test fields using the prepared files. Verify current dashboard data definitions and certifications against the reviewed implementation, and verify the public privacy URL. Prepared default is free/public/English/Productivity, subject to actual available form choices and account settings.
5. Submit for review under the owner's publication authorization; record publisher/item IDs, package identity, timestamp, dashboard result and eventual item URL. A successful submission is **under review**, not published. Do not duplicate a potentially successful upload/submit after a disconnect without checking status first.

`bobp make store-prepare` regenerates the kit when the source changes. Do not regenerate unchanged passing artifacts merely to repeat work, and never upload a ZIP whose identity does not match the screenshot and review provenance.
