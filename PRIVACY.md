# Pinster privacy policy

Updated: December 9, 2026 (version 0.1.3)

Pinster keeps apps from one bookmark folder available as ordered pinned tabs in one primary normal Chrome window per profile, with bounded protection for supported external links and recovery of app pins that navigate away. It processes the information below locally in Chrome to provide these features.

## Information Pinster handles

- **Bookmarks and settings:** Chrome provides the bookmark tree so the settings page can list folders. Pinster uses the selected folder's direct bookmark titles, IDs, order and full HTTP(S) URLs to define apps. It saves the selected folder ID locally.
- **Tabs and navigation:** Pinster checks window and tab IDs, pin/order and loading state, app hostnames and URLs (including pending URLs while a tab is loading or restoring) to recognize and restore app pins in the primary normal window. Chrome's navigation API makes navigation events available; Pinster uses top-frame events, requested and committed addresses, navigation type (bookmark, address bar, redirect, form submission, Back/Forward), whether the destination address's query values point back to the app, and document identifiers for managed pins to decide whether a pin that left its app hostname should be left for sign-in or recovered. A check scheduled every 30 seconds revisits managed pins only. Recovery opens the destination in an ordinary tab, then reloads the original tab at a previously verified app URL or the bookmark URL, which discards unsaved page state there. Pinster does not request access to Chrome's full browsing-history database.
- **Supported link clicks:** On sites for which you grant access, packaged page scripts inspect link destinations and limited click properties to decide whether a supported external link should open in an ordinary tab. The destination and document/request identifiers are passed to Pinster's background worker inside Chrome. The scripts do not extract page bodies, email messages, password fields, authentication cookies or form contents. They do not record general keystrokes or mouse movements.
- **Session operation records:** Pinster keeps the active primary normal window ID (`primaryWindowId`), app-to-tab bindings, restoration suppressions, document identifiers, verified app URLs, the current address of each managed pin and the address requested by a navigation in progress, how a pin left its app, the destination hostnames the periodic check has already moved a pin to (until you open an address in that pin from the address bar or a bookmark, use Restore, or the browser session ends), relevant source/destination URLs, operation status and timestamps in extension session memory. It does not store addresses for unmanaged tabs. Link-opening records include a hash of the destination to prevent duplicate handling. Some completion or uncertainty records remain for the session to avoid repeating an opening.

Full URLs and bookmark titles can themselves contain personal or sensitive information. Pinster does not intentionally extract credentials or private communications from them, but it does not promise to remove every sensitive value embedded in an address or title.

## Use, sharing and network activity

Pinster uses this information only to configure, maintain and protect your app pins and to avoid duplicate or stale browser operations. The extension has no developer-operated backend, analytics, advertising, tracking service or account sign-in. Its runtime code does not send this information to the developer or an analytics provider, sell it, use it for advertising, or use it for creditworthiness or lending decisions. Developers do not receive or read your local extension data through Pinster.

Opening or restoring a page causes Chrome to contact the destination website normally, using your browser's ordinary network and profile behavior. That website may receive the requested URL, network information and its own cookies. This is destination browsing, not a telemetry upload by Pinster. The destination site's policies apply; HTTP destinations may use an unencrypted connection. Pinster does not read your authentication cookies or provide a separate encrypted storage service. Chrome's bookmark syncing and other browser services remain governed by your Chrome settings and their own policies; Pinster does not use `chrome.storage.sync`.

Pinster's use of information received from Chrome APIs complies with the Chrome Web Store User Data Policy, including its Limited Use requirements. Data use is limited to the features described here.

## Retention and control

The selected folder ID stays in local extension storage until you replace it or remove Pinster. Changing folders releases obsolete app bindings. Session records survive background-worker sleep, but Chrome clears extension session memory when the browser restarts or the extension is disabled, reloaded or updated. Pinster also prunes obsolete operation details during processing; some duplicate-prevention fingerprints and status records can remain until the session ends. These records are not a permanent browsing-history archive.

Manage site access or disable/remove Pinster at `chrome://extensions`. Removing Pinster deletes its local extension storage. Clearing ordinary browsing history does not necessarily clear extension storage. Pinster leaves your bookmarks, existing tabs and Chrome's own history in place; manage those separately in Chrome. Using **Copy link** in an error notice writes that link to your system clipboard at your request.

For privacy or deletion questions, use [the Pinster issue tracker](https://github.com/drusifer/pinster/issues). Issues are public: do not include private URLs, account details, messages or credentials. Information you choose to post there is handled by GitHub under its policies, outside the extension's local processing.
