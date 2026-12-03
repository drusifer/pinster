# Pinster Chrome Web Store listing

Submission draft, 2026-12-03, aligned with implemented 0.1.1 bookmark recovery. Independent QA/security/package/assets and final code review passed. Authenticated publisher completion remains; no item upload, review submission, or publication is claimed.

## Publisher fields

| Field | Prepared value / remaining work |
|---|---|
| Name | Pinster — from the manifest |
| Summary | Keep apps from one bookmark folder available as ordered pins in each normal Chrome window. |
| Category | Productivity — proposed |
| Language | English — proposed |
| Price / visibility | Free / Public — proposed; verify distribution settings in the actual dashboard |
| Homepage | https://github.com/drusifer/pinster |
| Support | https://github.com/drusifer/pinster/issues |
| Privacy policy URL | https://github.com/drusifer/pinster/blob/main/PRIVACY.md — publish/check the exact URL without login before submission; root policy and Switch declarations exist |
| Version / minimum | Candidate 0.1.1 / Chrome 158; confirm against final ZIP. Recorded test browser: CFT Stable 158.0.8127.107. |

The summary is 90 characters, within the requested 132-character maximum. The dashboard obtains the title and short summary from the package; the detailed description, category, language, homepage and support are listing fields. [Official listing fields](https://developer.chrome.com/docs/webstore/cws-dashboard-listing).

## Detailed description — proposed copy

Keep your everyday web apps available as pinned tabs in each normal Chrome window. Pinster uses one bookmark folder as your app list and helps supported external links open without replacing the pinned app.

Choose a folder, then enable access to each app's site. Direct HTTP and HTTPS bookmarks become apps in folder order; nested folders, unsupported addresses and duplicate URLs are excluded. Missing site access leaves the app waiting rather than adding tabs blindly.

Pinster reuses matching pinned tabs before opening missing apps. A matching pin you created yourself can become managed. Reused pages keep their current address; surplus and unrelated tabs stay open. Pinster does not identify which account a reused page belongs to.

Close, unpin or move an app to pause automatic restoration in that window until Chrome starts again or you choose Restore. Use Restore this window or Restore all windows to bring back missing eligible apps without resetting working pages.

On enabled managed pins, supported ordinary HTTP(S) link clicks and keyboard activations to another hostname open an ordinary tab. Same-host links keep their native behavior. Modifier/middle clicks, downloads, frames, forms, named windows, script navigation and redirects are outside this link protection. Sign-in can leave the app's site; protection pauses until it returns. Startup uses a bounded observation period; very late browser-restored tabs can leave surplus pins.

If a direct external Chrome bookmark replaces an enabled app pin while it is on its app hostname, Pinster opens that destination in an ordinary tab and uses Back in the original pin. If needed, a guarded reload restores the last verified app address. This happens after navigation: unsaved drafts and in-memory state may be lost. Same-host navigation, sign-in/redirecting bookmarks, address-bar/history navigation and bookmarks from an already off-host page remain native. This is bounded recovery, not universal navigation or state protection.

Pinster processes bookmark details, app/link URLs, relevant navigation metadata and tab-management state locally. Full URLs and titles can contain sensitive information. It has no Pinster account, hosted backend or analytics, and does not extract mail bodies, password fields or authentication cookies. Website requests still go to the sites you open. Use normal, non-incognito windows in Chrome 158 or later.

## Single purpose — proposed copy

Keep apps from one bookmark folder available as ordered pins in normal Chrome windows, with bounded supported-link handling and recovery after eligible direct bookmark navigation.

## Privacy/dashboard handoff

The dashboard requires a single purpose, justification for declared permissions, a remote-code declaration, accurate data-use disclosures/certifications and a privacy-policy link. Use Switch's [privacy declarations](PRIVACY_DECLARATIONS.md) and the [root policy](../../PRIVACY.md), reconciling with the final ZIP before certification; this file is not a completed certification. [Official privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

Current 0.1.1 manifest requires `bookmarks`, `storage`, `scripting` and `webNavigation`, plus optional per-selected-exact-host HTTP(S) grants. `webNavigation` supplies transition/document/URL metadata for the implemented direct-bookmark recovery; the permission itself is broader than managed tabs, so the code's managed-tab checks and limited retention matter. No `tabs` or full-history database permission is requested. Local bookmark/URL/navigation/link processing counts as data handling; never describe it as “no user data handled.” Absence of deliberate credential/mail-body extraction does not mean sensitive values cannot occur in URLs/titles.

## Store assets and capture handoff

Capture the actual final UI in a clean profile using public demo sites; no private bookmarks, Gmail, reviews, ratings or fabricated UI. Supply at least one screenshot, maximum five, at 1280×800 or 640×400 with square corners and no padding. A 128×128 PNG store/package icon is also required. Promotional tiles are optional: 440×280 small, 1400×560 marquee. [Official image requirements](https://developer.chrome.com/docs/webstore/images).

Runtime icons exist at `extension/icons/icon-{16,32,48,128}.png`; store icon exists at `assets/webstore/icon-128.png`. Tank captured and visually reviewed actual UI under [ASSETS.md](ASSETS.md): `assets/webstore/screenshot-01-setup.png` (folder/access), `screenshot-02-ready.png` (availability/status), and `screenshot-03-app.png` (controlled managed app retained after an external link). These files and `assets/webstore/provenance.json` are present; provenance records 0.1.1, source `ca81d678…`, CFT158.0.8127.107 and 1280×800 captures. Ready capture uses disclosed fixture-only exact loopback grants. The app capture shows page content, not a fabricated native tab strip. Native permission prompts, bookmark-bar interaction or Gmail are not represented. Recheck source/provenance if the package changes.

## Submission readiness and account boundary

Root observed Google Sign-In, not an authenticated publisher dashboard. Publisher identity, existing registration/payment, verified contact email, item ID, country availability and dashboard errors are unknown. Sign-in belongs in the owner's browser; do not request passwords or 2FA codes in chat.

Publishing requires a registered developer account; first registration includes agreement/policies and a one-time fee. Account setup requires a publisher name and verified contact email. Do not invent these or assume registration is unpaid. [Registration](https://developer.chrome.com/docs/webstore/register), [account setup](https://developer.chrome.com/docs/webstore/set-up-account).

Once independent final QA/security/package/asset gates and authenticated account fields are complete, upload the 0.1.1 ZIP and complete Store Listing, Privacy, Distribution and Test instructions; [REVIEWER_GUIDE.md](REVIEWER_GUIDE.md) supplies the walkthrough. The bookmark fix is implemented, not pending development. Publisher should publish/check the policy URL and certify final declarations. Submit for Review is distinct from approval/publication; the dashboard supports deferred publication. User authorization to prepare/submit is recorded; this document adds no permission gate. [Official publishing flow](https://developer.chrome.com/docs/webstore/publish).
