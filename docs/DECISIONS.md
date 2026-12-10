# Pinster Architectural Decisions

All entries: **Accepted**, 2026-12-02; decider Morpheus under the owner's approved scope and delegation of routine team decisions. Smith/Switch design review and actual delivery verification remain required. Related: [stories](USER_STORIES.md), [architecture](ARCH.md), [domain](DOMAIN.md), [SDLC](SDLC.md). These decisions select the implementation; they do not report working code.

## ADR-0001: Local-only Manifest V3 extension

**Context/drivers:** Keep app pins available without accounts, servers, remote executable code, or a legacy persistent background page.

| Option | Benefit | Cost / decision |
|---|---|---|
| Packaged MV3 worker/UI/content script | Current platform, local data and small runtime | Worker suspension requires persisted state; selected |
| MV3 with hosted configuration service | Central management/sync possible | Backend/privacy/operations expand approved scope; rejected |

**Outcome/consequences:** Ship packaged JavaScript/HTML/CSS with ES modules where supported; classic content script entry. No runtime dependencies/framework/bundler required. Node tests and browser automation are dev-only. Event-driven state recovery is mandatory. Chrome Stable at delivery is the support baseline; package minimum follows the actual verified browser, not API availability. Verify clean packaging and current Stable matrix. [Official MV3 overview](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3).

## ADR-0002: Optional per-host access before unbound reconciliation

**Context/drivers:** Discover app tabs safely and protect links while keeping access scoped to selected apps and understandable to the user.

| Option | Benefit | Cost / decision |
|---|---|---|
| Required bookmarks/storage/scripting; optional exact app-host grants | Access only to enabled hosts; no broad browsing metadata permission | Some apps wait until granted; selected |
| Required broad `tabs` plus optional host grants | Restore can inspect tab URLs before DOM permission | Broader metadata access and separate capability states; rejected for baseline |

