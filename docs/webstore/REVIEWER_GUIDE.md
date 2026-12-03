# Pinster reviewer guide

Submission test instructions for implemented 0.1.1, 2026-12-03. No Pinster account, subscription, Gmail login or test credentials are needed. Independent QA/security/package and final code review passed; publisher account completion remains. No publication is claimed.

## Setup

1. Use a clean normal, non-incognito Chrome profile, Chrome 158 or later. Pinster's candidate is MV3 0.1.1; recorded controlled test browser is CFT Stable 158.0.8127.107. Do not use private account content for this demonstration.
2. In Chrome Bookmark Manager, create a folder named **Pinster review** containing a direct bookmark named **IANA** at `https://www.iana.org/domains/reserved`. Optionally add a second named **Chrome docs** at `https://developer.chrome.com/docs/extensions/` to show separate site access. Do not nest these entries.
3. Open Pinster using its extension toolbar action (or its Options page). Under **App folder**, choose **Pinster review**, then **Use this folder**.
4. Before granting access, observe **Waiting for site access**. **Restore this window** must not create blind app pins. Select **Enable access to www.iana.org** and approve Chrome's prompt. Grant the second site's access separately if added. These grants allow site-wide access, not only the bookmark path.
5. Observe one managed app pin for each enabled app. Open a second normal window; after the startup/new-window observation period it should receive its own enabled apps. An existing matching pinned tab may be reused; it must not be reset or closed.

## Links and user control

1. In the IANA managed pin, ordinarily activate **About**: it targets the same `www.iana.org` hostname and should navigate within the pin. Return to the reserved-domains page for the next step.
2. Ordinarily activate **IDN Evaluation**, whose destination is on `www.icann.org`: expect one ordinary unpinned tab in the source window, while the IANA pin remains on its prior page. These are simple public documentation pages, not a claim of control over either site's content. Links were inspected on 2026-12-03; if labels change, use equivalent ordinary same-/different-host HTTP(S) anchors. [Public demonstration page](https://www.iana.org/domains/reserved).
3. Unpin or close the managed IANA tab. It should remain suppressed in that window rather than immediately return. Open Pinster and choose **Restore this window**; expect the missing eligible pin to return. **Restore all windows** applies across normal windows. Working app pages must not be reset.
4. Add a duplicate of the IANA bookmark and a nested folder under **Pinster review**. Inspect **Excluded entries**: the repeated URL and nested folder are excluded; they must not create extra app definitions.
5. Revoke the app's site access through Chrome. Existing tabs must remain intact; Pinster must show missing access, stop link intervention there, and wait before restoring an unbound app. Grant access again through Pinster to recover.
6. Remove the review source folder. Pinster should show paused/configuration-error status, preserve existing tabs, and allow another folder selection.

## Direct Chrome bookmark recovery

1. Create a bookmark outside **Pinster review** named **ICANN review destination**, pointing directly to `https://www.icann.org/`. It must not be a redirecting sign-in URL.
2. With the enabled IANA managed pin on `www.iana.org` active, select that bookmark from Chrome's bookmark bar/menu into the current tab; use an ordinary click, not Open in new tab. This is a browser-UI bookmark action, not a link inside the page.
3. Expect the external destination in one ordinary unpinned tab in the same window. The original pin is recovered using Back, retaining that pin's tab identity; if Back cannot complete safely, one guarded reload may restore its last verified IANA address. Unsaved drafts/in-memory state may be lost. Do not infer state preservation merely from the same tab ID.
4. Same-host bookmarks, typed/address-bar navigation, Back/Forward, sign-in/redirect-qualified navigation and bookmarks while already off the app hostname retain native behavior; recovery must not replace later unrelated user navigation. After an uncertain opening, inspect tabs and **Refresh status** rather than repeatedly opening the bookmark.

## Permissions, limits and evidence

Link protection covers enabled managed pins on their configured hostname, top-level ordinary unmodified primary/keyboard HTTP(S) anchors with empty, `_self` or `_blank` targets. Other actions retain native behavior: modifier/middle clicks, downloads, named targets, `_top`/`_parent`, frames, forms, scripts and redirects. Uncertain link openings offer recovery rather than blind replay. Same-host redirects can still leave the app.

Required permissions are `bookmarks`, `storage`, `scripting`, `webNavigation`; app-site HTTP(S) grants are optional and requested for each configured exact hostname. The navigation permission supports distinguishing direct bookmark intent and validating document identity; it does not request Chrome's full browsing-history database. URLs, bookmark metadata and relevant link/navigation/session records are processed locally, with no analytics or developer backend. URL/title values may themselves be sensitive. See [policy](../../PRIVACY.md) and [declarations](PRIVACY_DECLARATIONS.md).

Automated recovery evidence uses the real full CFT browser with CDP-emulated `auto_bookmark` intent; it is not an actual native bookmark-bar click. The browser-UI steps above are the manual acceptance procedure and must be recorded separately. Controlled Back/BFCache preservation does not guarantee preservation across a reload. Final independent QA/security/package evidence should accompany the uploaded candidate; the implementation is no longer awaiting a bookmark fix.

The owner reports the extension working well; that is not a recorded formal signed-in Gmail/startup matrix. Native lifecycle and Gmail evidence remain explicitly distinct from public-site and emulated-intent testing. This walkthrough needs no Gmail credentials and does not claim universal duplicate-free startup or navigation protection.

Use the setup/link/bookmark procedures for the dashboard's Test instructions field, matching the final uploaded package. Publisher identity, verified email, registration and item ID are unknown until the actual authenticated dashboard is available; no store URL is invented. [Official publication/test-instruction context](https://developer.chrome.com/docs/webstore/publish).
