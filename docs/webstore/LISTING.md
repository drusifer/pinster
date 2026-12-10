# Pinster Chrome Web Store listing

Submission draft, updated 2026-12-09, aligned with 0.1.3 single-primary-window scoping, Option A auto-failover, and startup duplicate-pin fixes (source `9b0bed05…`, ZIP `80f057c0…`). 0.1.3 builds on 0.1.2 off-host recovery and passed Neo's automated gates (`lint`, `119/119` Node, `6 PASS + 1 opt-in SKIP` CFT 158) and Smith's visual/UX review of the recaptured 0.1.3 screenshots; independent 0.1.3 QA/security gates and [manual Chrome Stable/Gmail checks](../MANUAL_VALIDATION.md) are tracked in [SUBMISSION.md](SUBMISSION.md). The owner reports a store draft exists holding 0.1.1; its package must be replaced with `dist/pinster-0.1.3.zip` and updated `PRIVACY.md` pushed to `main` before submission. No review submission or publication is claimed.

## Publisher fields

| Field | Prepared value / remaining work |
|---|---|
| Name | Pinster — from the manifest |
| Summary | Keep apps from one bookmark folder available as ordered pins in your primary normal Chrome window. |
| Category | Productivity — proposed |
| Language | English — proposed |
| Price / visibility | Free / Public — proposed; verify distribution settings in the actual dashboard |
| Homepage | https://github.com/drusifer/pinster |
| Support | https://github.com/drusifer/pinster/issues |
| Privacy policy URL | https://github.com/drusifer/pinster/blob/main/PRIVACY.md — publish/check the exact URL without login before submission; root policy and Switch declarations exist |
| Version / minimum | Candidate 0.1.3 / Chrome 158; confirm against final ZIP. Recorded test browser: CFT Stable 158.0.8127.107. |

The summary is 98 characters, within the requested 132-character maximum. The dashboard obtains the title and short summary from the package; the detailed description, category, language, homepage and support are listing fields. [Official listing fields](https://developer.chrome.com/docs/webstore/cws-dashboard-listing).

## Detailed description — proposed copy

Your pinned tabs, always where you expect them — never lost, never overwritten.

Pinster turns one Chrome bookmark folder into a consistent, ordered set of pinned tabs in your primary Chrome window. Open Chrome, click external links, or accidentally navigate away from a pin — your everyday web apps stay right where they belong.

How it works:
• One folder, always in order — Pick a bookmark folder and grant access to those app sites. Your bookmarks become pinned tabs in that exact order, reusing tabs you already have open.
• Always there in your primary window — Pinster manages pins in one primary Chrome window per profile so extra windows stay fast and uncluttered. If the primary window closes, another open window automatically takes over — or switch primary windows anytime in settings.
• External links never hijack your pins — Clicking a link to another site inside a pinned app opens a regular tab instead of replacing your app.
• Accidental navigation recovers automatically — Type a URL or open a bookmark inside a pinned tab and Pinster moves that page to a regular tab and restores your pinned app, while leaving sign-in redirects and login forms alone so you can still sign in.
• You stay in control — Close or unpin an app to pause it for the session, and click Restore pins anytime to bring back anything missing without disturbing working tabs.

Private and local: Pinster processes your selected bookmarks, URLs, and tab state locally on your device — no account, no external server, no analytics. Works in normal (non-incognito) windows on Chrome 158+.

## Single purpose — proposed copy

Keep apps from one bookmark folder available as ordered pins in one primary normal Chrome window per profile, with bounded supported-link handling and recovery of app pins that navigate away, leaving sign-in redirects and form submissions in place.

## Privacy/dashboard handoff

The dashboard requires a single purpose, justification for declared permissions, a remote-code declaration, accurate data-use disclosures/certifications and a privacy-policy link. Use Switch's [privacy declarations](PRIVACY_DECLARATIONS.md) and the [root policy](../../PRIVACY.md), reconciling with the final ZIP before certification; this file is not a completed certification. [Official privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

Current 0.1.3 manifest requires `bookmarks`, `storage`, `scripting`, `webNavigation` and `alarms` (unchanged from 0.1.2), plus optional per-selected-exact-host HTTP(S) grants. `webNavigation` supplies transition/document/URL metadata for off-host recovery; the permission itself is broader than managed tabs, so the code's managed-tab checks and limited retention matter. `alarms` runs the 30-second recovery check. No `tabs` or full-history database permission is requested. Local bookmark/URL/navigation/link processing counts as data handling; never describe it as “no user data handled.” Absence of deliberate credential/mail-body extraction does not mean sensitive values cannot occur in URLs/titles.

## Store assets and capture handoff

Capture the actual final UI in a clean profile using public demo sites; no private bookmarks, Gmail, reviews, ratings or fabricated UI. Supply at least one screenshot, maximum five, at 1280×800 or 640×400 with square corners and no padding. A 128×128 PNG store/package icon is also required. Promotional tiles are optional: 440×280 small, 1400×560 marquee. [Official image requirements](https://developer.chrome.com/docs/webstore/images).

Runtime icons exist at `extension/icons/icon-{16,32,48,128}.png`; store icon exists at `assets/webstore/icon-128.png`. Actual UI captures under [ASSETS.md](ASSETS.md): `assets/webstore/screenshot-01-setup.png` (folder/access setup), `screenshot-02-ready.png` (primary-window availability and status), and `screenshot-03-app.png` (controlled managed app retained after an external link). 0.1.3 captures were regenerated via `bobp make store-screenshots` and visually reviewed and approved by Smith (provenance records 0.1.3, source `9b0bed05…`, CFT 158.0.8127.107, and 1280×800 PNGs). Ready capture uses disclosed fixture-only exact loopback grants. The app capture shows page content, not a fabricated native tab strip. Native permission prompts, bookmark-bar interaction or Gmail are not represented. Recheck source/provenance if the package changes.

## Submission readiness and account boundary

Root observed Google Sign-In, not an authenticated publisher dashboard. Publisher identity, existing registration/payment, verified contact email, item ID, country availability and dashboard errors are unknown. Sign-in belongs in the owner's browser; do not request passwords or 2FA codes in chat.

Publishing requires a registered developer account; first registration includes agreement/policies and a one-time fee. Account setup requires a publisher name and verified contact email. Do not invent these or assume registration is unpaid. [Registration](https://developer.chrome.com/docs/webstore/register), [account setup](https://developer.chrome.com/docs/webstore/set-up-account).

The owner's draft exists. After remaining UAT/manual checks the owner chooses, replace its 0.1.1 package with `dist/pinster-0.1.3.zip` and complete Store Listing, Privacy, Distribution and Test instructions, including the `alarms` justification; [REVIEWER_GUIDE.md](REVIEWER_GUIDE.md) supplies the walkthrough. Publisher should publish/check the updated `PRIVACY.md` URL and certify final declarations. Submit for Review is distinct from approval/publication; the dashboard supports deferred publication. User authorization to prepare/submit is recorded; this document adds no permission gate. [Official publishing flow](https://developer.chrome.com/docs/webstore/publish).
