# Bookmark replacement diagnosis — 2026-12-03

Confirmed defect before production edits. Runtime remains the reviewed d6a6a276 source. New diagnostic/regression test: `test/browser/bookmark-navigation.browser.test.js`.

## Observed and expected

In isolated real CFT158.0.8127.107, a managed pin receiving off-host bookmark navigation remains the same pinned tab, now showing the external site. Status still reports `available`, with `offHost:true`; the app JavaScript sentinel disappears. Expected: external bookmark opens an ordinary tab, the original app pin recovers, and recoverable app state survives where Chrome permits it.

The browser action was **CDP-emulated** `Page.navigate({transitionType:'auto_bookmark'})`, not an actual native bookmark-bar click. Chrome genuinely emitted `webNavigation.onCommitted` with `frameId:0`, `documentId`, final destination URL, `transitionType:'auto_bookmark'`, and empty qualifiers. This provides deterministic browser intent evidence while native bookmark UI acceptance remains pending.

## Root cause

- `extension/content/links.js` observes supported DOM anchors; Chrome UI bookmark clicks do not reach it.
- `extension/background/worker.js` observes tab URL/loading events but only dispatches ordinary reconciliation/invalidation.
- `extension/background/reconcile.js` intentionally retains a live pinned binding regardless of hostname (to preserve auth redirects), then reports off-host status. No navigation-origin classification/recovery exists.
- Production manifest lacks `webNavigation`. Without broad host access or `tabs`, an off-host tab's URL is absent from `tabs.query`; the proposed permission supplies URL/document/transition information through navigation events. No `tabs`, debugger, enterprise blocking, or broad host grants are needed for the tested recovery calls.

## Empirical recovery and auth guard

The diagnostic test then created an ordinary destination tab and called `chrome.tabs.goBack(originalTabId)`. Chrome restored the same app URL **and** original JS sentinel `working` and input value `draft`, retaining original tab identity. This controlled fixture demonstrates BFCache recovery, not a universal promise. Where Back cannot recover, restoring the last known on-host URL may reload the app and lose unsaved state.

An app-host bookmark to `/signin` with HTTP302 to another host produced `auto_bookmark` **plus `server_redirect`**. Classifying only the final off-host URL would hijack sign-in. Morpheus informed directly; conservative initial fix should exclude `client_redirect`, `server_redirect`, and `forward_back`, and require the previous known current document to be on the app host. Off-host auth documents must clear eligibility even while retaining a last-good URL.

## Proposed narrow fix, pending lead confirmation

Use synchronously registered top-frame `webNavigation.onCommitted` observation for explicit off-host `auto_bookmark` intent. Preserve same-host and app-driven navigation. Record known on-host URL/document per bound app, require current live binding/grant/pin/window plus current `getFrame` document identity, persist issuance before one destination create, recheck identity after awaits, then Back once. Validate return using bounded pending-operation checks; if still at the same attempted destination and Back is unavailable/wrong, use a disclosed last-good-URL reload fallback. Do not overwrite later user navigation. Repeated events/worker wake/unknown API outcomes must not duplicate destination tabs or repeat Back.

A periodic hostname-only scan cannot distinguish bookmark replacement from legitimate off-host authentication. Any timer/alarm should recover **already classified pending work**, with bounded retries; do not keep the MV3 worker alive or indiscriminately bounce off-host tabs. Adding typed/omnibox coverage requires an explicit policy and tests; bookmark fix can remain narrower.

## Evidence and execution

`bobp make test-browser ARGS='--test-name-pattern=bookmark.recovery'` ran three short iterations as diagnostic assertions/probes expanded. Each intentionally RED only on expected app pin recovery (`true !== false` for `offHost`). Last run completed about1s, pass4/fail1 with name-pattern-excluded files reported separately by node:test. No production fix attempt happened. `build/build.out` currently holds the last red and serialized event/recovery/auth evidence.

The browser test currently includes explicitly labeled manual recovery/auth diagnostic probes after capturing failed runtime behavior. Before treating it as permanent green acceptance, remove the test's manual recovery and wait/assert the **shipped implementation's** ordinary destination, original pin URL/identity, sentinel best effort, auth exclusion, duplicate count, and worker interruption behavior.

Scratch extension copied reviewed build; only its manifest added exact loopback host grants and `webNavigation` observation. Scratch browser/profile/server were removed each run. Owner's browser/private account was never opened. No production files, tooling, dependencies, git history, remotes, or publication changed.

Official sources checked live: [webNavigation permissions/events/types](https://developer.chrome.com/docs/extensions/reference/api/webNavigation), [Tabs permission scope and Back](https://developer.chrome.com/docs/extensions/reference/api/tabs), [official CDP Page schema](https://raw.githubusercontent.com/ChromeDevTools/devtools-protocol/master/pdl/domains/Page.pdl). The installed official devtools-protocol declaration also defines `NavigateRequest.transitionType` and `auto_bookmark`.
