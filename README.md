# Pinster

Pinster is a local Manifest V3 Chrome extension that keeps apps from one bookmark folder available as ordered pinned tabs in each normal Chrome window.

**Development status:** Pin management and bounded external-link protection are implemented in the current development candidate. Automated checks and independent QA, security, UX, and final code/package reviews passed. Native Chrome/Gmail acceptance remains pending. This is not a launch-approved release.

## Build and load

The current bootstrap supports Linux x86_64. Prerequisites: the `bobp` CLI, Git, make, curl, sha256sum, zip/unzip, and Chrome system libraries. Bootstrap installs the pinned local tools; shell activation is unnecessary. Initialize local Git with `git init` if this directory is not already a repository, because installation configures a local hook.

Run from the repository root:

```sh
bobp make bootstrap
bobp make install
bobp make build
```

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Choose **Load unpacked** and select this repository's **`build/extension`** directory.
3. Click Pinster's toolbar icon in the normal window you want to manage to open its settings.
4. Choose a bookmark folder and select **Use this folder**.
5. Select **Enable access** for each app hostname and approve Chrome's site-access request. Apps without access remain visibly waiting.

After changing extension source, rebuild and use **Reload** on Pinster's `chrome://extensions` card.

The tested automation browser is full Chrome for Testing **158.0.8127.107** on Linux x64. The manifest requires Chrome **158** or later. Current desktop Chrome Stable is the intended delivery target; other browsers, mobile, incognito, popup windows and app windows are outside scope.

## How pins work

- Only the selected folder's **direct HTTP(S) bookmark children** become apps, in folder order. Nested folders, unsupported URLs and repeated serialized URLs are excluded; the first URL occurrence wins. Settings lists exclusions.
- Each eligible app gets a pin in each normal window, subject to site access. Missing pins open inactive. Applying configuration or Restore places managed pins in folder order after unrelated pins.
- Pinster first reuses pinned tabs matching the exact entry URL, then unused pins on the **exact hostname**, taking the leftmost candidate. Ordinary unpinned tabs are not adopted. Matching manual pins can become managed; Pinster cannot identify accounts, so a same-host match may be a different account.
- Reused pages keep their current URL and state. Surplus and unrelated tabs remain open. Different hostnames, including `mail.google.com` and `docs.google.com`, are separate apps.
- Closing, unpinning or moving a managed pin suppresses its automatic restoration in the source window until Chrome starts again or you choose Restore. Routine events do not continually undo your manual tab order.
- **Restore this window** clears suppression and reconciles that window; **Restore all windows** does so across normal windows. Both require the relevant site access and preserve working pages.
- Bookmark edits/removal or changing the folder release obsolete bindings without closing, unpinning or navigating those tabs. A missing folder pauses reconciliation until you select a valid one.

New windows and startup use a bounded observation period before adding missing apps. Chrome can restore tabs later, so universal duplicate-free startup is not guaranteed. If an opening is uncertain, check your tabs and status before using Restore.

Disable or remove Pinster through `chrome://extensions` to stop it. Existing pins and other tabs stay open.

## Site access

Required permissions are `bookmarks`, `storage` and `scripting`; HTTP(S) host permissions are optional. Setup requests each selected **exact hostname** through your Enable access action. Chrome's grant covers the site across paths and ports on HTTP and HTTPS; it is not limited to the bookmark URL or one pin. Other subdomains require separate grants.

Pinster needs host access to recognize existing pins before adopting or creating them. Denying or revoking access leaves tabs intact and defers unbound restoration, including after startup; Restore cannot bypass a missing grant. The optional host patterns allow arbitrary bookmarked sites, but access is requested per configured hostname. Settings are local; Pinster has no hosted service.

## External-link protection

With access enabled, Pinster handles supported ordinary HTTP(S) anchors activated by an unmodified primary click or keyboard in a managed pin's top-level document on its configured hostname. Empty, `_self` and `_blank` targets are supported. Same-host links keep native navigation; external hostnames, including Gmail to Google Docs, open an active, unpinned tab in the source window while preserving the app.

This boundary excludes modifier/middle clicks, downloads, named-window targets, `_top`/`_parent` targets, frames, forms, scripts, `window.open`, browser actions and non-HTTP(S) URLs. App-driven navigation and server redirects pass through; protection pauses off-host and resumes on return. It does not promise universal navigation or sign-in protection. Failed requests offer Retry where safe; uncertain openings offer Check tabs, Copy link and Dismiss without replaying the opening or navigating the app away.

## Checks and package

```sh
bobp make test          # unit/integration and bootstrap contracts
bobp make test-browser  # rebuild, then packaged-extension CFT fixtures
bobp make lint
bobp make security-scan
bobp make package
```

Packaging writes `dist/pinster-0.1.0.zip` and `dist/pinster-0.1.0.zip.sha256`; the ZIP contains the extension with `manifest.json` at its root. `build/package.json` records the built source identity. `bobp make help` lists all targets, including the optional interactive `run` target.

Recorded candidate automation: **31 Node tests passed; 4 browser tests passed, with 1 optional diagnostic skipped**; lint and security scans passed. Controlled fixtures cover pins, supported links, source preservation, recovery/non-replay and documented worker termination/wake. Fixture grants and fault injection do not validate native permission prompts. See [Phase 2 evidence](agents/neo/phase2.md), source hash `d6a6a276…`; an earlier broad-CDP worker-stop diagnostic failure remains recorded in the [Phase 1 evidence](agents/neo/phase1.md).

**Not yet verified:** native Stable startup/session restore (on/off/delayed), native grant/deny/revoke prompts, native idle-worker lifecycle, and real signed-in Gmail/sign-in behavior. Automated fixture results do not establish these acceptance outcomes. The [manual validation checklist](docs/MANUAL_VALIDATION.md) provides operator steps and a result template; no manual pass is claimed.

See [SDLC](docs/SDLC.md) for exact tool pins and build procedures, [stories](docs/USER_STORIES.md) for intended behavior, and [quality strategy](docs/TEST_STRATEGY.md) for required acceptance evidence.

No license grant is provided with this repository.
