# Phase 2 independent QA

2026-12-03, Trin. **PASS for bounded implementation/code progression; milestone 2 acceptance pending.** No blocking correctness defect found in reviewed/exercised scope. Read task2.1–2.2, stories05–06, ARCH§9, TEST_STRATEGY/SDLC, Neo's report and actual shipped worker/controller, authorization ledger, registration and classic content script. No production or test source changed; no optional broad-CDP diagnostic rerun.

## Reproduced evidence

| Command | Independent outcome |
|---|---|
| `bobp make test` (11:58:37) | **31/31 PASS**, zero skipped/failed/cancelled:2 bootstrap,3 unit,26 integration |
| `bobp make test-browser` (11:58:42–49) | **4 PASS,1 explicit SKIP**: bootstrap load plus3 product fixtures; opt-in failed broad-CDP experiment stays skipped |
| `bobp make lint` (11:59:16–17) | JavaScript syntax/MV3 source/package constraints PASS |

Built source/package SHA256 **`d6a6a2763e68a3b0b60ef0908166b589fe2c0b51168b059ac1b1ead69f10e8af`**, version0.1.0/minimum158; **Chrome/158.0.8127.107**, full CFT Stable, Puppeteer26.0.0, Linux x64. Browser target builds before execution. Granted fixtures copy the same built executable source and add only exact loopback app-host manifest grants in disposable scratch copies; production manifest remains optional-host-only. This is not permission-prompt evidence. External destination identity is observed through Puppeteer targets because the extension lacks external-host URL access. Browser waits poll timers, avoiding background-page animation scheduling assumptions. Native profiles/private data untouched.

## Acceptance evidence and limits

| Criteria | Actual evidence / disposition |
|---|---|
| AC-05.1–05.3 | Actual primary click and Enter on external anchors enter shipped script/worker; primary opens exactly1 active, unpinned destination in source window. App URL, editable draft, runtime sentinel and navigation counter remain unchanged. Keyboard `_blank` also preserves source. Same-host native navigation/reauthorization PASS. Adapter explicitly uses mail.google.com→docs.google.com; exact-host policy and loopback127.0.0.1→localhost confirm no shared-parent classification. Real Gmail remains NOT RUN. |
| AC-05.4–05.5 | Actual Control/middle/named-target/frame/javascript input does not add ledger entries; source preserved where applicable. Unmanaged same-host page navigates natively. Code excludes download anchors, unsupported/named/base targets, modifiers, non-HTTP(S), non-top frames and untrusted/noncancelable events; forms/window.open have no interception handler. Download/form/window.open/context menu/browser UI and broader native behavior were **not independently exercised** here. |
| AC-05.6 / AC-06.5 | Meaningful adapter assertions require zero creates for malformed/nonextension sender, non-top/stale/prerender document, stale epoch, missing grant/off-host source, invalid destination/request and delayed-probe release/revoke/replacement/epoch/revision races. Controller test queues permission invalidation while probe awaits and asserts no create; hydrated revocation invalidates cached content. Sender-derived binding/current document/grant rechecks inspected before issuance. |
| AC-06.1–06.2 | Persist-before-create asserted inside fake create; exact options asserted. Repeated delivery/result lookup/changed-destination rejection cannot create again. Source `tabId` stays distinct from `openedTabId`; prune then replay regression proves source binding retains tombstone. Post-issuance error/recreated handler/saved issued intent stay unknown with1 total call. Pre-issuance refusal and final pre-create invalidation allow same-ID safe retry with0 calls before recovery. Ten-minute pruning removes destination detail, retains tombstones;1000 cap refuses new gesture without eviction; release cleans records. Actual browser lost-reply lookup preserves source and produces1 extra tab; keyboard Retry succeeds; unknown notice has Check tabs/Copy/selectable URL/Dismiss and **no Retry**. Browser create override simulates uncertainty, not an observed native lost acknowledgement. |
| AC-06.3–06.4 | Actual same-host redirect leaves host without bounce, keeps binding/offHost status; returning restores authorization. Direct cross-host anchors follow external rule. Options disclosure inspected. Native sign-in behavior and real Gmail redirectors NOT RUN. |
| Earlier phases | All prior core/reconcile contracts retained, including delayed source-window detach preserving destination adoption, denied-host behavior/suppression/Restore/uncertain pin creation. Existing actual-browser options and multiwindow/preservation fixture PASS; supported `worker.close()`/Refresh wake PASS, not idle/native restart evidence. |
| AC-06.6 / milestone | **NOT RUN:** operator-owned signed-in Gmail→Docs/external/same-host/sign-in on delivery build/current native desktop Stable. No Gmail outcome, full milestone or launch acceptance. |

## Remaining review

Switch reviews privileged current-document/grant/replay boundaries and scans next. Smith must observe recovery Tab/Shift-Tab/focus return, announcements, Copy success/selectable fallback, disclosures and excluded native actions; current browser assertions establish notice structure and keyboard Retry, not complete accessibility acceptance. Native Stable optional prompts/deny/revoke, startup restoration on/off/delayed, idle suspension, same-profile reload/update remain NOT RUN from Phase1. These hold affected acceptance, while bounded safe code progression can continue. No added coverage target or redundant reruns are needed absent changes/new concern. Codex trace-annotate is unsupported; no TES claimed. `docs/LESSONS.md` is absent.
