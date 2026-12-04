# Sprint 1 / 0.1.2 End-to-End UX Testing, Visual Review & Rubrics (Step 8)

- **Date:** 2026-12-04
- **Inspector:** Smith (HCI Expert & UX Advocate)
- **Verdict:** **PASS** (bounded live CFT 158 UX + 0.1.2 visual screenshot review + HCI heuristic audit + UAT/LESSON rubrics; native Chrome Stable startup/prompts/idle, native bookmark/address-bar UI, screen-reader speech, and real signed-in Gmail remain **NOT RUN / pending operator validation** per `docs/MANUAL_VALIDATION.md`)
- **Candidate verified:** Pinster `0.1.2`, `minimum_chrome_version: "158"`, source SHA256 `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`, ZIP `dist/pinster-0.1.2.zip` SHA256 `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492`
- **Live environment:** Linux x64, full Chrome for Testing `Chrome/158.0.8127.107`, Puppeteer `26.0.0`, isolated scratch profiles/servers cleaned in `finally` (temporary probe script removed after execution; no edits to `extension/`, `build/extension/`, or `dist/`).

## 1. Visual Review of Recaptured 0.1.2 Web Store Screenshots

All three recaptured 0.1.2 PNGs (`1280×800`, provenance `2026-12-04T17:36:46.454Z`, source `cc5934c9…`) were viewed directly:

| Asset | SHA256 (short) | Visual Verdict | Observations |
|---|---|---|---|
| `assets/webstore/screenshot-01-setup.png` | `ab8e6402…` | **PASS** | Crisp hierarchy, readable text, honest inclusion/exclusion and site-wide access text, `0 of 2 apps available`, explicit `Enable access to 127.0.0.1`, waiting rows, demo labels only; no stale 0.1.1 copy or fabricated chrome. |
| `assets/webstore/screenshot-02-ready.png` | `8196b834…` | **PASS** | Shows `2 of 2 apps available`, `Available` rows, collapsed `Excluded entries`, and `Refresh status`. Prior 0.1.1 caption nit (`availability/status` vs `Restore controls`) is fixed in `docs/webstore/LISTING.md:51`. Provenance honestly discloses fixture-only loopback grants. |
| `assets/webstore/screenshot-03-app.png` | `597e0711…` | **PASS** | Clean local demo `Writing desk` with sample `Project notes`, external reference link, and explicit public-demo disclaimer. No private mail/account data, ratings, third-party logos, or fabricated browser tab strip. |

## 2. Live 0.1.2 CFT 158 UX Probes

1. **COMMAND:** `TMPDIR=/tmp bobp make test-browser ARGS="--import=./build/smith-012-probe.mjs --test-name-pattern=Smith.012"` (`Smith.012.production-options`, exit 0, 690ms; unmodified `build/extension/`)
   - **EXPECTED:** Rendered 0.1.2 options disclosures accurately describe reload-restore state loss, sign-in stays, 30–60s background catch-all, once-per-host latch, and uncertain-opening guidance with zero `goBack` claims; semantic ARIA live regions present; keyboard Tab/Enter/Space setup, `3px` `:focus-visible` outline, exclusion disclosure, and no blind pins on Restore without access.
   - **ACTUAL:** `manifest.version === "0.1.2"`, `minimum_chrome_version === "158"`. Verified `<html lang="en">`, `#configuration[role="alert"]`, `#summary[role="status"][aria-live="polite"]`, `#feedback[role="status"][aria-live="polite"]`, `<label for="folder">`. All 3 `.boundary` paragraphs matched 0.1.2 reload/sign-in/catch-all/state-loss copy with zero stale Back/goBack wording. Keyboard Tab moved `#folder` → `#apply` (computed `3px` focus outline), Enter yielded `0 of 1 apps available across 1 normal window. Waiting for site access for 1 app.`, Tab sequence walked `Enable access (example.invalid)` → `SUMMARY (Excluded entries)` → `refresh` → `restore-this` → `restore-all`; Space expanded 3 exact exclusion reasons (`Duplicate URL`, `Nested folder`, `Unsupported URL`); Enter on `Restore this window` left `0` pinned tabs.
   - **HCI HEURISTIC:** Visibility of system status, error prevention, keyboard accessibility, help & documentation.
   - **VERDICT:** **PASS**

2. **COMMAND:** `TMPDIR=/tmp bobp make test-browser ARGS="--import=./build/smith-012-probe.mjs --test-name-pattern=Smith.012"` (`Smith.012.recovery-and-control`, exit 0, 3225ms; disclosed scratch-only loopback `127.0.0.1` grant — not native prompt proof)
   - **EXPECTED:** CDP-emulated `address_bar` navigation from managed pin to external `localhost` opens 1 active ordinary tab, reloads pin to `/home` (losing unsaved in-page draft as disclosed); 302 redirect sign-in stays in pinned tab and options UI shows `Currently away from the app hostname`, clearing on return; unpinning suppresses only that window and keyboard `Restore this window` recovers it; deleting source folder raises alert, pauses setup, disables both Restore buttons, and preserves all tabs.
   - **ACTUAL:** External `localhost/article` opened in 1 active unpinned tab while pin retained ID/`pinned: true` and reloaded `127.0.0.1/home` with `#draft` reset from `unsaved-012-draft` to `initial` (matching 0.1.2 disclosure). Clicking `/login` (302 → `localhost/idp`) stayed in pin (`0` ordinary tabs), Refresh displayed `Currently away from the app hostname`, and returning to `/home` cleared it. Unpinning showed `Suppressed until startup or Restore` + summary notice; keyboard Enter on `#restore-this` restored `Desk (127.0.0.1): Available`. Removing source folder updated `#configuration` (`Source folder is missing. Select another folder.`), `#summary` (`Setup paused. Select another folder.`), disabled `#restore-this` and `#restore-all`, and preserved total tab count unchanged.
   - **HCI HEURISTIC:** Visibility of system status, user control & freedom, error prevention, recognize/diagnose/recover from errors.
   - **VERDICT:** **PASS**

