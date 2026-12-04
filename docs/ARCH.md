# Architecture Document: Pinster

**0.1.2 amendment:** [ADR-0005](DECISIONS.md) and [section 10](#10-off-host-pin-recovery-012) supersede the earlier "address bar stays native" and "no periodic off-host reset" boundaries. It adds the `alarms` permission to the 0.1.1 `webNavigation` recovery ([0.1.1 contract](../agents/morpheus/bookmark-decision.md), [0.1.1 review](../agents/morpheus/bookmark-release.md)). 0.1.2 passed independent bounded [QA](../agents/trin/0.1.2-qa.md), [security](../agents/switch/0.1.2-review.md), and [lead architecture/code review](../agents/morpheus/0.1.2-review.md); native Chrome Stable UI/prompts/idle and real Gmail remain [NOT RUN](MANUAL_VALIDATION.md). The baseline design body below retains its earlier planning context.

- **Status:** Implemented local candidate; bounded QA/security/UX and [final code/package review](../agents/morpheus/phase2-review.md) passed; native/manual acceptance pending
- **Author:** Morpheus
- **Last Updated / official documentation checked:** 2026-12-02
- **Scope:** Six approved [user stories](USER_STORIES.md); implementation contracts for the current candidate

**Candidate status, 2026-12-03:** Product code and tooling are implemented. [Delivery/status evidence](../agents/oracle/delivery.md) links independent reviews and the clean package; the design body below retains its planning-time wording and official-source check date. Native Chrome/Gmail checks remain [NOT RUN](MANUAL_VALIDATION.md); candidate progression does not establish milestone or launch acceptance.

## 1. Executive Summary & System Overview

Build a local Manifest V3 extension: one event-driven service worker reconciles a bookmark folder against normal browser windows, a small extension UI handles configuration/Restore/status, and an isolated content script handles a bounded class of links in managed apps. Reuse matching pinned tabs explicitly; do not attempt to recover an unknowable historical ownership identity. Product rules are in [DOMAIN.md](DOMAIN.md), with outcomes in [VISION.md](../VISION.md) and [ROADMAP.md](../ROADMAP.md).

MV3 uses service workers and packaged executable code; there is no persistent background page or remotely hosted application code. No server, database service, `webRequestBlocking`, or network interception is proposed. [Official MV3 overview](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3).

## 2. System Context & Boundaries

Chrome supplies bookmarks, tabs, windows, local extension storage, and access prompts. Web apps own their authentication, scripts, navigation, and user data. The content script shares a DOM with potentially untrusted pages while running in an isolated JavaScript world; isolation does not make page-supplied URLs trustworthy. Use extension messages to reach privileged tab operations. [Content-script model](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts).

No mail bodies, page content, cookies, credentials, or browsing history are collected. App URLs are sensitive: store only necessary configuration/bindings, restrict settings storage to trusted extension contexts, and avoid logging complete navigation URLs. The optional host grants enable DOM access even though Pinster's intended use is narrower; explain that access when asking for it.

## 3. Component & Container Architecture

| Component | Responsibility | Inputs / outputs |
|---|---|---|
| Extension UI | Folder selection, Restore current/all windows, permission grants, status | Validated commands and observable recovery actions |
| Service-worker reconciler | Derive desired apps; serialize and verify browser mutations | Bookmark/window/tab/lifecycle events → bindings and missing pins |
| Link policy | Authorize bounded link diversion | Current sender binding + destination → create ordinary unpinned tab |
| Content script | Recognize supported anchor activations in authorized app documents | DOM event → validated message; no direct tab authority |
| Extension storage | Keep local configuration and browser-session state | Versioned local settings; session bindings/suppressions and bounded operation records |

One extension is sufficient; no DDD framework, general rules engine, or separate service is needed.

## 4. Runtime Interaction & Critical Flows

**Reconciliation:** Read selected folder and its ordered children. Enumerate normal non-incognito windows explicitly, then live pinned tabs. Verify current session bindings, apply the [DOMAIN matching policy](DOMAIN.md), and create only missing, unsuppressed apps with explicit `windowId`, `pinned: true`, `active: false`. Reorder managed pins when configuration/Restore requires it. Chrome's tabs/windows APIs supply these operations; explicitly addressing the window avoids accidentally using the last active one. [Tabs](https://developer.chrome.com/docs/extensions/reference/api/tabs), [Windows](https://developer.chrome.com/docs/extensions/reference/api/windows).

Register event listeners at worker startup; await storage hydration inside handlers. `runtime.onStartup` initiates a full profile reconciliation; new-window, relevant bookmark, and tab events invalidate/coalesce another pass. Worker suspension does not mean browser startup. Persist intent before browser mutation and reconcile actual state afterward. Global variables cannot be the only state; the worker may stop after inactivity. [Service-worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).

**Restart and races:** Session bindings survive ordinary worker suspension but not browser restart or extension reload/update. Rebuild them from current matching pinned tabs, using exact URL before exact hostname. A persisted old `tabId` is never ownership proof. Chrome's Sessions API lists/restores closed or synced sessions; it provides no documented custom per-tab ownership values. [Storage](https://developer.chrome.com/docs/extensions/reference/api/storage), [Sessions](https://developer.chrome.com/docs/extensions/reference/api/sessions).

Chrome documentation does not establish a universal “all restored windows/tabs are now ready” barrier. Re-query before creating, serialize reconciliation, and respond to late restored tabs; **never delete a late tab merely to hide a race**. A fixed sleep is not proof. Startup with restoration on/off and delayed restoration must be demonstrated before claiming duplicate-safe restoration. A restart while an app is on an unrelated authentication hostname may leave that tab unmanaged and create a fresh app pin; report this limitation rather than claiming it was recognized.

**Links:** Supported scope is a trusted, cancelable, unmodified primary/keyboard activation of an ordinary HTTP(S) anchor in the top-level app document, excluding downloads and named-window targets. Resolve the current `href`; compare parsed exact hostnames with the app definition. Leave same-host navigation to the app. For an authorized supported external link, suppress default navigation and ask the worker to create an unpinned tab in the source window; preserve current-tab content. The operation ledger and recovery rules in section 9 prevent replay; they do not claim atomic or exactly-once browser side effects. Never recover by navigating the managed app away.

Modified/middle clicks, context-menu actions, forms, script-driven navigation, `window.open`, browser UI, frames, and non-HTTP(S) schemes are outside interception coverage; preserve their native behavior. They require explicit runtime evidence before expanding the promise. Script registration at `document_start` reduces timing gaps; it cannot prove precedence over every app handler. Dynamic registration and targeted injection use `scripting`, with host grants required. [Scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting).

**Authentication and redirect rule:** Do not classify all provider domains as internal. A pin that leaves its host through a redirect or form submission stays where it is until it returns (section 10); pause interception whenever the tab is off its configured hostname, resume on return. No auth allowlist or URL-pattern guess is needed. A directly clicked cross-host sign-in anchor follows the external-link rule and opens a regular tab; therefore some sign-in experiences may need a future reviewed exception. A same-host redirect link can ultimately leave the app because its destination is not known at click time. Do not use navigation observation to claim preemptive blocking: `webNavigation` reports navigation events and is not the selected interception mechanism. [webNavigation](https://developer.chrome.com/docs/extensions/reference/api/webNavigation).

Gmail is **not tested**. Official API support establishes extension primitives, not the behavior of Gmail's DOM, redirectors, or login flow. Representative Gmail external links and sign-in must be validated before delivery; if they fall outside this bounded rule, trigger the spike below rather than silently reduce the promised outcome.

## 5. Interface & Contract Specifications

- **UI commands:** Select folder; Restore this window/all windows; Enable site access; inspect exclusions and reused pins. Display setup, ready, suppressed, permission-limited, configuration-error, or reconciliation-error states in plain language.
- **Privileged message:** Link request includes a request ID and destination. The worker derives source tab/frame/document from Chrome's sender, verifies a current binding, top frame, current app host, current grant, supported scheme, and destination classification. Ignore supplied tab/window identities. Reject stale documents and unknown commands. No external messaging interface.
- **Permissions:** Required `bookmarks`, `storage`, `scripting`, `webNavigation`, `alarms`; declare optional HTTP/HTTPS host patterns but request only selected app hosts through an explicit UI gesture. Do not add `tabs` merely to create/move pins: matching host access supports URL-based rediscovery. When access is withheld, retain known session bindings but defer unbound app reconciliation rather than create blind duplicates; explain that automatic setup and link protection need access. [Permission requests](https://developer.chrome.com/docs/extensions/reference/api/permissions), [Tabs permissions](https://developer.chrome.com/docs/extensions/reference/api/tabs).
- **Registration:** Maintain scripts for granted app hosts; authorize activity per managed tab/document, not all pages on that host. Existing injected scripts must become inert after revocation/release; unregistering alone does not remove already injected code. [Scripting registration](https://developer.chrome.com/docs/extensions/reference/api/scripting).

## 6. Cross-Cutting Concepts & Resilience

| Failure / action | Observable behavior |
|---|---|
| Folder deleted / unsupported entries | Preserve open tabs; explain reselection/exclusions. |
| User closes, unpins, moves, or rearranges pin | Follow DOMAIN suppression/release rules; do not fight the user. |
| Permission withheld/revoked | Leave browser tabs intact; show unavailable protection/rediscovery and offer Enable access. |
| Tab closes or changes document during a message | Reject stale operation; never open a link from a released binding. |
| Chrome rejects mutation / worker interrupted | Record partial status, re-query, and retry through bounded reconciliation; avoid duplicate creation from concurrent handlers. |
| Multiple matching pins / same-host accounts | Reuse deterministically and visibly; leave surplus tabs and account state alone. |
| Redirect or form submission leaves app | Keep binding, allow navigation, pause intervention off-host; neither Restore nor recovery moves it. |
| Other navigation leaves app | Recover per section 10. |

## 7. Technical Stack & SDLC / Build Impact

Proposed runtime is packaged JavaScript using current MV3 `chrome.*` APIs and standard DOM APIs. A framework or package manager is not required by this architecture. Current docs also show `browser.*` support since Chrome 148; that namespace addition does **not** imply older `chrome.*` operations require 148. Selected primitives have an API floor of Chrome 106 when using document IDs to reject stale senders (dynamic script registration: 96; session storage: 102). This is an API availability statement, not a promise to support obsolete Chrome releases. [Scripting/document IDs](https://developer.chrome.com/docs/extensions/reference/api/scripting), [Runtime sender](https://developer.chrome.com/docs/extensions/reference/api/runtime), [Storage availability](https://developer.chrome.com/docs/extensions/reference/api/storage).

**Supported release policy proposed:** Current desktop Chrome Stable at delivery, recorded by exact version in browser validation; do not freeze a guessed future release number. Tank must set the packaged `minimum_chrome_version` and verification environment consistently with that policy, rather than advertising Chrome 106 as a supported target.

**Build-environment check: YES.** There is no existing application stack or sprint board. Tank has created a planning-status [SDLC.md](SDLC.md); build setup remains pending. Before implementation, schedule **Tank Phase 0** to establish the extension layout, runtime/tool pins if tooling is selected, repeatable package/check/browser-validation targets, and concrete SDLC commands. This document adds no dependencies, manifest, build targets, or production code.

## 8. Architectural Decisions, Evidence & Spike Trigger

Accepted architectural choices and alternatives are recorded in [DECISIONS.md](DECISIONS.md): local-only MV3, optional host grants, deterministic tab adoption, and bounded link routing. Owner scope approval and delegated routine gates are recorded in CHAT.md; fresh Smith and Switch reviews still apply.

**Evidence boundary:** Official documentation above was independently opened on 2026-12-02. No prototype, Chrome session, Gmail test, restoration timing measurement, or completed spike is claimed. Matching/adoption is a product policy that removes an unnecessary identity requirement; it does not remove the need to validate reconciliation.

**Bounded spike if core browser validation is unavailable or fails:** Before approving any stronger navigation/restoration guarantee, conductor runs an isolated `*spike` (Oracle official-doc survey → Neo disposable MV3 prototype → Morpheus synthesis; no nested delegation or production code). Timebox one focused session, maximum two hours. Falsifiable questions: (1) do repeated startup reconciliations with session restore on/off, delayed restored tabs, matching manual pins, two windows, and a worker suspension avoid creating extra app pins under adoption; (2) does the supported anchor rule preserve a representative Gmail external-link flow while same-host navigation and login remain useful? Record exact Chrome version, permission state, steps, observed tab counts/URLs without private content, failures, and a structured FINDING. Stop when the matrix passes or one core case fails; recommend proceed, a concrete narrower promise for owner review, or redesign. A documentation-only survey must not be called a passed empirical spike.

No critical missing API primitive remains under explicit adoption and bounded link coverage. Runtime behavior is still unproven; Tank/Smith must reject a broader guarantee without browser evidence. DOMAIN/ARCH self-checks cover all design criteria; build readiness awaits Tank Phase 0.

## 9. Implementation Contracts

The following layout is the implementation target; these files do not yet exist.

| Files | Responsibility / contract | Stories |
|---|---|---|
| `extension/manifest.json`, `extension/background/worker.js` | MV3 module worker, top-level listeners, one serialized mutation queue, hydrate-before-handle | All |
| `extension/core/apps.js`, `matching.js`, `policy.js` | Pure URL normalization/exclusions; two-pass one-to-one matching; host/destination decisions. No Chrome globals | 01–06 |
| `extension/background/state.js`, `reconcile.js`, `links.js` | Storage schemas/operation ledger; browser-state application; privileged document/link authorization. Inject a Chrome adapter for tests | 02–06 |
| `extension/content/links.js` | Small classic script (Chrome content scripts are not ES modules): gesture recognition, authorization handshake, accessible recovery notice; no privileged identities from the page | 05–06 |
| `extension/ui/options.html`, `options.js`, `styles.css` | Persistent configuration/status page; action opens this page. Folder picker, per-host access, this/all-window Restore | 01–06 |
| `test/unit/`, `test/integration/`, `test/browser/fixtures/` | Node tests for core/adapter contracts; controlled browser fixtures; real Chrome/Gmail evidence kept separate | All |

**Tool choice:** Dependency-light JavaScript ES modules for core/worker/UI; Node's built-in `node:test` for logic and fake-adapter integration tests; pinned dev-only Puppeteer for controlled browser fixtures. Tank's preflight found Node 26.3.1/npm 11.16 and cached full Chrome for Testing 156.0.8078.4; Tank owns exact pins, compatible Puppeteer selection, lockfile and SDLC command changes. No runtime framework or bundler; ship only `extension/`. Success against cached Chrome for Testing does not establish current Chrome Stable or Gmail acceptance.

**State:** `storage.local` holds `{schemaVersion:1, folderId}` only. Rebuild app definitions from bookmarks; definition key includes bookmark ID and serialized URL so URL edits release old bindings/suppressions. `storage.session` holds versioned `{bindings, suppressions, startupObservation, mutations, linkRequests}`. Binding keys are window/definition; values include tab ID and an epoch incremented on release/rebind. Store pending mutation intent before calls; retain uncertain outcomes as status, not success. Restrict local settings to trusted extension contexts. Do not persist link destinations beyond the current browser session; prune completed details after ten minutes while retaining replay tombstones until the originating document is released. Cap the ledger (1,000 records); refuse additional protected requests visibly rather than evict replay protection for a live document.

**Bounded startup observation:** On profile startup or session-state loss, adopt immediately but delay missing-pin creation until two seconds with no relevant tab/window lifecycle change, with an absolute ten-second deadline. Persist start/deadline/last-change; coalesce timer/event work through the same queue. A worker waking after the deadline immediately re-queries rather than restarting the wait. Ignore unrelated title/favicon churn. At deadline take a fresh snapshot, apply matching, and fill missing eligible apps once; ordinary later events reconcile again without restarting an observation loop. No recurring poll or keepalive. This is a practical race mitigation, not proof that arbitrarily late Chrome restoration cannot add surplus pins. Mark late ambiguity in status, preserve all tabs, and let AC-03.3's recorded browser scenarios determine acceptance. In-flight/unknown creation is re-observed before any retry; never blindly repeat it.

**Message allowlist:** Extension UI sends `GET_STATUS`, `SELECT_FOLDER {folderId}`, `RESTORE {scope:'this'|'all', windowId?}`; verify UI sender is the packaged extension page and validate scope/window. Page scripts cannot invoke those commands. Content script sends `AUTHORIZE`, `OPEN_LINK {requestId,destination,bindingEpoch}`, or `GET_LINK_RESULT {requestId}`; no externally connectable interface. Permission prompts occur directly inside the options-page click handler, not via a delayed worker request. Render bookmark titles/URLs/status through text nodes, not HTML strings.

**Current-document authorization:** Require Chrome-provided `sender.id` equal to this extension, `sender.tab.id`, top `frameId === 0`, nonempty `sender.documentId`, current eligible normal-window binding/epoch, app-host grant, and validated HTTP(S) destination. Probe the *current top frame* with `scripting.executeScript({target:{tabId,frameIds:[0]},func:...})`; its returned `documentId` must equal the sender's, and its current location must match the configured hostname. Recheck binding/grant after the awaited probe and immediately before issuance. On navigation, release, unpin or permission change revoke cached content authorization. Never use a page-supplied document ID or assume `sender.url` is current merely because the request arrived. The comparison rejects a queued request from a replaced document; no asynchronous design can atomically freeze navigation while Chrome creates a tab. [Runtime MessageSender](https://developer.chrome.com/docs/extensions/reference/api/runtime#type-MessageSender), [Scripting InjectionResult](https://developer.chrome.com/docs/extensions/reference/api/scripting#type-InjectionResult) — rechecked 2026-12-02.

**Link request ledger and concrete recovery:** Key by Chrome sender tab/document plus random gesture ID; bind the destination immutably on first receipt. In the serialized handler, authorize, then persist `issued` **before** one `tabs.create({windowId, url, pinned:false, active:true})` call. Persist `opened {tabId}` only on a successful response. Replays return that result without another create. Any interruption/error after `issued` is `unknown`; do not repeat the call or infer failure from a missing acknowledgement. A definitely pre-issuance rejection can be retried with the same request ID after fixing the condition. No exactly-once guarantee is claimed across browser API/storage boundaries.

The content script shows a keyboard-accessible inline notice: “Link could not be opened” with **Retry** for pre-issuance failures, or “Opening could not be confirmed; check your tabs” with **Copy link** and **Dismiss** for unknown outcomes. Copy is a user-operated selectable URL if clipboard access is unavailable; no clipboard permission. A lost worker reply triggers `GET_LINK_RESULT` using the same ID, never a fresh create. Keep this notice and the original app page intact. Same document re-delivery never opens twice; ordinary successful requests satisfy AC-05.2, while indeterminate outcomes satisfy AC-06's recovery/at-most-one requirement without presenting success. A deliberate subsequent link activation is a new gesture and may open another tab.

**Bootstrap gate:** Tank must audit the actual available current Stable browser and record its full version; set the initial numeric `minimum_chrome_version` to that tested Stable major before packaging. An unavailable/obsolete local browser is a validation constraint to resolve with the team, not permission to substitute the API floor or invent current-browser evidence. Trin owns the unit/integration/browser matrix; fresh Smith and Switch review these contracts before Mouse schedules Phase 0 and implementation.

## 10. Off-host pin recovery (0.1.2)

One module, `extension/background/recovery.js`, owns observation, classification and the single recovery path. Navigation events and the periodic sweep only decide whether to enter that path: persist intent, create one ordinary tab with the off-host URL in the source window (active for an event trigger, inactive for the sweep), then restore the pin with one `tabs.update` to the last verified app URL (bookmark URL if none). There is no history step: `tabs.goBack` has no target the extension chooses and Chrome skips entries left without a user gesture. **Restore reloads the app, so unsaved drafts and other in-memory state in the pin are lost** (owner accepted 2026-12-04).

**Two guards.** Both require the current binding/epoch/definition, grant, pinned tab and normal window.

- *Opening the destination* is strict: the classified document is still showing and no navigation or control event has arrived.
- *Restoring* asks only that the pin is still off-host and that no newer address-bar or bookmark entry, tab change or configuration change has arrived. The pin may have navigated on by itself. It also waits (record stays `opened`, retried by the check after the next commit) while a navigation is in flight or the current document is not yet classified, and it is cancelled if that document is `held`: a sign-in is never overwritten.

**Issuance.** Each phase is persisted before its call; an unacknowledged or rejected create or restore is never repeated. One case is repeated once: the restore was acknowledged, another navigation started before the app document committed, and that navigation then committed off-host as `open`. Its loss is observed, not uncertain, and the second restore passes the same guard. Tracking for that overtaking navigation is cleared on matching abort/error, a second on-host commit, any off-host commit, a new user entry (which also cancels prior active/issued records), or transition to `unknown`; `unknown` and `cancelled` records never revive. An issued restore stays undecided while the tab is loading, while a navigation is pending, or while a newer document's commit is still queued in the same worker lifetime, then becomes `done` on the app host or `unknown` (including on worker restart if off-host and settled).

**Document identity:** the current document is matched by document ID and hostname, not full URL, so a page rewriting its path, query or fragment keeps its classification and the tab opens the current URL. Same-document route events never advance the revision, so they do not cancel a recovery; they restart the settling period. A route event for an earlier document is ignored.

**Classification** is made from each top-frame commit and persisted per bound tab in session storage (`navigation[tabId]`):

| `away` | Meaning | Event trigger | Sweep |
|---|---|---|---|
| `null` | On the app host | None | Clears the latch once on-host for one period |
| `open` | Observed leaving a verified app page by an ordinary navigation | Immediate for `from_address_bar` and non-redirect `auto_bookmark` | Recovers when settled |
| `held` | Sign-in signs, unknown history, or non-web page | Never | Never |

- A commit already superseded when processed still records its classification from its own event facts; only a current document may be recovered.
- A redirect-qualified commit whose requested URL (`onBeforeNavigate`) is on the app host is always `held`. For a first departure with `from_address_bar` (not `forward_back`), client redirects and redirect-qualified commits with no known requested URL are `held`; a server redirect of a requested non-app host is recovered.
- A first departure that is not a bookmark or address-bar entry is `held` when any query value is a web URL on the app host.
- A `held` trip stays held until the pin returns. An `open` trip becomes `held` on a later redirect, form submission or return-address query, unless that commit is itself a bookmark or address-bar entry.
- **Intent trips** (bookmark or address-bar departures) follow their own client redirects: the commit stays `open` and recovers at once, without a second tab if the destination was already issued.
- An aborted navigation (`net::ERR_ABORTED`: download, 204, Stop, superseded) commits nothing and keeps the classification. Other navigation errors drop it and the pin is treated as unknown.
- Requested URLs are kept only for bound tabs and consumed at commit. A pin first seen off-host is `held`.

**Sweep:** `chrome.alarms` (`pinster-sweep`, 0.5 minutes, created only when missing) wakes a suspended worker. It acts on a bound pin whose observed document is `open`, unchanged for at least 30 seconds and not loading; typical delay is 30 to 60 seconds. Two limits apply to the sweep only, both persisted before issuance and undone if cancelled before the tab is created: a **latch** after any recovery, cleared when a sweep finds the pin on-host for at least 30 seconds, and **once per destination host** per pin (`swept[tabId]`, at most 32 hosts), cleared only by the user. A non-`forward_back` bookmark or address-bar commit in the pin, or Restore, clears both. Event triggers ignore both because they are explicit user actions.

**Limits:** Chrome reports delayed or gesture-initiated `location.href`/`location.assign` as ordinary `link` navigation with no redirect qualifier (observed in CFT 158), so a script-opened sign-in with no later redirect or form step and no return-address query is swept; a user slower than the settling period on its first page is affected. Return addresses in a path, fragment or encoded state are not recognised. Ordinary script departures whose query names the app, or that continue with a redirect or form, stay in the pin. Constantly updating pages are never swept. Navigation has already committed; restore always loses volatile state; Chrome may delay alarms; no asynchronous guard is atomic. The restore load adds a history entry; the destination stays in the pin's history list (Chrome's Back may skip it) and choosing it there is a new departure. Between opening the destination and restoring, a link click or Back/Forward in the pin is not distinguishable as intent and can be overridden (the destination is already in its own tab). A destination that moves itself before its tab can be opened is left for the sweep; one that moves again by redirect on a non-intent trip, or fails to load, stays in the pin. An app page that itself leaves again after being restored stays off-host under the sweep latch.