**Outcome/consequences:** Declare optional HTTP/HTTPS patterns but request selected host origins only from a direct UI action. Denied hosts visibly wait; no blind pin creation. Retain verifiable session bindings on revocation, disable intervention, and resume unbound reconciliation after grant. Site grants expose more DOM than Pinster intends to use; explain that honestly. Verify partial grants, revocation, reinstall/restart and prompt behavior. [Permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions), [Tabs access](https://developer.chrome.com/docs/extensions/reference/api/tabs).

## ADR-0003: Rediscover pins by deterministic adoption

**Context/drivers:** Browser-restored matching pins should satisfy the folder without multiplying apps; numeric tab IDs are not historical ownership identifiers.

| Option | Benefit | Cost / decision |
|---|---|---|
| Exact-URL-first, then one-to-one exact-host adoption | Preserves working app state, handles matching manual pins | Same-host accounts can be ambiguous; selected |
| Create a fresh managed set without adoption | Clear ownership of newly created tabs | Duplicates restored/manual app pins; rejected |

**Outcome/consequences:** Folder order and pinned-tab order resolve ties. Preserve surplus/nonmatching tabs; never close/reload for deduplication. Session storage retains current bindings/suppressions across worker suspension; browser restart re-derives them. Use the bounded observation contract in ARCH, not indefinite polling. Arbitrarily delayed restoration can still add surplus tabs; browser evidence defines accepted scenarios. Verify matching, manual control, delayed restore, and interrupted mutation behavior. [Tabs identity](https://developer.chrome.com/docs/extensions/reference/api/tabs), [Session storage](https://developer.chrome.com/docs/extensions/reference/api/storage).

## ADR-0004: Divert supported anchors; preserve app-driven navigation

**Amended by ADR-0005:** anchor handling is unchanged, but app-driven navigation that leaves the host without a redirect or form submission is now recovered afterwards.

**Context/drivers:** Leave Gmail and other apps available after supported external link activations while keeping sign-in and app scripts functional.

| Option | Benefit | Cost / decision |
|---|---|---|
| Exact-host bounded anchor handling in isolated content script | Narrow, understandable boundary; no navigation rollback | Does not cover script/redirect/frame mechanisms; selected |
| Observe all navigation and bounce external destinations back | Wider apparent containment | Too late to preserve page/history and can break sign-in; rejected |

**Outcome/consequences:** Authorize current top document and binding before privileged tab creation. Same-host native behavior stays native; different Google hosts stay separate. App-driven/auth/server redirects pass through without an invented provider allowlist. Persist issuance before one browser call per gesture; uncertain results offer Check tabs/Copy link rather than unsafe repeat. Inline recovery never navigates the app away. Current-document checks and serialized ledgers reduce stale/replay risks but are not an atomic browser transaction. Verify browser fixtures and representative Gmail/sign-in separately; if useful core fails, use the bounded spike path. [Content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [Runtime sender](https://developer.chrome.com/docs/extensions/reference/api/runtime#type-MessageSender).

## ADR-0005: Recover off-host pins; keep sign-in in the pin

**Accepted** 2026-12-03 by the owner (0.1.2). Reverses the 0.1.1 boundaries "address-bar navigation stays native" and "no periodic off-host reset". Implementation contract: [ARCH section 10](ARCH.md#10-off-host-pin-recovery-012).

**Context/drivers:** Addresses typed into a pin replaced the app, and departures no event handled left it replaced. The owner also found that moving a sign-in to another tab can break it.

| Option | Benefit | Cost / decision |
|---|---|---|
| Recover only explicit bookmark intent (0.1.1) | Cannot disturb other flows | Typed and other departures keep the pin replaced; superseded |
| Event triggers plus periodic sweep, holding redirect/form departures | One recovery path covers entered addresses and missed cases; sign-in stays | 30-second wake-ups, `alarms` permission, script-opened sign-ins can be moved; selected |
| Sweep every off-host pin | Simplest and most complete | Moves sign-ins, which the owner rejected |

**Outcome/consequences:** Sign-ins stay in the pinned tab when Chrome marks the departure, or a later step of it, as a redirect or form submission, or when a departure the user did not ask for carries a query value pointing back to the app; unknown history is left alone. A bookmark or address-bar destination is explicit intent and is recovered even with such a value. The sweep opens in the background and moves a pin to a destination host once until the user acts. Known exposure: script navigation to a sign-in page with none of those marks is recovered after settling. Verify native address bar, Gmail and real sign-ins manually.

**Revised** 2026-12-04 after QA failed the first 0.1.2 build: match documents by ID and host, hold later sign-in steps and return addresses, background sweep tabs, once per destination host.

**Revised** 2026-12-04 after QA failed the second build; owner accepted. Restore always loads the last verified app URL (bookmark URL if none) for every trigger; `tabs.goBack` is removed. This supersedes the 0.1.1 choice of Back to keep in-page state.

| Restore option | Benefit | Cost / decision |
|---|---|---|
| `tabs.goBack`, reload as fallback | Can keep unsaved in-page state | Target is unknowable: Chrome skipped the idle app page onto an old sign-in page, and a fast follow-on navigation beat it; rejected |
| Load the recorded app URL | Known target; one guard and one issuance | Unsaved in-page state is always lost; the destination stays in the pin's history list; selected |

The restore guard is "pin still off-host and no newer address-bar/bookmark entry, tab or configuration change", never over a held sign-in; opening the destination stays strict. A restore that Chrome shows was overtaken by a navigation already under way is issued once more ([ARCH section 10](ARCH.md#10-off-host-pin-recovery-012)).

## ADR-0006: Single primary normal window per profile and startup duplicate-pin guards

* **Status:** Accepted (2026-12-09, version `0.1.3`)
* **Deciders:** Owner (primary-window failover & fix plan approval), Morpheus (architecture review APPROVE)
* **Consulted:** Neo (diagnosis & implementation), Trin (QA verification)
* **Related:** Amends [ADR-0003](#adr-0003-rediscover-pins-by-deterministic-adoption) (multi-window pin scope and startup adoption); implemented in [ARCH section 11](ARCH.md#11-single-primary-window-and-startup-deduplication-013), [DOMAIN.md](DOMAIN.md), and [LESSONS.md](LESSONS.md).

**Context/drivers:** In `0.1.0`–`0.1.2`, Pinster replicated the full managed pin set into every normal Chrome window. Opening a second normal window for side-by-side browsing or temporary work spawned a second copy of every heavy web app (e.g., mail, chat, docs), multiplying memory and renderer load. Separately, three concrete startup races could still create duplicate pins during Chrome session restore or cold start: (B1) `matchPins` ignored `tab.pendingUrl` on restoring/loading tabs whose `tab.url` was still empty; (B2) a `BOOT` → `STARTUP` ordering race wiped live `bindings` and `mutations` in `reconcile.js`; and (B3) `reconcile()` queried tabs once at the start of the pass and did not re-read live tabs immediately before each `tabs.create`.

| Option | Benefit | Cost / decision |
|---|---|---|
| Keep pinning every normal window (`0.1.0`–`0.1.2`) | Automatic pins in all windows without switching | Multiplies heavy web-app memory across secondary windows; rejected |
| Single primary normal window with **Option A auto-failover** + explicit `SET_PRIMARY_WINDOW` switch | Prevents duplicate workspaces in secondary windows; automatically recovers if the primary closes; lets users move management explicitly without closing old tabs | Secondary windows do not automatically receive pins until promoted; selected |
| Single primary normal window with manual-only failover (stay unmanaged on close) | Zero surprise promotion when closing a window | Leaves user with no managed pins after closing the first window until they open Options; rejected |

**Outcome/consequences:**

1. **One primary normal window per profile:** Pinster stores `primaryWindowId` in `storage.session` and reconciles only that normal non-incognito window. Secondary normal windows never receive automatic pins or startup-observation timers; `Restore pins` operates on the primary window (`RESTORE { scope: 'primary' }`).
2. **Option A auto-failover (`selectPrimary`):** When no live primary window is set (cold start or after the primary window closes / starts closing), Pinster chooses among live non-closing normal windows by: (a) most matching pins for granted apps (matching `tab.url` or `tab.pendingUrl`), (b) focused window, (c) lowest window ID. On failover, the promoted window uses the standard bounded observation window (2s quiet / 10s max) before creating any missing pins.
3. **Explicit switch (`SET_PRIMARY_WINDOW`):** Opening Options from a non-primary normal window shows **Use this window as primary** (`#set-primary`). Clicking it validates that the target window is still live and non-closing before invalidating scripts (L1), releases bindings from the old primary without closing/unpinning/navigating its tabs, marks the new primary's observation done so reconciliation runs immediately, moves keyboard focus to `#restore` (or `#refresh` if disabled) when `#set-primary` hides, and announces confirmation in `#feedback` (L3).
4. **Startup duplicate-pin guards (B1/B2/B3 + L2):**
   - **B1:** `candidateURL(tab)` in `extension/core/matching.js` checks `webURL(tab?.url) || webURL(tab?.pendingUrl)` so loading/restoring pins are adopted before their final URL commits.
   - **B2:** `STARTUP` preserves live `bindings`, `mutations`, and `primaryWindowId` (clearing only `suppressions`, `startupObservation`, `navigation`, `recoveries`, `latches`, `started`, `swept`, and `linkRequests`) and reconciles with `suppressMissing: false`, pruning stale bindings without suppressing them while never duplicating in-flight or already-bound tabs.
   - **B3 + L2:** Before each `tabs.create`, `reconcile()` re-reads live tabs and runs `adopt(tabs)` both before persisting `mutations[key] = 'issued'` and again after `await save()`, then builds `targets` and `appViews` in a second pass after the create loop so newly created and late-adopted tabs stay coherent in status views, recovery seeding, and script sync.

- **Expected benefit:** Lower multi-window memory usage, predictable single-workspace pin ownership with seamless failover, and elimination of the three verified startup duplicate-pin races without deleting surplus tabs or adding permissions.
- **Costs or risks:** Users who previously wanted identical pins in multiple windows simultaneously no longer get automatic secondary-window copies (existing pins in the old primary remain open as ordinary unmanaged pins on switch). `primaryWindowId` is session-scoped and re-derived via Option A on browser restart; arbitrarily late Chrome session restoration beyond the 10-second observation deadline can still leave surplus tabs (preserved, never closed). Native Chrome Stable session-restore verification remains required in [MANUAL_VALIDATION.md](MANUAL_VALIDATION.md).
