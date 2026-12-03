# Pinster vision

Status: epic scope approved by the owner via `*user approve`, 2026-12-02. The proposal labels below retain the shaping history; the owner approved the presented baseline, access prerequisite, adoption, closure, and bounded navigation behavior. Browser behavior has not been demonstrated; scope approval is not runtime sign-off.

## Problem and audience

For people who keep everyday web tools pinned while working across several Chrome windows, manually recreating pins and recovering a pinned app after following an external link interrupts work. Chrome bookmarks already express which tools matter; Pinster should make that list a dependable starting point in every window.

The initial user outcome is: “My usual tools are ready in each window, and opening a link from an app leaves that app available.” Evidence is the user's stated need; no broader customer research or usage measurements are available yet.

## Confirmed direction

- Use current Chrome extension APIs and Manifest V3 only, with an extension service worker rather than a Manifest V2 background page. The compatibility baseline still requires Morpheus/Tank verification against current official Chrome documentation.
- A selected bookmark folder supplies the URLs and their pin order in every normal browser window.
- Reconcile at Chrome startup and when a new window opens, without duplicating session-restored Pinster pins.
- Same-site link navigation stays in the managed pin. External links open ordinary, unpinned tabs and preserve the pinned app; Gmail is the motivating example.
- Different Google apps must not automatically count as one site merely because they share a parent domain.

## Proposed baseline

These choices bound the first delivery and remain reversible until the final shaping decision:

- One selected folder; direct child HTTP(S) bookmarks only. Folder order determines managed-pin order. Ignore nested folders and unsupported URLs visibly rather than silently promising coverage.
- Define “same site” by the bookmark's exact hostname initially: `mail.google.com` stays inside Gmail; `docs.google.com` opens separately. Other subdomains are also external by default. This boundary concerns link destinations; login/redirect behavior remains unresolved below.
- Normal, non-incognito browser windows only; each new normal window gets its own pins.
- Respect a deliberately closed managed pin for that window until the next browser startup or an explicit Restore action. A newly opened window receives the full set independently.
- Reuse matching existing pinned app tabs at startup under the proposed adoption rule below; a matching manual pin may become managed. Leave unrelated pins and ordinary tabs alone. A missing/deleted source folder should surface a recoverable configuration problem without destructive cleanup.
- Store configuration locally in the Chrome profile. No Pinster account, backend, analytics, or separate cloud service.
- Grant access to each selected app's hostname during setup. Under the proposed least-access design, automatic setup/startup restoration and link protection require that access. Denied or revoked access leaves existing tabs intact and unbound apps waiting; Restore cannot bypass access or create blind duplicates. Retain verifiable current-session bindings. Show which apps need access and resume reconciliation after a grant. This prerequisite is included in the final owner approval of the proposed scope.

## Proposed startup adoption

Pinster restores the folder's app set rather than promising durable identity for individual tabs across browser restarts. In each window, propose this rule, subject to final owner approval:

1. Reuse one existing pinned tab matching the bookmark URL. If several match that URL, choose the leftmost; leave the others untouched.
2. Reserve exact-URL matches first. Then process remaining folder entries in order, assigning the leftmost unused pinned tab at each bookmark's exact hostname. This makes multiple same-host candidates deterministic, without claiming to identify an account or an original tab owner. Preserve the current in-app URL and page state; do not reset it to the bookmark.
3. If no unused matching pinned tab exists, create the configured pin. Leave surplus matching and nonmatching tabs untouched; never close or reset them to deduplicate.
4. Adopted tabs participate in folder ordering and Pinster's navigation policy. Each existing tab serves at most one configured entry. Repeated identical bookmark URLs represent one app, using the first entry's order. Re-derive assignments on restart rather than treating persistent tab IDs as proof of ownership.

This can adopt a manually created matching app pin. It does not establish who originally created a tab. Pre-existing duplicates can remain, but reconciliation must reuse available matches before creating more. A session-restored app at a different hostname cannot be identified by this rule. These limits, including deterministic assignments for multiple same-host tabs, must be visible rather than presented as guaranteed ownership/account detection.

## Desired outcomes and evidence

| Outcome | Evidence needed before claiming delivery |
|---|---|
| Every window has the expected tools | Demonstrate folder selection, ordered pins in existing/new normal windows, and repeat reconciliation without extra managed pins. |
| Restart does not multiply tabs | Demonstrate startup with session restoration enabled/disabled, exact-URL-first adoption, navigated apps with the same hostname, multiple same-host candidates assigned one-to-one by pinned order, and repeated folder URLs, without creating avoidable extra pins or resetting app state. |
| Apps remain useful | Demonstrate same-host links within a pin and external links opening unpinned tabs while the app remains available; include a representative Gmail flow. |
| User actions are respected | Demonstrate closing a managed pin, Restore, a new window, disclosure that matching manual pins may be adopted, and unrelated pins/tabs remaining intact. |
| Limitations are understandable | Demonstrate missing folder, unsupported bookmark, and unavailable site permission with a clear recovery path. |

These are proposed milestone checks, not completed tests or story acceptance sign-offs.

## No-gos and trade-offs

Exclude multiple workspaces/folders, cross-browser support, incognito, recursive bookmark collections, arbitrary URL-rule editors, and content collection. Do not turn Pinster into a tab manager or overwrite unrelated tabs. Do not promise interception of every navigation mechanism before proving the core behavior.

Legacy Manifest V2/plugin architecture is out of scope. The current platform direction is grounded in [Chrome's official Manifest V3 overview](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3); that documentation is not runtime validation of Pinster.

Prefer dependable restoration and a narrow, understandable navigation rule over breadth. Preserve web-app usability; a hostname rule that prevents sign-in is insufficient for launch.

## Decisions for the final shaping gate

Seek owner approval of the proposed hostname boundary, folder/window scope, close/Restore behavior, startup adoption of matching manual pins with deterministic same-host matching, redirect behavior below, and the appetite in [ROADMAP.md](ROADMAP.md). These choices change what users experience and are proposals rather than settled requirements.

Proposed navigation boundary: preserve the app when handling supported, deliberate external user link gestures; allow authentication/server redirects to pass through. Do not impose a universal navigation lock or assume an unverified authentication allowlist. This may temporarily leave a managed tab at a different hostname during sign-in and must not turn other Google apps into internal destinations for ordinary links. The user has not yet approved this redirect boundary. Morpheus must identify supported gestures and observable limits for the final gate; Gmail/authentication behavior still needs delivery evidence. If the useful core cannot fit the appetite, return a scope decision rather than silently shipping broken sign-in.
