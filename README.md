# Pinster

Pinster is a local Manifest V3 Chrome extension that keeps apps from one bookmark folder available as ordered pinned tabs in your primary normal Chrome window.

**Development status:** Pin management (single primary normal window per profile with Option A auto-failover and startup duplicate-pin guards), bounded external-link protection, and off-host pin recovery are implemented. Version `0.1.3` (source `9b0bed05`, ZIP `80f057c0`) passes `lint`, `119/119` Node tests, `6 PASS / 0 FAIL / 1 opt-in SKIP` CFT `158.0.8127.107` browser tests, and fresh packaging/screenshots; final `0.1.3` independent QA (`@Trin`), security (`@Switch`), and UX/visual screenshot (`@Smith`) verification runs next (prior `0.1.2` gates passed on `cc5934c9`/`641a1047`). Native Chrome Stable lifecycle/prompts/idle/UI, real Gmail acceptance ([manual validation](docs/MANUAL_VALIDATION.md)), and Chrome Web Store `0.1.3` upload/submission remain pending. This is not a launch-approved or published release.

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
- Pinster manages pins in **one primary normal Chrome window** per profile, subject to site access; secondary normal windows are left untouched so opening extra windows does not duplicate heavy web apps. Missing pins open inactive. Applying configuration, switching primary window, or **Restore pins** places managed pins in folder order after unrelated pins.
- If the primary window closes while another normal window is open, Pinster automatically promotes a remaining normal window (preferring existing matching pins, then the focused window, then the lowest window ID) and waits the bounded observation period before adding missing apps. To move management manually, open Settings from another normal window and choose **Use this window as primary**; existing pins in the former primary window remain open as ordinary unmanaged pins.
- Pinster first reuses pinned tabs matching the exact entry URL (including `pendingUrl` while restoring or loading), then unused pins on the **exact hostname**, taking the leftmost candidate. Ordinary unpinned tabs are not adopted. Matching manual pins can become managed; Pinster cannot identify accounts, so a same-host match may be a different account.
- Reused pages keep their current URL and state. Surplus and unrelated tabs remain open. Different hostnames, including `mail.google.com` and `docs.google.com`, are separate apps.
- Closing, unpinning or moving a managed pin suppresses its automatic restoration in the primary window until Chrome starts again or you choose **Restore pins**. Routine events do not continually undo your manual tab order.
- **Restore pins** clears suppression and reconciles the primary window; it requires the relevant site access and preserves working pages.
- Bookmark edits/removal or changing the folder release obsolete bindings without closing, unpinning or navigating those tabs. A missing folder pauses reconciliation until you select a valid one.

Startup and primary-window failover use a bounded observation period (2 quiet seconds, up to 10 seconds) and re-read live tabs before creating missing apps. Chrome can restore tabs later, so universal duplicate-free startup is not guaranteed; surplus tabs are always preserved. If an opening is uncertain, check your tabs and status before using **Restore pins**.

Disable or remove Pinster through `chrome://extensions` to stop it. Existing pins and other tabs stay open.

## Site access

Required permissions are `bookmarks`, `storage`, `scripting`, `webNavigation` and `alarms`; HTTP(S) host permissions are optional. Navigation access lets Pinster see how a managed pin left its app and verify the current document before recovery. The alarm wakes the background worker every 30 seconds for the catch-all recovery check. Setup requests each selected **exact hostname** through your Enable access action. Chrome's grant covers the site across paths and ports on HTTP and HTTPS; it is not limited to the bookmark URL or one pin. Other subdomains require separate grants.

Pinster needs host access to recognize existing pins before adopting or creating them. Denying or revoking access leaves tabs intact and defers unbound restoration, including after startup; Restore cannot bypass a missing grant. The optional host patterns allow arbitrary bookmarked sites, but access is requested per configured hostname. Settings are local; Pinster has no hosted service.

## External-link protection

With access enabled, Pinster handles supported ordinary HTTP(S) anchors activated by an unmodified primary click or keyboard in a managed pin's top-level document on its configured hostname. Empty, `_self` and `_blank` targets are supported. Same-host links keep native navigation; external hostnames, including Gmail to Google Docs, open an active, unpinned tab in the source window while preserving the app.

This anchor boundary excludes modifier/middle clicks, downloads, named-window targets, `_top`/`_parent` targets, frames, forms, scripts, `window.open`, browser actions and non-HTTP(S) URLs. These are not intercepted at click time (see recovery below for what happens afterwards); protection pauses off-host and resumes on return. It does not promise universal navigation or sign-in protection. Failed requests offer Retry where safe; uncertain openings offer Check tabs, Copy link and Dismiss without replaying the opening or navigating the app away.

## Off-host pin recovery

**Recovery** means: Pinster opens the off-host destination in one ordinary tab in the same window and reloads the pin at the last app address it verified (or the bookmark address). **Restoring reloads the app, so unsaved drafts, scroll position and other in-page state in the pin are lost**, and the ordinary tab loads its address afresh. Pinster does not use Back. The destination stays in the pin's history list (Chrome's Back button may skip it); choosing it there counts as a new departure. The new tab takes focus when you used the address bar or a bookmark; the periodic catch-all opens it in the background. If you enter another address or bookmark, change the tab or configuration, or a sign-in starts before the pin is restored, Pinster leaves the pin as it is.

**Sign-in stays in the pinned tab.** A pin is left alone until it is back on its app hostname when it left through a redirect (server or client) or a form submission, when a later step of the same off-host visit is a redirect or form submission (password then verification code), or when the address of a departure you did not ask for has a query value pointing back to the app (for example OAuth `redirect_uri`). A held visit stays held for later pages and addresses you enter while away. This also covers a pin whose app address redirects to sign-in when it opens. Pinster likewise leaves a pin alone when it cannot tell how it left: pins already off-host when first seen (for example after installing, updating or reloading Pinster) and tabs Chrome replaced.

