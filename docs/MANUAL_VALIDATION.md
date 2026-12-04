# Pinster candidate: manual validation

**Status: NOT RUN.** These checks supplement automated fixtures; they do not confer launch approval. Use the built candidate from [README](../README.md) in normal desktop Chrome 158+ and record the exact version. The automation reference is Chrome for Testing 158.0.8127.107, version 0.1.2, source `cc5934c9…`.

Use a disposable profile for lifecycle/access checks. Real Gmail checks belong to the operator in their own signed-in normal profile. Keep credentials and private content local; record only counts, behavior and non-sensitive observations.

## Steps and expected outcomes

1. **Setup/access:** Load `build/extension`, select a folder with direct HTTP(S) apps, a nested folder and a duplicate. Confirm exclusions. Deny an Enable access request: that app stays waiting with no blind pin creation. Grant it: reuse a matching pin before creating one. Revoke access through Chrome's extension settings: existing tabs remain, unbound Restore waits and link intervention stops; regrant and check recovery without extra pins.
2. **Windows/control:** Open two normal windows with unrelated pins and one matching manual pin. Confirm one managed pin per eligible app/window, exact-URL then exact-host reuse, folder order after unrelated pins and unchanged existing page state. Close/unpin a managed pin: only that window suppresses recreation. Restore this window, then Restore all windows; verify scope, counts and no page reset. Incognito/popup windows remain untouched.
3. **Native restart:** With Chrome's “Continue where you left off” enabled, fully quit/reopen Chrome and compare pins/counts/order/state. Repeat with session restore disabled in the disposable profile. Observe delayed restoration if available; if unavailable mark that case NOT RUN. Preserve surplus tabs; record any avoidable duplicate creation rather than deleting it to obtain a pass.
4. **Native worker idle:** Close extension worker DevTools, allow Chrome to suspend the worker naturally, then use Refresh status. Confirm responsive status, retained per-window suppression and unchanged working pages. Record the observed suspension/wake evidence; do not infer a native idle pass from a controlled worker-close test.
5. **Real Gmail anchors:** Select a folder containing Gmail, grant `mail.google.com` access and verify the signed-in Gmail pin is managed. Use representative ordinary top-level HTTP(S) anchors: primary-click an external site and a `docs.google.com` link; keyboard-activate one with Enter. Each supported gesture opens exactly one active unpinned destination in the source window; Gmail's URL and working state remain intact. Test a same-host anchor: native navigation, no Pinster extra tab. Record unsupported Gmail link shapes as such, never as a pass.
6. **Sign-in/boundaries:** Exercise the operator's normal sign-in flow. A supported direct external sign-in anchor opens an ordinary tab. Redirect and form sign-ins, including a same-host redirector leaving the app, must stay in the pinned tab for the whole off-host trip, even after several minutes (for example waiting at a second-factor page) and complete there. Protection pauses off-host and resumes on return without resetting the page. Note whether the sign-in leaves by script without a redirect or form: such a page may be moved after 30 to 60 seconds (known limit); record it as a failure for that app. Modifier/middle clicks, downloads, named targets and frames are not intercepted at click time.
7. **Keyboard/accessibility:** Using Tab/Shift-Tab and Enter/Space, operate folder selection, Enable access, Refresh and both Restore buttons. Check visible focus, labels and screen-reader status announcements. If a recovery notice occurs, verify focus, readable message, safe Retry or uncertain-outcome Check tabs/Copy link/selectable URL/Dismiss; Dismiss returns focus appropriately and recovery never navigates the app away. Mark notice cases NOT RUN if none occur.
8. **Native Chrome bookmarks:** In a disposable managed pin on its configured host, enter a harmless unsaved draft and click a direct external bookmark using Chrome's actual bookmark UI. Expect one active unpinned destination in the same window, original pin identity retained, and the pin reloading its last app address. The draft and other in-memory state are expected to be lost. Check that same-host bookmarks and redirect-to-sign-in bookmarks stay native. Repeat after worker suspension; confirm no duplicate destination on Refresh.
9. **Native address bar (0.1.2):** From an on-host pin, type an external URL, an external URL that redirects (apex to `www`), an omnibox search and a keyword search: each should open one active ordinary tab and restore the pin. Select an external autocomplete suggestion too. Type a second external address immediately after the first: the pin must not be restored over a page you chose before it was restored (the periodic check may move it later). Type the app's own address that redirects to sign-in and a same-host address: both stay. Automated evidence emulates only the transition qualifier through CDP.
10. **Catch-all (0.1.2):** From an on-host pin, reach another hostname from the pin's history list (press and hold Back) or by a script navigation in a test page, and wait. Expect one recovery roughly 30 to 60 seconds after the page settles, also after the worker has been suspended; record the observed delay. Leave a redirect sign-in and a pin that was already off-host when Pinster was reloaded: neither may move. Bounce the pin off-host again immediately: no second tab until it has stayed on its host. The tab should open in the background. Repeat the same departure: the page now stays in the pin until you navigate it from the address bar or a bookmark, or use Restore. Sign in to a real app, leave it idle until its session expires or it leaves by itself, and confirm the pin loads the app address, never an older sign-in page. For a real sign-in opened by a button, record whether it stayed in the pin and how long the first page was open.

## Result record

Copy this template for each case; do not include mail text, credentials or private URLs:

```text
Date/operator:
OS; Chrome channel and exact version:
Extension version; build/package source hash:
Case/step; profile type; session-restore setting; host-grant state:
Actions (non-sensitive):
Expected result:
Observed tab counts/order/window/focus and app-state preservation:
Outcome: PASS / FAIL / NOT RUN
Failure or unavailable evidence; follow-up:
```

Any tab loss, unexpected app reset, unauthorized opening or repeated destination blocks acceptance. Leave unavailable cases pending and report failures with the recorded candidate identity. See [quality strategy](TEST_STRATEGY.md) for the full acceptance matrix.
