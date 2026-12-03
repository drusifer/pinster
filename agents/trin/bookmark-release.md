# Bookmark recovery and store package QA

2026-12-03, Trin. **PASS for automated candidate progression**; no blocking defect found in the exercised runtime. This does not establish native bookmark UI, permission/lifecycle or signed-in Gmail acceptance, publisher access or publication. Authority: [lead contract](../morpheus/bookmark-decision.md), [author evidence](../neo/bookmark-fix.md), [SDLC](../../docs/SDLC.md). Reviewed actual recovery/controller/worker/session/policy code and assertions, not just author counts. No product/test/tool edits, commits, push or account access by Trin.

## Independent execution

Tank explicitly cleared shared build/capture writers before these sequential runs:

| Command | Observed result |
|---|---|
| `bobp make test` | **50/50 PASS**, zero skips/failures: 2 bootstrap, 3 unit, 45 integration; includes 17 recovery and 2 configuration-read race contracts |
| `bobp make test-browser` | **5 PASS + 1 explicit optional diagnostic SKIP**, zero failures; 1 package-load and 4 product cases |
| `bobp make lint` | PASS: JavaScript syntax and MV3/package constraints |
| `bobp make store-check` | PASS: versions/permissions/icons/PNG sizes/ZIP bytes/checksum/screenshot provenance |

Runs finished at16:32:03/16:32:16/16:32:24/16:32:28 local respectively. Full CFT158.0.8127.107 Linux x64, Puppeteer26.0.0, extension0.1.1, minimum158. Browser rebuild retained source SHA256 `ca81d678797593ba6dc5ab54bb348f78b576e77eb97904f09cd40172c94914bb`. Codex trace annotation is unsupported; no TES claimed. Author security scans are reported separately; Switch owns independent security review.

## Behavior and risk coverage

The shipped-runtime bookmark browser case passed in846ms: Chrome emitted the emulated top-frame `auto_bookmark` commit, Pinster created one ordinary active destination in the source window, and the same source tab ID remained pinned and returned to its app URL. Original JavaScript sentinel `working` and draft `draft` survived in this controlled BFCache fixture. The subsequent app-host bookmark redirect emitted `server_redirect`, stayed off-host for authentication and added no tab. Test code only records events/frame calls; it no longer performs the manual create/Back that originally diagnosed the issue.

This uses CDP `Page.navigate({transitionType:'auto_bookmark'})`, **not an actual Chrome bookmark-bar/menu click**. Granted fixtures copy the executable package and add exact loopback host grants in a scratch manifest. Production optional-access setup is tested separately. The other browser cases retain source-state/trusted-link/native-exclusion and controlled `worker.close()` checks.

Adapter/controller assertions verify same-host/nonbookmark/typed/redirect/history/subframe/inactive/nonweb exclusions; off-host auth-source rejection; live grant/pin/window/incognito/binding epoch checks; newer navigation during awaited permission/frame/tab work; post-create navigation forbidding Back; route-aware fallback reload; unavailable Back; no repeated unknown create/Back/reload; worker hydration at issuance states; expiry; failed/stale current-frame source observations; and1,000 unmanaged events without retained URL state or frame inspection. These are deterministic adapter contracts, not physical browser interruption after every bookmark issuance. Atomic `nextApps` publication and raw session ownership are inspected; paused bookmark-read tests independently pass for navigation relevance and hydrated pending-Back invalidation.

One earlier author full run timed out at its5s recovery wait before diagnostic dumping existed. The exact failed event sequence remains unavailable; do not call it diagnosed or erased by later passes. Three bounded author focused repeats and later full runs passed; this independent full run also passed. The configuration-read race has a separate deterministic red→green regression and correction. No recurrence or captured new defect justified additional retries, production changes or the optional broad-CDP experiment. Reload fallback can lose unsaved state; BFCache success here is not a general state-preservation guarantee.

## Final artifact and assets

`dist/pinster-0.1.1.zip` SHA256: `163f95a9944ba5f6057089cf4416d5dfaeda42bfea47aa08d2bf46a34c500459`. Independently read the checksum and ZIP inventory:19 runtime entries, root `manifest.json`; store-check compared every ZIP entry byte with current `extension/`, rejected extra/missing files and checked sidecar/source provenance. Required permissions are bookmarks/storage/scripting/webNavigation; production host access remains optional.

Verified runtime icons16×16/32×32/48×48/128×128 PNG, store icon128×128 identical to packaged128. Tank's rasterization verifies the128 icon's96-square art/16px transparent padding. Independently viewed all three1280×800 screenshots: actual optional-access waiting settings, actual fixture-granted ready settings, and clearly labelled local demo app. No native tab strip, prompt or Gmail is fabricated. Provenance generated21:31:23UTC records the same final source/browser and screenshot hashes; store-check verifies exact capture bytes. Screenshots demonstrate UI/content, not native pin-strip or permission-prompt acceptance.

## Remaining evidence and handoff

Native Chrome bookmark UI, Stable startup/session restore on/off/delayed, native permissions and idle worker, reload/update and signed-in Gmail remain **NOT RUN**; owner's real profile/private content was untouched. No milestone or launch sign-off is inferred. The opt-in broad `ServiceWorker.stopAllWorkers` diagnostic remains explicitly skipped with its existing reason; it was not newly exercised or relabelled successful.

Found stale pre-fix0.1.0/pending-permission/recovery prose in initial store drafts and notified conductor/Cypher. Independently read Cypher's reconciled final LISTING/REVIEWER_GUIDE: version, four permissions, implemented bounded recovery, state-loss caveat and CDP/native limits now align. Requested one minor caption correction: screenshot02 shows availability/status, with Restore below the crop; it must not be captioned as showing Restore. Store-check checks the listing version row rather than every prose claim. Publisher Google Sign-In, public policy URL, certifications, upload, review and actual publication remain conductor-owned prerequisites/outcomes. Next: Switch reviews final privileged recovery/privacy/package, then Morpheus code review; Smith/native evidence stays scoped as above. No requested runtime fix remains from this QA pass.
