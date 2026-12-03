# Phase 1 independent QA

2026-12-03, Trin. Tasks 1.1–1.3 / STORY-PIN-01–04 reviewed against task.md, USER_STORIES, ARCH, TEST_STRATEGY and SDLC, actual implementation and assertions. Phase 0 approvals retained. `docs/LESSONS.md` is absent. No production source changes or native-profile operations.

**Verdict: automated implementation verification PASS; milestone 1 acceptance pending.** No actionable correctness defect found in exercised scope. Safe code progression may continue through Switch → Smith → Morpheus; unavailable native evidence remains a milestone gate.

## Independently executed evidence

| Command | Actual result |
|---|---|
| `bobp make test` (11:25:51) | exit0; 18/18 PASS, 0 skips: 2 bootstrap, 3 unit, 12 reconciliation + 1 message integration |
| `bobp make test-browser` (11:26:01) | exit0; 3 PASS, 1 explicitly opt-in diagnostic SKIP: bootstrap load, production optional-manifest setup, granted scratch-manifest behavior |
| `bobp make test ARGS="--import=./build/trin-phase1-probe.mjs --test-name-pattern=QA.phase1"` (11:27:18) | exit0; **3 independent QA scenarios PASS**. Node reports 6 passes because 3 files with no matching tests are counted as file wrappers; these are not 6 product scenarios. Scratch probe retained under ignored build/; no production/test source edited. |
| `bobp make lint` (11:27:24) | exit0; JS syntax and MV3/package constraints PASS |

Linux x64; full Chrome for Testing Stable **158.0.8127.107**, Puppeteer26.0.0, extension0.1.0, minimum158. Browser build and `build/package.json` both identify source hash **`14ca4b2b3990c48ddb950b3a5d334da9ea86b5520bb101db2d2b1c74e0a520e2`**. No source change between author and reviewer runs. Scans/build mechanism remain Switch/Tank ownership; Neo scan results were inspected, not rerun by Trin. Codex trace annotation is unsupported; no TES issued.

## Scenario / AC evidence

PASS below describes the specified automated scope, not unavailable native acceptance.

