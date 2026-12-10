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

Keep your everyday web apps available as pinned tabs in one primary normal Chrome window per profile. Pinster uses one bookmark folder as your app list and helps supported external links open without replacing the pinned app.

Choose a folder, then enable access to each app's site. Direct HTTP and HTTPS bookmarks become apps in folder order; nested folders, unsupported addresses and duplicate URLs are excluded. Missing site access leaves the app waiting rather than adding tabs blindly.

Pinster manages pins in one primary normal window so opening extra windows does not duplicate your pinned apps or increase memory usage. If the primary window closes while another normal window is open, Pinster automatically promotes a remaining window as the new primary. You can also open Pinster from another normal window and choose Use this window as primary; tabs in other windows are left intact.

Pinster reuses matching pinned tabs (including restoring tabs whose address is still loading) before opening missing apps. A matching pin you created yourself can become managed. Reused pages keep their current address; surplus and unrelated tabs stay open. Pinster does not identify which account a reused page belongs to.

Close, unpin or move an app to pause automatic restoration in the primary window until Chrome starts again or you choose Restore pins. Restore pins brings back missing eligible apps without resetting working pages.

On enabled managed pins, supported ordinary HTTP(S) link clicks and keyboard activations to another hostname open an ordinary tab. Same-host links keep their native behavior. Modifier/middle clicks, downloads, frames, forms, named windows, script navigation and redirects are not intercepted at click time. Startup uses a bounded observation period; very late browser-restored tabs can leave surplus pins.

If an app pin leaves its site, Pinster opens that destination in an ordinary tab and reloads the pin at its app address. Unsaved drafts and other page state in the pin are lost. For a direct Chrome bookmark or an external address you enter in the address bar this happens at once and switches to the new tab. For other navigation such as Back/Forward or a script it happens after about 30 to 60 seconds of a settled page, in a background tab, and only once per destination site for that pin until you open an address in it from the address bar or a bookmark, or use Restore pins. Sign-in stays in the pinned tab: a pin that leaves through a redirect or a form submission, continues off its site with one, is sent to an address that points back to the app, or that Pinster cannot account for, is left alone until it returns. A sign-in page opened by a script with none of those signs cannot be told apart and may be moved if it waits long enough. Recovery happens after navigation. Same-site navigation and unpinned or unmanaged tabs are not affected.

Pinster processes bookmark details, app/link URLs, relevant navigation metadata and tab-management state locally. Full URLs and titles can contain sensitive information. It has no Pinster account, hosted backend or analytics, and does not extract mail bodies, password fields or authentication cookies. Website requests still go to the sites you open. Use normal, non-incognito windows in Chrome 158 or later.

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
