# Pinster reviewer guide

Submission test instructions for 0.1.3 (source `9b0bed05…`, ZIP `80f057c0…`), updated 2026-12-09. No Pinster account, subscription, Gmail login or test credentials are needed. 0.1.3 adds single-primary-window scoping (with Option A auto-failover), explicit primary switching, and startup duplicate-pin fixes on top of 0.1.2 off-host recovery. Native Chrome Stable UI/prompts/idle, real Gmail ([manual validation](../MANUAL_VALIDATION.md)), and Web Store 0.1.3 upload/submission remain pending. No publication is claimed.

## Setup

1. Use a clean normal, non-incognito Chrome profile, Chrome 158 or later. Pinster's candidate is MV3 0.1.3; recorded controlled test browser is CFT Stable 158.0.8127.107. Do not use private account content for this demonstration.
2. In Chrome Bookmark Manager, create a folder named **Pinster review** containing a direct bookmark named **IANA** at `https://www.iana.org/domains/reserved`. Optionally add a second named **Chrome docs** at `https://developer.chrome.com/docs/extensions/` to show separate site access. Do not nest these entries.
3. Open Pinster using its extension toolbar action (or its Options page). Under **App folder**, choose **Pinster review**, then **Use this folder**.
4. Before granting access, observe **Waiting for site access**. **Restore pins** must not create blind app pins. Select **Enable access to www.iana.org** and approve Chrome's prompt. Grant the second site's access separately if added. These grants allow site-wide access, not only the bookmark path.
5. Observe one managed app pin for each enabled app in the primary normal window. Open a second normal window; it must **not** receive duplicate automatic app pins. Open Pinster from that second window and select **Use this window as primary** if you want to move management there (existing tabs in the previous window stay intact). Closing the primary window while another normal window is open automatically promotes a remaining window as primary. An existing matching pinned tab may be reused; it must not be reset or closed.

## Links and user control

1. In the IANA managed pin, ordinarily activate **About**: it targets the same `www.iana.org` hostname and should navigate within the pin. Return to the reserved-domains page for the next step.
2. Ordinarily activate **IDN Evaluation**, whose destination is on `www.icann.org`: expect one ordinary unpinned tab in the source window, while the IANA pin remains on its prior page. These are simple public documentation pages, not a claim of control over either site's content. Links were inspected on 2026-12-03; if labels change, use equivalent ordinary same-/different-host HTTP(S) anchors. [Public demonstration page](https://www.iana.org/domains/reserved).
3. Unpin or close the managed IANA tab. It should remain suppressed in the primary window rather than immediately return. Open Pinster and choose **Restore pins**; expect the missing eligible pin to return. Working app pages must not be reset.
4. Add a duplicate of the IANA bookmark and a nested folder under **Pinster review**. Inspect **Excluded entries**: the repeated URL and nested folder are excluded; they must not create extra app definitions.
5. Revoke the app's site access through Chrome. Existing tabs must remain intact; Pinster must show missing access, stop link intervention there, and wait before restoring an unbound app. Grant access again through Pinster to recover.
6. Remove the review source folder. Pinster should show paused/configuration-error status, preserve existing tabs, and allow another folder selection.

## Off-host pin recovery

1. Create a bookmark outside **Pinster review** named **ICANN review destination**, pointing directly to `https://www.icann.org/`. It must not be a redirecting sign-in URL.
2. With the enabled IANA managed pin on `www.iana.org` active, select that bookmark from Chrome's bookmark bar/menu into the current tab (ordinary click). Expect the destination in one ordinary unpinned tab in the same window, and the original pin reloaded at its IANA page.
3. In the same pin, type `https://www.icann.org/` in the address bar and press Enter. Expect the same result. The reload discards unsaved drafts and other page state in the pin.
4. After step 3, leave the restored pin on its IANA page for at least one minute, then press and hold that pin's Back button and choose the ICANN page from the list: it shows the ICANN page again and no tab opens at once. Leave it untouched: after about 30 to 60 seconds it should be moved once, to a background tab, and the pin restored. Repeating step 4 leaves the page in the pin until you open an address in it from the address bar or a bookmark, or use Restore.
5. Same-host navigation stays native. A departure by redirect or form submission (sign-in) stays in the pinned tab, as does a later redirect or form step while off the site, a script departure whose query points back to the app, and a pin that was already off-host when Pinster was reloaded. After an uncertain opening, inspect tabs and **Refresh status**.

## Permissions, limits and evidence

Link protection covers enabled managed pins on their configured hostname, top-level ordinary unmodified primary/keyboard HTTP(S) anchors with empty, `_self` or `_blank` targets. Other actions retain native behavior: modifier/middle clicks, downloads, named targets, `_top`/`_parent`, frames, forms, scripts and redirects (not intercepted at click time). Uncertain link openings offer recovery rather than blind replay. Same-host redirects can still leave the app.

Required permissions are `bookmarks`, `storage`, `scripting`, `webNavigation`, `alarms`; app-site HTTP(S) grants are optional and requested for each configured exact hostname. The navigation permission supports telling how a pin left its app and validating document identity; the alarm runs the 30-second recovery check; it does not request Chrome's full browsing-history database. URLs, bookmark metadata and relevant link/navigation/session records are processed locally, with no analytics or developer backend. URL/title values may themselves be sensitive. See [policy](../../PRIVACY.md) and [declarations](PRIVACY_DECLARATIONS.md).

Automated recovery evidence uses the real full CFT browser with CDP-emulated `auto_bookmark` and `address_bar` transitions and a real alarm; it is not a bookmark-bar click or omnibox typing. The browser-UI steps above are the manual acceptance procedure and must be recorded separately. Recovery reloads the app address; no page state in the pin is preserved. A script-opened sign-in with no redirect, form step or return address can be moved by the 30-second check (known limit).

The owner reported 0.1.1 working well; that is not a recorded formal signed-in Gmail/startup matrix. Native lifecycle and Gmail evidence remain explicitly distinct from public-site and emulated-intent testing. This walkthrough needs no Gmail credentials and does not claim universal duplicate-free startup or navigation protection.

Use the setup/link/recovery procedures for the dashboard's Test instructions field, matching the final uploaded package. Publisher identity, verified email, registration and item ID are unknown until the actual authenticated dashboard is available; no store URL is invented. [Official publication/test-instruction context](https://developer.chrome.com/docs/webstore/publish).