Otherwise, from a pin on its app hostname:

- **At once:** a direct external Chrome bookmark, or an external address you enter in the address bar (URL, search or keyword), even one that carries a return address. A page that rewrites its own address, or client-redirects (meta refresh, `location.replace`) while loading, is still recovered. If the entered address server-redirects (for example apex to `www`), it is recovered when the address you entered is not on the app's hostname. If you entered the app's own hostname and it redirected away, that is sign-in and stays.
- **Catch-all, usually after 30 to 60 seconds:** every 30 seconds Pinster checks managed pins and recovers one that is off-host, not loading, and unchanged for at least 30 seconds, in a background tab. This catches Back/Forward to another hostname, script navigation that Chrome does not mark as a redirect, and other departures no event handled. It moves a given pin to a given destination hostname only once, until you open an address in that pin from the address bar or a bookmark, or use Restore. Chrome can delay alarms.

**Known limits:**

- A script that opens a sign-in page with no redirect, form step or return address in its query (for example `location.assign` from a button) looks like any other script navigation. If you have not submitted a form or been redirected within about 30 to 60 seconds, Pinster moves that page to a background tab, which can break the sign-in. The next attempt to the same hostname then stays in the pin.
- The reverse also happens: an ordinary script or history departure whose query contains an app address, or whose page then redirects or submits a form, stays in the pin.
- Only query values that are full app-hostname addresses are recognised, not values in the path, fragment or an encoded state.
- Once the catch-all has moved a pin to a hostname, later script departures there stay in the pin until you act.
- A page that keeps changing its address is not considered settled.
- While the pin is being restored, a link click or Back/Forward in it can be overridden; the destination is already open in its own tab.
- A destination that navigates again almost instantly may be handled only by the catch-all; one that moves on by a redirect Pinster treats as sign-in, or to a page that fails to load, stays in the pin.
- If the app address itself sends you away again after being restored, the page stays in the pin.

After any recovery, the catch-all also leaves that pin alone until a check has seen it on its app hostname for at least 30 seconds, or you act as above. Same-host navigation, unmanaged or unpinned tabs and non-HTTP(S) pages stay native. An uncertain destination opening or restore is not repeated (a restore that Chrome shows was beaten by a navigation already under way is tried once more); check your tabs and Refresh status.

Navigation events are available browser-wide through Chrome's permission, but Pinster discards unmanaged-tab navigation. For managed pins it keeps the current document and address, the address requested by a navigation in progress, how the pin left its app, the destination hostnames the catch-all has already moved it to, and bounded recovery records in local browser-session storage, cleared with the browser session. Settings/bookmark folder choice stay in local storage. Pinster does not transmit these records, collect browsing history, or read page contents for recovery. Its separate supported-link feature uses site access and a current-page URL probe; no hosted service or analytics is included.

## Checks and package

```sh
bobp make test          # unit/integration and bootstrap contracts
bobp make test-browser  # rebuild, then packaged-extension CFT fixtures
bobp make lint
bobp make security-scan
bobp make package
```

Packaging writes `dist/pinster-0.1.3.zip` and `dist/pinster-0.1.3.zip.sha256`; the ZIP contains the extension with `manifest.json` at its root. `build/package.json` records the built source identity. `bobp make help` lists all targets, including the optional interactive `run` helper and authenticated Chrome Web Store API v2 targets (`store-status`, `store-upload`, `store-publish`; release targets `store-upload` and `store-publish` fail closed unless on a clean `main` checkout merged and pushed to `origin/main` — see [submission guide](docs/webstore/SUBMISSION.md) and [SDLC](docs/SDLC.md)).

Version `0.1.3` automated verification so far (2026-12-09; source `9b0bed05`, ZIP `80f057c0`): **`lint` PASS; `119/119` Node tests PASS; `6 PASS / 0 FAIL / 1 opt-in SKIP` CFT `158.0.8127.107` browser tests PASS; `package`, `store-screenshots`, and `store-check` PASS**. Final `0.1.3` independent QA (`@Trin`), security (`@Switch`), and UX/visual screenshot (`@Smith`) verification runs immediately following this documentation pass. Earlier `0.1.2` independent gates (`cc5934c9`/`641a1047`): [QA](agents/trin/0.1.2-qa.md), [security](agents/switch/0.1.2-review.md), [lead review](agents/morpheus/0.1.2-review.md), and [Tank conformance](agents/tank/sdlc-check-0.1.2.md). Browser fixtures emulate bookmark and address-bar intent through CDP transitions, not Chrome UI input; the catch-all case waits for a real alarm after closing the worker. Fixture grants and fault injection do not validate native permission prompts. Earlier 0.1.0/0.1.1 evidence: [bookmark fix](agents/neo/bookmark-fix.md), [Phase 2](agents/neo/phase2.md), and the optional broad-CDP worker-stop diagnostic failure in [Phase 1](agents/neo/phase1.md).

**Not yet verified:** native Stable startup/session restore (on/off/delayed), native grant/deny/revoke prompts, native idle-worker lifecycle, and real signed-in Gmail/sign-in behavior. Automated fixture results do not establish these acceptance outcomes. The [manual validation checklist](docs/MANUAL_VALIDATION.md) provides operator steps and a result template; no manual pass is claimed.

See [SDLC](docs/SDLC.md) for exact tool pins and build procedures, [stories](docs/USER_STORIES.md) for intended behavior, and [quality strategy](docs/TEST_STRATEGY.md) for required acceptance evidence.

See the repository's existing [LICENSE](LICENSE).
