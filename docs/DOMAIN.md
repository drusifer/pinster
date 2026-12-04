# Domain Model: Pinster

- **Bounded Context:** Bookmark-defined app pins
- **Status:** Approved domain contracts (including ADR-0005 off-host recovery in §§4–5) used by the reviewed 0.1.2 candidate; independent [QA](../agents/trin/0.1.2-qa.md), [security](../agents/switch/0.1.2-review.md), [lead review](../agents/morpheus/0.1.2-review.md), and [Tank SDLC conformance](../agents/tank/sdlc-check-0.1.2.md) passed; native/manual acceptance pending
- **Domain Owners:** Cypher, Morpheus
- **Last Updated:** 2026-12-04 (status snapshot; baseline domain model authored 2026-12-02)

**Candidate status, 2026-12-04 (0.1.2):** Version 0.1.2 (source `cc5934c9…`, ZIP `641a1047…`, 90/90 Node and 6 PASS + 1 opt-in SKIP CFT 158) passed independent QA, security, lead code/architecture, and clean SDLC conformance gates (prior 0.1.0/0.1.1 evidence in [delivery.md](../agents/oracle/delivery.md)). The model body preserves historical planning wording, including the former “No implementation exists yet” note; current code exists under `extension/`, and §§4–5 reflect the owner-approved ADR-0005 off-host recovery amendment. Native Chrome Stable/Gmail acceptance remains [NOT RUN](MANUAL_VALIDATION.md), and Web Store 0.1.2 upload/submission remains pending, with no launch claim.

## 1. Executive Summary & Strategic Context

Pinster turns one bookmark folder into an ordered set of available apps in each normal Chrome window. It reuses matching pinned tabs and creates missing pins, then helps supported external link activations leave the app available. Chrome owns bookmarks, browsing sessions, authentication, and page navigation; Pinster owns configuration, reconciliation, and its limited link policy.

- **In scope:** One folder, direct HTTP(S) children, normal non-incognito windows, local settings, startup/new-window reconciliation, Restore, and permission-aware link handling.
- **Out of scope:** Bookmark editing, accounts, backend services, recursive folders, universal navigation interception, and management of surplus or nonmatching tabs.
- **Upstream:** Chrome bookmarks and browser lifecycle; website links and Chrome site-access grants.
- **Downstream:** Chrome tabs; extension configuration/status UI.

## 2. Ubiquitous Language

| Term | Definition |
|---|---|
| Source folder | The selected bookmark folder, identified by its Chrome bookmark ID. |
| App definition | One retained direct-child HTTP(S) bookmark, its entry URL, exact hostname, and folder position. No implementation exists yet. |
| Entry URL | Parsed, serialized bookmark URL; retain path, query, and fragment. Identical serialized URLs collapse to the first occurrence. Different URLs on one hostname remain separate definitions. |
| Managed pin | A pinned tab created by Pinster **or intentionally reused from existing matching pinned tabs** for an app definition in a window. |
| Binding | The current browser-session association between an app definition, a normal window, and one tab. It survives worker suspension through extension session storage; it is rediscovered after browser restart. |
| Available app | A definition with a live managed pin; it may be permission-limited or temporarily away from its entry hostname during app-driven navigation. |
| Suppressed app | A definition deliberately closed, unpinned, or moved away in one window; automatic recreation pauses there until Restore or the next browser startup. |
| Unmanaged tab | A surplus matching tab or any tab without a current binding. Nonmatching manual pins remain unmanaged. |
| Internal link | An HTTP(S) link whose parsed hostname equals the definition's hostname; this is a link-routing rule, not an authentication or security origin boundary. |
| External link | An HTTP(S) link with a different hostname; `mail.google.com` and `docs.google.com` differ. |

## 3. Context Map and Model

The folder configuration supplies a desired ordered set; each normal window has its own bindings and suppression set. Browser tab operations are asynchronous side effects, not an atomic database transaction. One service-worker reconciler serializes changes and re-reads browser state after interruption; it must not assume an in-memory task completed.