| Acceptance criteria | Scenario and observed result | Verdict / limit |
|---|---|---|
| 01.1 | Unit mixed direct/nested/unsupported/duplicate URLs retains serialized first entries in order; shipped options reports 3 exclusions and displays bookmark title as text | PASS |
| 01.2 | Host policy keeps mail/docs separate; options source calls exact-host `permissions.request` directly inside click, with site-wide disclosure. Shipped UI disclosure observed | Implementation PASS; actual grant/deny prompt **NOT RUN** |
| 01.3 | Denied adapter host has neither binding nor creation, including Restore; shipped optional-manifest folder/keyboard Restore leaves 0 pins while waiting. Extra QA probe preserves an existing denied-host pin unadopted across worker and cleared-session restart | PASS automated; native prompt/restart **NOT RUN** |
| 01.4 | Extra two-host QA probe yields available + waiting-access, exactly 1 eligible creation; denied existing pin stays unchanged | PASS adapter; mixed native grants **NOT RUN** |
| 01.5 | Revoked known off-host binding remains bound with access=false; denied unbound apps wait, with unchanged tabs | PASS adapter; native revoke **NOT RUN** |
| 01.6 | Regrant adopts existing pin before creating, including extra QA two-host probe with no additional creation | PASS adapter; native regrant **NOT RUN** |
| 02.1 | Adapter checks explicit normal window/inactive pinned creation; real fixture produces each normal window's available app set | PASS; actual active-window/focus preservation not independently asserted in fixture |
| 02.2 | Pure two-pass URL reservation and exact-host leftmost one-to-one matching excludes ordinary/cross-host candidates; browser exact-URL B is reused and ordinary A excluded | PASS |
| 02.3 | Unit input unchanged/surplus unbound; browser reused B retains URL `/b`, live JS sentinel and edited input. Reuse/account-identity warning exists | PASS controlled; actual account identification intentionally unavailable |
| 02.4 | Adapter desired order follows unrelated pin then A/B/C; browser Restore order is unrelated/A/B | PASS |
| 02.5 | Overlapping adapter events/repeated passes do not create duplicates; one-to-one ownership assertions pass | PASS adapter plus ordinary fixture passes |
| 02.6 | Adapter excludes popup/incognito; real popup receives 0 pins after Restore | PASS scope; native incognito/app-window behavior **NOT RUN** |
| 03.1 | Real second normal window gets its own set while first remains suppressed; transfer stays in destination | PASS CFT |
| 03.2 | Adapter rediscovers pins after session loss; extra QA proves former app numeric ID on auth host is not reused as ownership and auth tab remains unchanged | PASS model; native same-profile restore on/off **NOT RUN** |
| 03.3 | Fake-clock delayed pin arrives before deadline and is adopted, overlapping events create none; persisted absolute deadline expires rather than restarting | PASS model only; native delayed/overlapping restoration **NOT RUN** |
| 03.4 | Adapter persisted suppression/bindings/unknown creation survives controller reconstruction; real `worker.close()` followed by actual Refresh input returns suppressed state and intact source sentinel | PASS controlled CFT; native idle termination and real mid-operation termination **NOT RUN** |
| 03.5 | Lost create reply with completed tab is rediscovered once; unknown failure stays uncertain through Restore without replay. Move failure recovery text exists | PASS adapter for unknown creation; real rejected mutation/recovery UI **NOT RUN** |
| 03.6 | Session-loss QA leaves auth tab's ID/URL/pinned/state intact and creates fresh app instead of claiming auth ownership | PASS model; actual reload/update/browser-restart **NOT RUN** |
| 04.1–04.2 | Real unpin preserves live app, close suppresses and transfer suppresses source without moving back; new window independent | PASS CFT |
| 04.3 | Adapter routine activity/unrelated bookmarks cause no reordering; shipped operations produce no false suppression in fixture | PASS bounded; explicit user reorder/native multiwindow UX **NOT RUN** |
| 04.4 | Scoped adapter Restore does not clear another window; real keyboard this-window/all-window Restore recovers missing pins while original unpinned source stays open with sentinel intact | PASS controlled; detailed focus/announcement UX awaits Smith |
| 04.5 | Adapter worker restart retains suppression and STARTUP resets it; controlled real worker interruption retains it | PASS bounded; native browser startup **NOT RUN** |
| 04.6 | URL edit releases old definition without changing existing tab; folder deletion releases all ownership; extra QA new-folder selection safely reuses retained host without tab mutations | PASS adapter; full native bookmark edit/reselection UX **NOT RUN** |
| 04.7 | Real source deletion gives configuration error with all tab IDs/pinned states preserved and live source sentinel intact; extra QA valid reselection clears error and reuses pin | PASS controlled/model |
| 04.8 | Adapter reorder reflects new app order while preserving suppression; unrelated bookmark notification does not move pins | PASS adapter |

The production-manifest browser case exercises actual setup/Restore input while optional access is absent. The other browser case copies the same built executable source and changes **only its scratch manifest** to grant exact loopback HTTP/HTTPS host patterns. It proves real Chrome side effects and preserved DOM/runtime state; it does not prove production optional permission UX. Each profile/server is isolated and removed in finally. Synthetic delayed events are not native restoration evidence.

## Worker diagnostic and remaining gate

Inspected the optional configured broad-CDP reproduction: it uses page CDP `ServiceWorker.enable` + `stopAllWorkers`, then a bounded status message. Neo records timeout after 5000ms; the separate empty-configuration diagnostic does not reproduce it. I did **not** rerun either diagnostic or count it solved. The normal fixture takes the distinct documented `worker.close()` branch, wakes via real Refresh input and passed independently, retaining suppression/source state. This supports a controlled-termination pass, with no additional implementation blocker inferred from the different broad-CDP method; native idle behavior is still unverified.

Native Stable same-profile startup restore on/off/delayed, extension reload/update, actual optional permission allow/deny/revoke/regrant, idle-worker lifecycle, complete keyboard/focus/announcement usability, and private Gmail/sign-in are **NOT RUN**. Gmail belongs to later Phase 2 acceptance. These gaps prevent milestone/launch acceptance and remain explicit; no fabricated UAT or unnecessary owner approval requested. Next gate: **@Switch *sec review Phase1**.
