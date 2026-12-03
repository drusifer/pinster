# Pinster roadmap

Status: epic scope and two-milestone appetite approved by the owner via `*user approve`, 2026-12-02. Read with [VISION.md](VISION.md). Proposal labels below retain the shaping history; dates remain unset. No implementation, browser validation, release approval, or calendar commitment is implied.

## Proposed appetite

Budget at most two small delivery milestones, intended to map to two small sprints after shaping and SDLC setup. This is a proposed investment ceiling, not an estimate or user-agreed schedule; sprint duration and dates are unset. Retain the complete everyday-tools outcome before adding convenience features. If navigation or startup behavior exceeds this appetite, stop to narrow scope or seek a revised budget.

| Milestone | User outcome and boundary | Proposed exit evidence |
|---|---|---|
| 1 — Dependable pins | Choose one folder and obtain ordered managed pins in normal windows, including startup and new windows. Reuse/adopt matching app pins under VISION.md's proposed rule; respect unrelated pins and deliberate closure. Provide Restore and recoverable folder errors. | Demonstrate selection, new/existing windows, session restore on/off, exact-URL-first then deterministic one-to-one same-host adoption without resetting in-app state, surplus tabs retained, repeated URLs/reconciliation without avoidable extra pins, close/Restore behavior, and no modification of unrelated tabs. Record results and remaining limitations. |
| 2 — Preserve the app | Same-host link navigation stays inside a managed pin; external links open unpinned tabs. Deliver the approved authentication rule and explain permission-related limits. | Demonstrate same-host and external links, Gmail-to-external navigation, separation of Gmail and Docs, the approved sign-in/redirect cases, and permission denied/revoked recovery. Confirm restoration still works. Record evidence; do not infer coverage from API documentation alone. |

Milestone 1 can be demonstrated independently. Both milestones are required for the complete initial product promise. A representative browser demonstration is future delivery evidence, not an instruction to test a live browser during shaping.

Milestone 1 includes the proposed per-app site-access prerequisite: setup, startup rediscovery/restoration, and Restore for an unbound app wait until its hostname access is granted. Denial/revocation preserves existing tabs and verifiable session bindings; do not create blind duplicates. Show which apps are waiting, explain that Restore cannot bypass access, and demonstrate recovery after a grant. This condition is part of the owner's final scope decision.

## Risks to resolve before story breakdown

| Risk | Shaping question and owner | Required evidence or response |
|---|---|---|
| Restoration races and adoption | Morpheus: how can startup reuse pinned apps by exact-URL-first then one-to-one hostname/pinned-order matching under VISION.md's proposed rule, despite no durable per-tab ownership guarantee? | Explicit lifecycle/matching boundaries and restart re-derivation. Disclose that matching manual pins may be adopted, same-host assignments do not identify accounts, and surplus tabs remain untouched; identify any bounded spike needed. |
| App navigation coverage | Morpheus: what link and navigation behavior can preserve the app without duplicate tabs, unwanted history, or broken in-app actions? | Document supported behavior and unsupported mechanisms. Treat unresolved critical coverage as a spike trigger. |
| Authentication crosses hostnames | Morpheus with Smith: how can supported external user link gestures preserve Gmail while authentication/server redirects pass through? | Define supported gestures and limits for owner approval without a universal navigation lock or unverified provider allowlist; do not classify all Google properties as internal or claim Gmail/authentication has been tested. |
| Site access and Chrome restrictions | Tank/Morpheus: which permissions and page restrictions affect the promise? | Platform feasibility review, least-access recommendation, and permission-failure expectations. Treat per-site access as a technical risk until reviewed. |
| Current platform compatibility | Morpheus/Tank: which current Chrome baseline supports the necessary Manifest V3 APIs and service-worker lifecycle? | Verify against current official Chrome documentation and state the supported baseline. No MV2 background-page or legacy plugin approach. |
| Configuration changes and duplicates | Morpheus with Smith: how do folder edits, repeated URLs, missing folders, and user unpin/move actions reconcile safely? | An explicit non-destructive lifecycle with observable results, consistent with closure and unmanaged-pin boundaries. |

No production architecture or technical feasibility is approved here. API documentation can inform shaping; it does not establish runtime behavior. Critical unknowns must be resolved or made explicit scope decisions before stories begin.

## Next gates

1. Smith validates the problem, proposed scope, and appetite.
2. Morpheus shapes the domain/system boundaries and identifies any necessary spike.
3. Tank reviews platform feasibility and the path to a reproducible build.
4. Smith performs final shaping review; the owner receives concrete unresolved product choices and the proposed appetite for approval.
5. After shaping approval and creation of `docs/SDLC.md`, move to story planning. Sprint stories, task boards, and implementation are outside this epic-shaping step.