Identity-based concepts are the selected folder, bookmark definition, and current window binding. Parsed URLs, hostnames, and desired ordering are values. Browser IDs are operational identifiers, never cross-restart ownership proof. Chrome documents bookmark IDs as persistent across browser restarts and tab IDs as session-scoped. [Bookmarks](https://developer.chrome.com/docs/extensions/reference/api/bookmarks), [Tabs](https://developer.chrome.com/docs/extensions/reference/api/tabs) — checked 2026-12-02.

## 4. Aggregates & Business Invariants

### Configuration

The configuration root contains the folder ID and retained app definitions. Rebuild its snapshot on bookmark changes; retain no nested folders or unsupported entries. Report exclusions and duplicates. Missing/deleted source folders suspend reconciliation without changing open tabs. Removing an entry releases its pin without closing, unpinning, or navigating it; editing an entry URL likewise releases the old binding and reconciles the new definition. Selecting another folder follows the same release-and-reconcile rule.

### Window pin set

The per-window root contains bindings, suppressions, and observed status. Invariants for every planned reconciliation:

1. Only normal non-incognito windows participate.
2. At most one binding exists per retained definition per window; one tab cannot satisfy two definitions.
3. Reuse eligible **pinned** tabs before creating a missing app. First assign exact entry-URL matches, then remaining exact-host matches; process definitions in folder order and candidates in tab-strip order. Existing matching manual pins may therefore become managed. Never silently adopt unpinned tabs or cross-host tabs.
4. Multiple candidates are not permission to delete duplicates. Reuse one deterministically, leave surplus tabs intact, and show the reuse/ambiguity in status. Same-host multi-account definitions may be paired differently after restart; do not reload an app to force a label/account match.
5. Folder order determines the managed-pin sequence when applying configuration or Restore. Keep unrelated pinned tabs in their existing relative order; place the managed sequence after them. Do not continuously fight a user's tab drag.
6. Suppressed apps do not reappear from routine bookmark/tab events. A new window has an independent suppression set; a browser startup clears suppressions.
7. No reconciliation closes an existing tab or resets its URL. Off-host recovery (ADR-0005) is the one operation that returns a pin to its app. Restore fills missing bindings and reapplies order; it does not discard a working app's navigation state.
8. Link handling is enabled only for a current binding and granted site access. Revocation, stale messages, or departure from the entry hostname must disable intervention.
9. Initial setup, startup rediscovery, and Restore for an unbound app require its hostname access. When access is denied/revoked, retain verifiable session bindings, preserve open tabs, and defer unbound reconciliation without blind creation. Show waiting status; Restore cannot bypass the grant. Reconcile after access is granted.

Reusing matching pins is an explicit proposed product rule, not evidence of historical ownership. It replaces the impossible assumption that matching browser-restored tabs can always be distinguished from manual ones through persisted numeric IDs. The selected folder remains the authority after restart; see [ARCH.md](ARCH.md).

## 5. Lifecycle

| State | Trigger | Result and guard |
|---|---|---|
| Unconfigured | Select valid folder | Reconcile all existing normal windows. |
| Missing app | Reconciliation / Restore | With app-host access, reuse an eligible pin; otherwise create an inactive pinned tab. Re-read state before creation. Without access, wait visibly without creating tabs; Restore cannot bypass this guard. |
| Available app | Worker restarts | Rehydrate bindings, verify live tab/window identity, and resume; do not recreate from empty globals. |
| Available app | Browser restarts / extension reloads | Rediscover matching pinned tabs; stale saved IDs are not authoritative. |
| Available app | User closes/unpins | Release binding; suppress recreation in that window. Leave an unpinned tab open. |
| Available app | User moves tab to another window | Release/suppress source binding; reconcile destination through normal matching. Do not undo the move. |
| Available app | User rearranges tabs | Accept current order until next configuration application or Restore. |
| Available app | Redirect or form submission leaves the host or continues off it, or an unasked departure names the app in its query (sign-in) | Keep binding; pause link handling off the entry hostname. Leave the page until it returns. |
| Available app | Other navigation leaves the host | Keep binding; open the destination in an ordinary tab and restore the pin ([ARCH section 10](ARCH.md#10-off-host-pin-recovery-012)). |
| Any configured state | Folder absent | Configuration error; preserve every open tab and offer reselection. |
| Suppressed app | Restore / browser startup | Clear applicable suppression and reconcile. |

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
