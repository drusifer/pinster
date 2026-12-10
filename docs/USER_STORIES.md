# Pinster User Stories: Dependable app pins

- **Source:** Owner-approved epic, `*user approve` in `agents/CHAT.md`, 2026-12-02 20:49:54.
- **Status:** Story Gate 1 approved under owner delegation ("let the team decide", 2026-12-02), following Smith's PASS [review](../agents/smith/story-gate1.md). No delivery evidence is claimed.
- **References:** [Vision](../VISION.md), [roadmap](../ROADMAP.md), [domain](DOMAIN.md), [architecture](ARCH.md), [platform feasibility](PLATFORM_FEASIBILITY.md), [SDLC](SDLC.md).
- **Planning unit:** Two approved milestones; no sprint assignment, branch, or task board yet.

## Goal

Make a selected bookmark folder the dependable set of app pins in **one primary normal Chrome window per profile** (with Option A auto-failover and explicit primary-window switching). Keep supported external links from replacing the app, while respecting site access, deliberate user actions, and app-driven navigation.

> **0.1.3 amendment ([ADR-0006](DECISIONS.md#adr-0006-single-primary-normal-window-per-profile-and-startup-duplicate-pin-guards)):** Owner-approved `0.1.3` scopes managed pins to one primary normal window per profile (replacing multi-window replication and separate **Restore this window** / **Restore all windows** controls with **Restore pins** and **Use this window as primary** (`SET_PRIMARY_WINDOW`)), adds Option A auto-failover when the primary window closes, and adds startup duplicate-pin guards (B1 `pendingUrl` adoption, B2 `STARTUP` live binding/mutation preservation, B3 pre-create live re-query).

## Assumptions made for the owner

None newly introduced. The approved epic includes exact-host routing, adoption of matching manual pins, per-host access before unbound reconciliation, suppression until startup/Restore, and bounded link coverage. Historical “proposed” labels in source documents do not reopen the recorded approval.

## Delivery constraints and dependencies

- Current desktop Chrome Stable at delivery; Manifest V3, extension service worker, packaged local executable code, and current official Chrome API documentation. Record the tested browser/build and consistent packaged minimum; no guessed future version or legacy MV2 approach.
- **Phase 0 prerequisite for all implementation:** Tank bootstrap under SDLC, including repeatable setup, checks, packaging, and browser-validation entry points. The existing planning SDLC is not build readiness. `@Tank` owns this enablement dependency; this document selects no tooling.
- Each story is a bounded user outcome intended for later decomposition into 1–3 tasks; those tasks are not created here. Dependencies below are real, so these stories are not presented as independently orderable.

| Milestone | Story | Product dependencies |
|---|---|---|
| 1 — Dependable pins | STORY-PIN-01: Configure and enable apps | None beyond Phase 0 |
| 1 | STORY-PIN-02: Obtain ordered app pins | 01 |
| 1 | STORY-PIN-03: Recover across windows and restarts | 02 |
| 1 | STORY-PIN-04: Keep control of pins and configuration | 01–03 |
| 2 — Preserve the app | STORY-PIN-05: Follow supported links | 01–02 |
| 2 | STORY-PIN-06: Recover without losing the app | 04–05 |

---

## STORY-PIN-01: Configure and enable apps

**As a** person using everyday web apps,
**I want** to select one bookmark folder and enable its sites,
**so that** I know which apps Pinster can keep available.

### Acceptance Criteria

1. **AC-01.1** Given a selected folder containing direct HTTP(S) bookmarks, nested folders, unsupported URLs, and duplicate serialized URLs, when setup reads it, then it retains direct HTTP(S) entries in folder order, collapses identical URLs to their first occurrence, and visibly reports exclusions/duplicates.
2. **AC-01.2** `@Switch` Given retained apps, when setup offers site access, then it identifies the selected exact hostnames, explains site-wide access, and requests access only through an explicit user action for those hosts; different Google apps are not grouped by `google.com`.
3. **AC-01.3** Given an unbound app without its host grant, when initial setup, startup, or Restore runs, then it creates/adopts no pin for that app and shows which hostname is waiting with an Enable access action; Restore does not bypass access.
4. **AC-01.4** Given some hosts are granted and others denied, when reconciliation runs, then eligible apps proceed while denied apps remain visibly waiting; status does not claim every app is ready.
5. **AC-01.5** Given access was denied or revoked, when status updates, then existing tabs and verifiable current-session bindings remain intact, link protection is unavailable for that host, and unbound reconciliation waits without blind creation.
6. **AC-01.6** Given a waiting app, when its access is granted, then reconciliation resumes using existing matching pins before creating a missing one, and status reflects the actual result.

## STORY-PIN-02: Obtain ordered app pins

**As a** person working in Chrome,
**I want** the configured apps pinned in a predictable order in my primary normal window without duplicating them into secondary windows,
**so that** I can find them without rebuilding my workspace or multiplying web-app memory.

### Acceptance Criteria

1. **AC-02.1** Given granted apps and normal non-incognito windows, when configuration is applied, then the **primary normal window** has one binding per unsuppressed retained definition, creating each missing app as an inactive pinned tab there, while secondary normal windows receive no automatic pins.
2. **AC-02.2** Given eligible existing pinned tabs (including restoring/loading tabs whose `pendingUrl` matches), when adoption runs, then exact entry-URL matches are reserved first in folder order with leftmost candidates winning; remaining definitions take leftmost unused exact-host candidates one-to-one. Unpinned and cross-host tabs are not adopted.
3. **AC-02.3** Given multiple matching pins, including manual pins and same-host accounts, when one is adopted, then its current URL/page state is preserved, surplus/nonmatching tabs remain open and unchanged, and status discloses reuse/ambiguous account identity; no tab is reset to force a match.
4. **AC-02.4** Given unrelated manual pins, when configuration, primary-window switch, or **Restore pins** applies ordering, then managed pins follow folder order after unrelated pins, whose relative order is preserved.
5. **AC-02.5** Given an already satisfied app set, when reconciliation repeats or simultaneous relevant events arrive, then it creates no additional managed pins and never binds one tab to two definitions.
6. **AC-02.6** Given secondary normal, incognito, popup, or app windows, when routine setup/reconciliation runs, then Pinster does not add, adopt, move, or navigate tabs there (unless a secondary normal window is promoted via Option A failover or **Use this window as primary**).

## STORY-PIN-03: Recover across windows and restarts

**As a** person reopening Chrome, closing a window, or moving my workspace,
**I want** my available apps restored in one primary window without avoidable duplicate pins,
**so that** I can resume work without cleanup.

### Acceptance Criteria

1. **AC-03.1** Given configured, granted apps and an active primary normal window, when a secondary normal window opens, then it stays unmanaged with no automatic pins. When the primary window closes (or starts closing) while another normal window is open, Option A auto-failover promotes one remaining normal window (preferring most matching granted pins including `pendingUrl`, then focused, then lowest window ID) and observes the bounded quiet period before creating missing apps.
2. **AC-03.2** Given browser startup with session restore enabled or disabled, when reconciliation runs, then it rediscovers matching pinned tabs (including `pendingUrl`, preserving live bindings/mutations across `BOOT`→`STARTUP` races, and re-querying live tabs before each `tabs.create`) without treating saved numeric tab IDs as proof of ownership.
3. **AC-03.3** Given recorded delayed-restoration and overlapping-window scenarios, when events settle, then repeated reconciliation has reused available matches without avoidable extra creations; late/surplus tabs are never deleted to hide a race. Failure leaves this criterion unaccepted, rather than broadening the claim.
4. **AC-03.4** Given a worker stops during or between tab operations, when it resumes, then `primaryWindowId`, live tabs, bindings, and suppressions are recovered before further action; no app is recreated merely because worker memory was lost.
5. **AC-03.5** Given Chrome rejects a tab mutation, when reconciliation reports the result, then it shows partial/error status with a recovery action, preserves existing tabs, and rechecks actual state before retrying so recovery does not duplicate a completed operation.
6. **AC-03.6** Given an extension reload/update or browser restart, when rediscovery completes, then status reflects actual matching/adoption results; an off-host authentication tab is not falsely identified as the original app and its URL is never reset.

## STORY-PIN-04: Keep control of pins and configuration

**As a** person arranging my own workspace,
**I want** Pinster to respect my tab, window, and bookmark changes,
**so that** automatic restoration does not undo deliberate actions.

### Acceptance Criteria

1. **AC-04.1** Given a managed pin in the primary window, when I close or unpin it, then its binding is released and automatic recreation is suppressed until browser startup, primary-window switch, or **Restore pins**; an unpinned tab remains open.
2. **AC-04.2** Given a managed pin, when I move it to another normal window, then Pinster does not move it back and suppresses primary-window recreation until startup or **Restore pins**.
3. **AC-04.3** Given manually rearranged tabs, when routine tab events occur, then Pinster does not continuously restore folder order; applying configuration, switching primary window, or **Restore pins** may reapply that order. Pinster's own tab operations do not count as deliberate user suppression.
4. **AC-04.4** Given suppressed/missing apps or a non-primary normal window, when I choose **Restore pins**, then suppressions clear and missing bindings/order reconcile in the primary window (subject to site access, preserving working pages). When I open Settings from another normal window and choose **Use this window as primary** (`SET_PRIMARY_WINDOW`), management moves non-destructively to that window without closing, unpinning, or navigating tabs in the old primary, focus moves cleanly when the switch button hides, and status confirms the new primary window.
5. **AC-04.5** Given a browser restart, when startup reconciliation runs, then prior session suppressions no longer prevent restoration; an ordinary worker restart does not clear them.
6. **AC-04.6** Given bookmark removal, an entry-URL edit, or another source-folder selection, when configuration updates, then obsolete bindings/link intervention are released without closing, unpinning, or navigating their tabs, and new definitions reconcile safely under access/matching rules.
7. **AC-04.7** Given a deleted/missing source folder, when Pinster detects it, then reconciliation pauses with a configuration error and reselection action, preserving all open tabs; valid reselection recovers under 01–02.
8. **AC-04.8** Given folder reorder/addition or routine bookmark events, when configuration updates, then retained definitions/order reflect the folder while existing suppressions still prevent routine recreation of suppressed apps.

## STORY-PIN-05: Follow supported links without replacing the app

**As a** person following links from a pinned app,
**I want** supported external links opened in ordinary tabs,
**so that** the app remains available where I left it.

### Acceptance Criteria

1. **AC-05.1** Given a current granted managed pin on its configured hostname, when I activate a trusted, cancelable, unmodified primary/keyboard ordinary HTTP(S) anchor in its top-level document, then a same-host destination follows native app navigation without Pinster opening an extra tab.
2. **AC-05.2** Given the same supported activation to a different exact hostname, when Pinster handles it, then exactly one ordinary unpinned tab opens in the source window, and the managed app is not navigated, reloaded, or replaced.
3. **AC-05.3** Given Gmail as the managed app, when a supported anchor targets `docs.google.com` or another external host, then it is treated as external; a shared `google.com` parent never makes it internal.
4. **AC-05.4** Given a modifier/middle click, context-menu action, download, named-window target, frame, form, script-driven navigation, `window.open`, browser-UI action, or non-HTTP(S) URL, when that action occurs, then Pinster does not intercept it at click time or claim protection; any later off-host recovery follows STORY-PIN-07.
5. **AC-05.5** Given an ordinary unmanaged tab on the same site or a released binding, when a link is activated, then Pinster does not divert it merely because its hostname has access.
6. **AC-05.6** `@Switch` Given an invalid, stale-document, non-top-frame, revoked-host, or released-binding link request, when it reaches privileged handling, then it opens no tab; page-supplied identities/URLs cannot authorize an operation outside a current eligible binding.

## STORY-PIN-06: Recover without losing the app

**As a** person signing in or encountering a failed link opening,
**I want** clear recovery without Pinster resetting my app,
**so that** useful app behavior takes precedence over automatic intervention.

### Acceptance Criteria

1. **AC-06.1** Given a supported external link whose request is rejected or tab creation fails, when failure is reported, then the app remains on its current page and a visible retry/recovery action is offered; recovery never falls back to navigating the pin away.
2. **AC-06.2** Given retries or repeated delivery of one link gesture, when recovery completes, then at most one destination tab was created for that gesture; a failed attempt is not presented as success.
3. **AC-06.3** Given a pin that leaves its hostname through a server or client redirect or a form submission, makes a later redirect or form step while off it, or leaves without my asking for an address whose query points back to the app, when sign-in proceeds, then Pinster does not move it for the whole off-host trip, retains a valid binding, pauses link intervention off-host, and resumes only after return to the configured host with access.
4. **AC-06.4** Given a directly clicked supported cross-host sign-in anchor, when activated, then it follows the external-link rule; given a same-host redirector, when its later redirect leaves the host, then it passes through. These limits are disclosed without claiming universal navigation protection.
5. **AC-06.5** Given release, revocation, or document replacement while a link action is pending, when stale handling arrives, then it neither opens a destination nor reactivates released/revoked intervention; status offers the applicable current recovery action.
6. **AC-06.6** Given the delivery build in recorded current desktop Stable, when representative real Gmail same-host/external links, Gmail→Docs, and sign-in are exercised, then the app remains useful under the approved boundary. Record observations without private content; failure/unavailable evidence prevents accepting the Gmail outcome and triggers the architecture's bounded investigation path.

---

## STORY-PIN-07: Keep the pin on its app (0.1.2)

**As a** person whose app pin navigated somewhere else,
**I want** that page moved to an ordinary tab and my app restored,
**so that** the pin stays useful without breaking sign-in.

### Acceptance Criteria

1. **AC-07.1** Given an on-host managed pin, when I enter an off-host address (URL, search or keyword) or open a direct external bookmark, then one active ordinary tab shows the destination and the pin loads the last verified app address (bookmark address if none), including when that page rewrites its own address, client-redirects or navigates again while recovery is in progress. Unsaved state in the pin is lost.
2. **AC-07.2** Given an entered address that server-redirects, when the entered hostname is not the app's, then it is recovered; when it is the app's hostname, or cannot be known, then the page stays.
3. **AC-07.3** Given a departure by redirect or form submission, or one whose history is unknown, when any trigger or the periodic check runs, then the pin is left alone until back on its hostname, including after worker restart.
4. **AC-07.4** Given another observed departure, when the pin has been off-host, loaded and unchanged for at least 30 seconds, then the periodic check recovers it once into a background tab, not again until the pin has been stably on its hostname, and not again for that destination hostname until I navigate the pin from the address bar or a bookmark, or use Restore.
5. **AC-07.5** Given same-host navigation, unmanaged or unpinned tabs, or non-HTTP(S) pages, then behavior stays native and no unmanaged URL is stored.
6. **AC-07.6** Given the destination has been opened but the pin not yet restored, when I enter another address or bookmark, change the tab or configuration, or the pin starts a sign-in, then Pinster does not overwrite it; and an unconfirmed opening or restore is never repeated.

---

## Evidence required for milestone acceptance

- Milestone 1 requires real-browser startup/session restore on/off/delayed, multiple normal windows, worker interruption, adoption/account ambiguity, suppression/Restore, folder changes, and access deny/grant/revoke/regrant/restart evidence covering 01–04. A fixed delay or documentation review is insufficient evidence of race safety.
- Milestone 2 requires controlled link/failure/stale-request cases plus the real Gmail/sign-in evidence in AC-06.6. Record OS, exact Chrome version, tested package, permission state, steps, and observed tab counts/order/preservation; do not collect private page content.
- Tests, security review (`@Switch` for permissions, untrusted page input, and privileged tab operations), and acceptance checks must pass under SDLC. `@Tank` verifies the actual MV3 package/browser minimum and Phase 0 setup. No result is currently claimed.

## Out of Scope

- Recursive folders, multiple workspaces, bookmark editing, account identification, destructive deduplication, universal navigation interception, and per-site authentication exceptions beyond the approved pass-through boundary.
- Incognito, other browsers/mobile/older Chrome support, backend/cloud/accounts, content/history collection, remote executable code, or silently adding broad sensitive-tab access.
- New architecture, ADRs, test-tool selection, sprint tasks, implementation, and publication in this story Gate 1 step. Architecture/ADRs and quality strategy follow story approval.

## Open Questions

None new. Startup timing and Gmail usefulness remain explicit delivery evidence gates, not reopened product choices.
