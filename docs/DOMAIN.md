# Domain Model: Pinster

- **Bounded Context:** Bookmark-defined app pins
- **Status:** Approved domain contracts (including ADR-0005 off-host recovery and ADR-0006 single primary normal window + startup deduplication) used by the `0.1.3` candidate; automated developer gates (`lint`, `119/119` Node, `6 PASS / 0 FAIL / 1 opt-in SKIP` CFT 158) pass, with final `0.1.3` QA/security/UX verification and native/manual acceptance pending
- **Domain Owners:** Cypher, Morpheus
- **Last Updated:** 2026-12-09 (`0.1.3` ADR-0006 amendment; baseline domain model authored 2026-12-02)

**Candidate status, 2026-12-09 (`0.1.3`):** Version `0.1.3` (source `9b0bed05…`, ZIP `80f057c0…`, `119/119` Node and `6 PASS / 0 FAIL / 1 opt-in SKIP` CFT `158.0.8127.107`) supersedes unuploaded `0.1.2` (`cc5934c9…`/`641a1047…`, which passed Sprint 1 QA/security/lead/SDLC/UAT gates). This document reflects both ADR-0005 off-host recovery (`0.1.2`) and ADR-0006 single-primary-window scoping + Option A auto-failover + `SET_PRIMARY_WINDOW` + startup duplicate-pin guards (`0.1.3`). Final `0.1.3` Trin/Switch/Smith verification follows this doc refresh; native Chrome Stable/Gmail acceptance remains [NOT RUN](MANUAL_VALIDATION.md), and Web Store `0.1.3` upload/submission remains pending, with no launch claim.

## 1. Executive Summary & Strategic Context

Pinster turns one bookmark folder into an ordered set of available apps in **one primary normal Chrome window** per profile (with Option A auto-failover and explicit primary-window switching). It reuses matching pinned tabs (including restoring `pendingUrl` tabs) and creates missing pins, then helps supported external link activations leave the app available and recovers off-host pin departures while preserving sign-ins. Chrome owns bookmarks, browsing sessions, authentication, and page navigation; Pinster owns configuration, primary-window reconciliation, and its limited link/recovery policy.

- **In scope:** One folder, direct HTTP(S) children, one primary normal non-incognito window per profile (with auto-failover and manual switch), local settings, startup/failover reconciliation, **Restore pins**, and permission-aware link handling and off-host recovery.
- **Out of scope:** Bookmark editing, accounts, backend services, recursive folders, automatic replication to secondary normal windows, universal navigation interception, and management of surplus or nonmatching tabs.
- **Upstream:** Chrome bookmarks and browser lifecycle; website links and Chrome site-access grants.
- **Downstream:** Chrome tabs; extension configuration/status UI.

## 2. Ubiquitous Language

