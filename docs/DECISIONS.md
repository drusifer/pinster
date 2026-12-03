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

**Context/drivers:** Leave Gmail and other apps available after supported external link activations while keeping sign-in and app scripts functional.

| Option | Benefit | Cost / decision |
|---|---|---|
| Exact-host bounded anchor handling in isolated content script | Narrow, understandable boundary; no navigation rollback | Does not cover script/redirect/frame mechanisms; selected |
| Observe all navigation and bounce external destinations back | Wider apparent containment | Too late to preserve page/history and can break sign-in; rejected |

**Outcome/consequences:** Authorize current top document and binding before privileged tab creation. Same-host native behavior stays native; different Google hosts stay separate. App-driven/auth/server redirects pass through without an invented provider allowlist. Persist issuance before one browser call per gesture; uncertain results offer Check tabs/Copy link rather than unsafe repeat. Inline recovery never navigates the app away. Current-document checks and serialized ledgers reduce stale/replay risks but are not an atomic browser transaction. Verify browser fixtures and representative Gmail/sign-in separately; if useful core fails, use the bounded spike path. [Content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [Runtime sender](https://developer.chrome.com/docs/extensions/reference/api/runtime#type-MessageSender).
