# Pinster candidate: manual validation

**Status: NOT RUN.** These checks supplement automated fixtures; they do not confer launch approval. Use the built candidate from [README](../README.md) in normal desktop Chrome 158+ and record the exact version. The automation reference is Chrome for Testing 158.0.8127.107, source `d6a6a276…` ([evidence](../agents/neo/phase2.md)).

Use a disposable profile for lifecycle/access checks. Real Gmail checks belong to the operator in their own signed-in normal profile. Keep credentials and private content local; record only counts, behavior and non-sensitive observations.

## Steps and expected outcomes

1. **Setup/access:** Load `build/extension`, select a folder with direct HTTP(S) apps, a nested folder and a duplicate. Confirm exclusions. Deny an Enable access request: that app stays waiting with no blind pin creation. Grant it: reuse a matching pin before creating one. Revoke access through Chrome's extension settings: existing tabs remain, unbound Restore waits and link intervention stops; regrant and check recovery without extra pins.
2. **Windows/control:** Open two normal windows with unrelated pins and one matching manual pin. Confirm one managed pin per eligible app/window, exact-URL then exact-host reuse, folder order after unrelated pins and unchanged existing page state. Close/unpin a managed pin: only that window suppresses recreation. Restore this window, then Restore all windows; verify scope, counts and no page reset. Incognito/popup windows remain untouched.
3. **Native restart:** With Chrome's “Continue where you left off” enabled, fully quit/reopen Chrome and compare pins/counts/order/state. Repeat with session restore disabled in the disposable profile. Observe delayed restoration if available; if unavailable mark that case NOT RUN. Preserve surplus tabs; record any avoidable duplicate creation rather than deleting it to obtain a pass.
4. **Native worker idle:** Close extension worker DevTools, allow Chrome to suspend the worker naturally, then use Refresh status. Confirm responsive status, retained per-window suppression and unchanged working pages. Record the observed suspension/wake evidence; do not infer a native idle pass from a controlled worker-close test.
5. **Real Gmail anchors:** Select a folder containing Gmail, grant `mail.google.com` access and verify the signed-in Gmail pin is managed. Use representative ordinary top-level HTTP(S) anchors: primary-click an external site and a `docs.google.com` link; keyboard-activate one with Enter. Each supported gesture opens exactly one active unpinned destination in the source window; Gmail's URL and working state remain intact. Test a same-host anchor: native navigation, no Pinster extra tab. Record unsupported Gmail link shapes as such, never as a pass.
6. **Sign-in/boundaries:** Exercise the operator's normal sign-in flow. A supported direct external sign-in anchor opens an ordinary tab; script/form/auth redirects pass through, including a same-host redirector leaving the app. Protection pauses off-host and resumes on return without resetting the page. Modifier/middle clicks, downloads, named targets and frames retain native behavior; Pinster promises no protection there.
7. **Keyboard/accessibility:** Using Tab/Shift-Tab and Enter/Space, operate folder selection, Enable access, Refresh and both Restore buttons. Check visible focus, labels and screen-reader status announcements. If a recovery notice occurs, verify focus, readable message, safe Retry or uncertain-outcome Check tabs/Copy link/selectable URL/Dismiss; Dismiss returns focus appropriately and recovery never navigates the app away. Mark notice cases NOT RUN if none occur.
8. **Native Chrome bookmarks (0.1.1):** In a disposable managed pin on its configured host, enter a harmless unsaved draft and click a direct external bookmark using Chrome's actual bookmark UI. Expect one active unpinned destination in the same window, original pin identity retained, and Back recovery. Record whether draft/in-memory state survived; it is not guaranteed. Where Back is unavailable, last verified app URL reload may lose volatile state. Check same-host bookmarks, redirect-to-sign-in bookmarks, history/omnibox navigation, and a bookmark while already off-host: these stay native with no extra recovery tab. Repeat after worker suspension; confirm no duplicate destination on Refresh. The automated CDP `auto_bookmark` fixture does not establish native bookmark UI acceptance.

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
