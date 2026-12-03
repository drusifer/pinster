# Phase 1 implementation evidence

2026-12-03, Neo. Phase0 approved. User delegated implementation and routine fixes.

TDD red 1 (11:08:34): `bobp make test ARGS="--test-name-pattern=direct"` exit2. Product core tests failed with `ERR_MODULE_NOT_FOUND extension/core/apps.js`; core implementation absent. Earlier regex with a shell pipe produced EPIPE and is tooling misuse, not product red evidence. Tests cover direct children/exclusions/serialized duplicate order, exact URL reservation before hostname adoption, no input mutation, host boundaries.

Core green: `bobp make test`, 5/5 (3 product, 2 bootstrap).

TDD red 2 (11:10:13): `bobp make test ARGS="--test-name-pattern=hydration"`, exit2, `ERR_MODULE_NOT_FOUND extension/background/reconcile.js`. Reconciler absent. Adapter scenarios written before production: quiet/deadline hydration, concurrent events, worker/browser restart, close/unpin/move, per-window Restore, denied/revoked grants, deterministic reuse/order, unknown create after lost reply, bookmark release and deadline persistence.

TDD red 3 (11:12:23): message module absent, plus missing-first-app observation order was `[8,100]`, expected `[100,8]`. Persisted `orderRequested` until observation settles fixes ordering. TDD red 4 (11:13:35): real CFT shipped options and scratch-host-granted source both fail missing `#folder` on scaffold. Then implemented packaged worker, message allowlist and setup/Restore UI. Green: 15 node, 3 CFT tests.

Concrete hardening reds (11:16:40/52): Chrome replacement lost tab ownership; title-only update extended observation; wildcard-looking HTTP hostname returned `*.example.com`; window-closing status included closing window. Fixed with replacement event/epoch, relevant-change filter, wildcard exclusion, and persisted closing observation. Node tests 18/18 green at 11:17:06; lint green.

**FAILED broad-CDP experiment, 11:17:33–11:18:35:** Added `page.createCDPSession()` → `ServiceWorker.enable` → `ServiceWorker.stopAllWorkers`; then existing options `chrome.runtime.sendMessage(GET_STATUS)` did not resolve within ~60 seconds. Only isolated scratch CFT process was terminated to unblock finally teardown; test failed with TargetCloseError. This is not counted as acceptance. The exact configured/pin/suppression case remains available through `bobp make test-browser ARGS="--test-name-pattern=worker-stop-full-diagnostic"`. Its bounded run at 11:21:18 failed with `UI message did not respond in 5000ms`; finally teardown removed the scratch profile. The separate no-folder/no-pins diagnostic `--test-name-pattern=worker-stop-diagnostic` passed at 11:20:45 and does not reproduce the configured case. No further broad-CDP experiments planned.

**Supported controlled worker termination PASS, 11:20:09:** Following [Chrome's official Puppeteer termination guide](https://developer.chrome.com/docs/extensions/how-to/test/test-serviceworker-termination-with-puppeteer), the normal real-browser fixture calls `worker.close()`, clicks the actual options Refresh button and observes the new worker's response. Persisted per-window suppression and source DOM/runtime sentinel remain intact. This verifies documented controlled termination/wake in CFT; native idle suspension is still NOT RUN. The broader CDP stop result remains an unresolved diagnostic observation, not erased or counted as accepted.

## Implemented scope

- `extension/core/{apps,matching,policy}.js`: direct children, exclusions, serialized URL deduplication, bookmark+URL definition keys, exact URL reservation before exact-host one-to-one adoption, leftmost selection and exact optional-host patterns. Wildcard-looking HTTP URLs are excluded to prevent broadening host requests.
- `extension/background/{state,reconcile,messages,worker}.js`: trusted local configuration; versioned session state; one hydration/mutation queue; quiet2s/max10s persisted observation and ordering intent; normal-window grant-aware matching/inactive pinned creation; retained known off-host/revoked bindings; suppression/Restore; bookmark release/deletion; unknown-result non-replay; replacement/window-closing handling; synchronous top-level listeners; packaged-options message allowlist.
- `extension/ui/{options.html,options.js,styles.css}`, manifest description: folder picker, direct-gesture per-host request, honest site-wide explanation, exclusions/waiting/partial/uncertain/reuse/suppression, this/all-window Restore, accessible labels/focus/status. Clearly states no Phase1 link protection.
- No new permissions, runtime dependencies, build mechanisms, commits or remotes. Whole repository remains untracked in local Git.

## Verification and boundaries

Required ordinary checks: `bobp make test` 18/18 (2 bootstrap, 3 core, 13 integration); `bobp make test-browser` 3 pass plus1 explicit opt-in diagnostic skipped (1 bootstrap, 2 product); `bobp make lint`, `bobp make build`, `bobp make security-scan` PASS (gitleaks0, npm audit0). Source hash `14ca4b2b3990c48ddb950b3a5d334da9ea86b5520bb101db2d2b1c74e0a520e2`; full CFT158.0.8127.107, Linux x64. After a T3 interruption, one normal lint/test/test-browser recovery run verifies the final files; no further diagnostic reruns.

Recovery results (11:23:50–11:23:58): lint PASS, node18/18 PASS, normal browser3 PASS/1 diagnostic SKIP; nested browser build confirms the same source hash. Current `build/build.out` retains this normal passing browser run. The test name suffix `[worker-stop-full-diagnostic]` identifies its optional mode; the ordinary run executes documented `worker.close()` unless that exact diagnostic name filter is explicitly provided.

Browser outcomes: production optional manifest setup/Restore input, exclusions and safe text rendering, no pins while access is waiting. Same built executable source in a scratch extension whose manifest alone adds exact loopback host grants verifies deterministic adoption, unchanged source sentinel, ordinary-tab exclusion, ordered pins, normal multiwindow, close/unpin/move suppression, this/all Restore, popup exclusion, folder-deletion preservation and documented controlled worker termination/wake. Scratch host grants **do not validate permission prompt UX**. Profiles and local HTTP server tear down in finally.

Native Stable startup restore on/off/delayed, real optional-host grant/deny/revoke prompt UX, native idle-worker lifecycle and private Gmail remain **NOT RUN**. No milestone or launch acceptance claimed. Phase2 content scripts/link authorization are not implemented; normal app links/sign-in retain native behavior.