| Term | Definition |
|---|---|
| Source folder | The selected bookmark folder, identified by its Chrome bookmark ID. |
| App definition | One retained direct-child HTTP(S) bookmark, its entry URL, exact hostname, and folder position. |
| Entry URL | Parsed, serialized bookmark URL; retain path, query, and fragment. Identical serialized URLs collapse to the first occurrence. Different URLs on one hostname remain separate definitions. |
| Primary normal window | The single live, non-closing, normal non-incognito Chrome window per profile currently managed by Pinster (`primaryWindowId` in session storage). Selected via Option A auto-failover or explicit `SET_PRIMARY_WINDOW` switch ([ADR-0006](DECISIONS.md#adr-0006-single-primary-normal-window-per-profile-and-startup-duplicate-pin-guards)). |
| Managed pin | A pinned tab created by Pinster **or intentionally reused from existing matching pinned tabs** for an app definition in the primary normal window. |
| Binding | The current browser-session association between an app definition, the primary normal window, and one tab. It survives worker suspension through extension session storage; it is rediscovered after browser restart. |
| Available app | A definition with a live managed pin; it may be permission-limited or temporarily away from its entry hostname during app-driven navigation. |
| Suppressed app | A definition deliberately closed, unpinned, or moved away from the primary window; automatic recreation pauses until **Restore pins**, primary-window switch/failover, or the next browser startup. |
| Unmanaged tab | A surplus matching tab, any tab in a secondary window, or any tab without a current binding. Nonmatching manual pins remain unmanaged. |
| Internal link | An HTTP(S) link whose parsed hostname equals the definition's hostname; this is a link-routing rule, not an authentication or security origin boundary. |
| External link | An HTTP(S) link with a different hostname; `mail.google.com` and `docs.google.com` differ. |

## 3. Context Map and Model

The folder configuration supplies a desired ordered set; the single active **primary normal window** holds the profile's bindings and suppression set, while secondary normal windows remain untouched. Browser tab operations are asynchronous side effects, not an atomic database transaction. One service-worker reconciler serializes changes and re-reads browser state immediately before creating pins or after interruption; it must not assume an in-memory task completed.

Identity-based concepts are the selected folder, bookmark definition, primary normal window selection, and current window binding. Parsed URLs, hostnames, and desired ordering are values. Browser IDs are operational identifiers, never cross-restart ownership proof. Chrome documents bookmark IDs as persistent across browser restarts and tab IDs as session-scoped. [Bookmarks](https://developer.chrome.com/docs/extensions/reference/api/bookmarks), [Tabs](https://developer.chrome.com/docs/extensions/reference/api/tabs) — checked 2026-12-02.

## 4. Aggregates & Business Invariants

### Configuration

The configuration root contains the folder ID and retained app definitions. Rebuild its snapshot on bookmark changes; retain no nested folders or unsupported entries. Report exclusions and duplicates. Missing/deleted source folders suspend reconciliation without changing open tabs. Removing an entry releases its pin without closing, unpinning, or navigating it; editing an entry URL likewise releases the old binding and reconciles the new definition. Selecting another folder follows the same release-and-reconcile rule.

### Primary window pin set

The primary-window root contains `primaryWindowId`, bindings, suppressions, and observed status. Invariants for every planned reconciliation:

1. Only one live, non-closing, normal non-incognito window per profile participates as the primary window. Secondary normal windows, incognito, popup, and app windows are never automatically populated with pins.
2. When no live primary window is set (startup or primary close), Option A auto-failover selects the remaining non-closing normal window with the most matching granted pins (including `pendingUrl`), breaking ties by focused window, then lowest window ID. Explicit **Use this window as primary** (`SET_PRIMARY_WINDOW`) moves management non-destructively to the chosen live normal window without closing, unpinning, or navigating tabs in the former primary.
3. At most one binding exists per retained definition in the primary window; one tab cannot satisfy two definitions.
4. Reuse eligible **pinned** tabs before creating a missing app, resolving each tab's URL from `tab.url` or `tab.pendingUrl` (`candidateURL`). First assign exact entry-URL matches, then remaining exact-host matches; process definitions in folder order and candidates in tab-strip order. Existing matching manual pins may therefore become managed. Never silently adopt unpinned tabs or cross-host tabs. Re-query live tabs before each `tabs.create` to adopt late-restored or newly committed pins.
5. Multiple candidates are not permission to delete duplicates. Reuse one deterministically, leave surplus tabs intact, and show the reuse/ambiguity in status. Same-host multi-account definitions may be paired differently after restart; do not reload an app to force a label/account match.
6. Folder order determines the managed-pin sequence when applying configuration, switching primary window, or running **Restore pins**. Keep unrelated pinned tabs in their existing relative order; place the managed sequence after them. Do not continuously fight a user's tab drag.
7. Suppressed apps do not reappear from routine bookmark/tab events. A browser startup or **Restore pins** clears suppressions; switching to another primary window clears suppressions for the newly promoted window.
8. No reconciliation closes an existing tab or resets its URL. Off-host recovery (ADR-0005) is the one operation that returns a pin to its app. **Restore pins** fills missing bindings and reapplies order in the primary window; it does not discard a working app's navigation state.
9. Link handling is enabled only for a current binding and granted site access. Revocation, stale messages, or departure from the entry hostname must disable intervention.
10. Initial setup, startup rediscovery, and **Restore pins** for an unbound app require its hostname access. When access is denied/revoked, retain verifiable session bindings, preserve open tabs, and defer unbound reconciliation without blind creation. Show waiting status; Restore cannot bypass the grant. Reconcile after access is granted.

Reusing matching pins is an explicit product rule, not evidence of historical ownership. It replaces the impossible assumption that matching browser-restored tabs can always be distinguished from manual ones through persisted numeric IDs. The selected folder remains the authority after restart; see [ARCH.md](ARCH.md).

## 5. Lifecycle

| State | Trigger | Result and guard |
|---|---|---|
| Unconfigured | Select valid folder | Reconcile the primary normal window (selected via Option A if unset). |
| Missing app | Reconciliation / Restore pins | With app-host access, re-read live tabs and reuse an eligible pin (checking `url` and `pendingUrl`); otherwise create an inactive pinned tab in the primary window. Without access, wait visibly without creating tabs; Restore cannot bypass this guard. |
| Available app | Worker restarts | Rehydrate `primaryWindowId`, bindings, and suppressions; verify live tab/window identity and resume; do not recreate from empty globals. |
| Available app | Browser restarts / extension reloads | Rediscover matching pinned tabs (preserving live bindings/mutations across `BOOT`→`STARTUP` races and pruning dead bindings with `suppressMissing: false`); stale saved IDs are not authoritative. |
| Primary active | Secondary normal window opens | Leave the secondary window untouched; do not create pins or schedule an observation timer for it. |
| Primary active | Primary window closes / starts closing | Mark closing, release bindings, clear `primaryWindowId`, and promote a remaining normal window via Option A failover with bounded observation before creating missing apps. |
| Primary active | User clicks **Use this window as primary** (`SET_PRIMARY_WINDOW`) | Verify target normal window is live and non-closing before invalidating; release old primary's bindings without closing/unpinning/navigating its tabs; reconcile and order the new primary immediately. |
| Available app | User closes/unpins | Release binding; suppress recreation in the primary window. Leave an unpinned tab open. |
| Available app | User moves tab to another window | Release/suppress primary-window binding; leave the moved tab in its destination window without undoing the move. |
| Available app | User rearranges tabs | Accept current order until next configuration application, primary switch, or **Restore pins**. |
| Available app | Redirect or form submission leaves the host or continues off it, or an unasked departure names the app in its query (sign-in) | Keep binding; pause link handling off the entry hostname. Leave the page until it returns. |
| Available app | Other navigation leaves the host | Keep binding; open the destination in an ordinary tab and restore the pin ([ARCH section 10](ARCH.md#10-off-host-pin-recovery-012)). |
| Any configured state | Folder absent | Configuration error; preserve every open tab and offer reselection. |
| Suppressed app | Restore pins / browser startup | Clear suppression and reconcile the primary window. |

Own tab mutations must be distinguished from user actions so pin creation/reordering does not itself trigger suppression. Unexpected tab disappearance during a browser/window close is not treated as a durable user preference.

## 6. Domain Events

These are conceptual occurrences, not a new event bus or durable audit log.

| Event | Payload | Consumer |
|---|---|---|
| Folder selection changed | Folder ID, desired definitions | Reconciler, status UI |
| App set changed | Retained definitions, exclusions | Per-window reconciliation |
| App pin reused/created | Definition ID, window ID, tab ID, reuse reason | Binding store, link authorization, status |
| App suppressed/released | Definition ID, window ID, reason | Binding store, status |
| Site access changed | Host permission, granted/revoked | Link authorization, status |

Cross-host redirect coverage, startup races, and Gmail behavior remain delivery evidence requirements, not claims established by this domain model.