## 3. HCI Heuristic Audit (`*user feedback`, Non-Blocking Backlog Themes)

Cross-checked `extension/ui/{options.html,options.js,styles.css}`, `extension/content/links.js`, `README.md`, `PRIVACY.md`, `docs/webstore/{LISTING,REVIEWER_GUIDE,ASSETS}.md`, and `docs/MANUAL_VALIDATION.md`. All surfaces are consistent and honest on reload state loss, sign-in pass-through, 30–60s background catch-all, once-per-host latch, script-sign-in caveat, and privacy/permissions. No blocking UX defects found.

Non-blocking HCI polish items for Sprint Retro / backlog:
1. **HEURISTIC:** Match between system & real world (#2) | **SURFACE:** `extension/ui/options.js:57,72` & screenshots 01/02 | **EXPECTED:** Human-friendly window labels (`This window`, `Window 2`) | **ACTUAL:** Raw Chrome integer IDs (`Window 380291971 — this window`) | **IMPACT:** Low (visual jargon in UI & store screenshots) | **FIX:** Display 1-based ordinal labels ("This window", "Other window 2") instead of raw Chrome `windowId`.
2. **HEURISTIC:** Visibility of system status (#1) | **SURFACE:** `extension/ui/options.js:61` | **EXPECTED:** Distinguish an off-host pin held for sign-in from one latched after a catch-all recovery | **ACTUAL:** Both display generic `. Currently away from the app hostname` | **IMPACT:** Low–Medium (a user whose pin was latched may not realize why a repeat visit stays put) | **FIX:** Differentiate status suffixes (`Held for sign-in` vs `Away from app; catch-all paused for this site`).
3. **HEURISTIC:** Aesthetic & minimalist design (#8) / Help & docs (#10) | **SURFACE:** `extension/ui/options.html:42-44` | **EXPECTED:** Scannable recovery & state-loss disclosures | **ACTUAL:** Paragraph 3 (`options.html:44`) is a dense 112-word wall of prose covering 6 distinct rules | **IMPACT:** Low (reduces scannability of the critical unsaved-draft loss warning) | **FIX:** Convert `.boundary` prose into short bulleted highlights or a structured collapsible `<details>` with a bold state-loss callout.

## 4. Mandatory Step 8 Rubric Verdicts

- **UAT Rubric** (evaluated against `docs/TEST_STRATEGY.md`, `docs/MANUAL_VALIDATION.md`, `agents/trin/0.1.2-qa.md`, and Smith live probes `phase1.md`, `phase2.md`, `sprint1-uat.md`):
  - `rubric UAT: COVER=PASS STEPS=PASS FAIL=PASS DATA=PASS EVID=PASS`
  - Rationale: All 7 stories (`STORY-PIN-01`–`07`) map to explicit preconditions, steps, and observable outcomes; error/rejection paths are covered; isolated scratch profiles/loopback servers protect user data; evidence records exact build/browser identity and honestly keeps native Chrome Stable & real Gmail as **NOT RUN / pending operator validation**. (Retro note: add a dedicated sprint UAT plan file if future sprints want per-sprint `UAT_PLAN_SPRINT<N>.md` tracking alongside `TEST_STRATEGY.md`/`MANUAL_VALIDATION.md`.)
- **Independent LESSON Rubric** (`docs/LESSONS.md`, verified all referenced files and symbols `observe()`, `restore()`, `resume()`, `check()` exist):
  - Lesson 1 (*Restore to a known URL, not with a relative history step*):
    `rubric LESSON (Restore to a known URL): WHEN=PASS WHAT=PASS RULE=PASS CAUSE=PASS PLACE=PASS`
  - Lesson 2 (*A loaded URL can still be overtaken by the page it replaces*):
    `rubric LESSON (Loaded URL overtaken): WHEN=PASS WHAT=PASS RULE=PASS CAUSE=PASS PLACE=PASS`

## 5. Explicitly NOT RUN / Pending Operator Validation

Never inferred from DOM attributes, scratch grants, or CDP-emulated transitions:
- Native Chrome Stable startup/session restore (on/off/delayed) and natural idle worker suspension
- Native Chrome site-access allow/deny/revoke/regrant prompts
- Native Chrome bookmark-bar clicks, omnibox typing/autocomplete/search/keyword entry, and Back/Forward UI
- Assistive-technology screen-reader speech output
- Real signed-in Gmail anchors, Gmail → Docs, and live provider sign-in flows (`docs/MANUAL_VALIDATION.md`)
- Authenticated Chrome Web Store dashboard upload, privacy URL verification, and submission
