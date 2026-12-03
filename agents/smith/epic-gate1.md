# Pinster epic Gate 1 — problem validation

Reviewed 2026-12-02 by Smith against `VISION.md` and `ROADMAP.md`.

**Verdict: APPROVE Gate 1 problem validation; proceed to domain and platform shaping.** This is a planning review. No build, runtime behavior, final epic approval, or owner commitment is approved.

| LOOP_EPIC criterion | Rating | Evidence |
|---|---|---|
| FRAME | A | Names the multi-window user, repeated pin setup, and losing the app after following an external link. Outcomes are concrete; evidence is accurately limited to the owner's request. |
| APPET | A | Two small milestones/sprints form a proposed ceiling, with a stop-and-reconsider rule. Both are required for the core promise; duration and owner commitment remain pending. |
| BOUNDS | S | One folder, direct HTTP(S) children, normal windows, and local configuration sharply bound scope. Explicit no-gos prevent expansion into a general tab manager. |
| DOMAIN | Deferred | Morpheus owns the next phase; no domain artifact is required to validate the problem at this gate. |
| DERISK | Deferred | Navigation, authentication, restoration ownership, permissions, and current MV3 compatibility are surfaced as shaping work. Their feasibility remains unproven. |

The strongest user protections are leaving unrelated tabs alone, respecting deliberate closure, offering Restore, and making missing folders or unsupported entries understandable. The documents preserve Gmail as a motivating workflow while recognizing that exact-host matching can break sign-in and cannot yet be called launch-ready.

No blocking correction to the product framing is needed. Carry these explicit conditions into shaping:

- Make the proposed authentication and navigation coverage concrete enough for the owner to judge; preserve useful Gmail behavior without silently treating every Google app as internal.
- Define observable results for folder edits, duplicates, restored ownership, and user unpin/move actions before stories. These are already listed risks, not permission to alter unrelated tabs.
- Verify current official Chrome APIs, MV3 permissions, and service-worker constraints in the technical review. This review did not independently inspect API documentation or run Chrome.
- Keep the proposed hostname rule, close/Restore behavior, folder/window scope, and investment ceiling pending final owner approval. Any narrower core promise must return as an explicit scope decision.

Next: Morpheus domain/system shaping, followed by Tank feasibility and Smith final shaping review. Any critical feasibility unknown requires the epic's spike path before story breakdown.
