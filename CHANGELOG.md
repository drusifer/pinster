# Changelog

All notable changes to **Pinster** are documented in this file.

> **Release & Validation Honesty Note:** Version `0.1.2` is a **reviewed local and Chrome Web Store release candidate** (`build/extension/` unpacked, `dist/pinster-0.1.2.zip` packaged). It has passed all Sprint 1 automated QA, security, architecture, clean SDLC conformance, documentation, and bounded Chrome for Testing (CFT 158) UX/UAT gates. Native Chrome Stable manual checks ([docs/MANUAL_VALIDATION.md](docs/MANUAL_VALIDATION.md)), git commit/push (including updated 0.1.2 [PRIVACY.md](PRIVACY.md)), and Chrome Web Store draft replacement/submission ([docs/webstore/SUBMISSION.md](docs/webstore/SUBMISSION.md)) remain pending owner actions and are **not** claimed as completed or published.

---

## [0.1.2] — 2026-12-04 (Reviewed Candidate — Pending Owner Manual Checks & Web Store Upload)

### Added
- **Unified off-host pin recovery ([ADR-0005](docs/DECISIONS.md#adr-0005-recover-off-host-pins-keep-sign-in-in-the-pin)):**
  - **Immediate explicit-intent recovery:** External Chrome bookmark clicks and address-bar entries (URL, search, or keyword) from a managed pin on its app hostname open the destination in a new active ordinary tab in the same window and restore the pin to its app. Pages that rewrite their URL, client-redirect while loading, or server-redirect from an entered non-app hostname are still recovered.
  - **Periodic catch-all recovery:** Every 30 seconds, Pinster checks managed pins and recovers any pin that is off-host, not loading, and unchanged for at least 30 seconds (typically 30–60 seconds) by opening the destination in a **background** ordinary tab and restoring the pin. Catches Back/Forward and script-driven off-host departures no immediate event handled.
  - **Per-host anti-loop latch:** The periodic catch-all moves a given pin to a given destination hostname at most once until the user opens an address in that pin via the address bar/bookmark or uses **Restore**.
  - **Sign-in & unknown-history preservation:** Off-host visits stay inside the pinned tab until returning to the app hostname when Chrome marks the departure (or any subsequent step in the visit) as a server/client redirect or form submission, when an unsolicited departure carries a query parameter pointing back to the app hostname (for example OAuth `redirect_uri`), or when Pinster cannot tell how the pin left (already off-host on install/update/reload or tab replaced by Chrome).
  - **Overtaken-restore guard:** If an in-flight page navigation aborts or overtakes an issued restore, Pinster re-issues the restore at most once.
- **Updated disclosures & Web Store kit:** Updated `extension/ui/options.html` disclosures, [PRIVACY.md](PRIVACY.md), [README.md](README.md), [docs/webstore/LISTING.md](docs/webstore/LISTING.md), [docs/webstore/PRIVACY_DECLARATIONS.md](docs/webstore/PRIVACY_DECLARATIONS.md), [docs/webstore/REVIEWER_GUIDE.md](docs/webstore/REVIEWER_GUIDE.md), [docs/webstore/SUBMISSION.md](docs/webstore/SUBMISSION.md), and recaptured 3× `1280×800` screenshots (`assets/webstore/screenshot-01..03.png`) with verified provenance.

### Changed
- **Reload-based restore (replaces `tabs.goBack`):** Recovery always reloads the last verified app URL (or the bookmark URL if none was verified) via `tabs.update` instead of calling `tabs.goBack`. Unsaved drafts, scroll position, and in-page state in the restored pin are therefore lost on recovery, and the off-host destination remains in the pin's browser history list. This resolves real-browser CFT 158 failures where `goBack` landed on prior sign-in pages or lost races to follow-on navigations ([docs/LESSONS.md](docs/LESSONS.md)).
- **Required permissions:** Added `alarms` to schedule the 30-second periodic catch-all check.
  - Required: `bookmarks`, `storage`, `scripting`, `webNavigation`, `alarms`
  - Optional host permissions: `http://*/*`, `https://*/*` (requested per configured exact hostname from user action in Settings)
- **Minimum Chrome version:** `158` (`minimum_chrome_version: "158"`).

### Verified Artifacts & Evidence
- **Runtime source SHA256:** `cc5934c9ad13f236e685d75a65a58483521159127169b9bba4ba96e6067c56b0`
- **Package (`dist/pinster-0.1.2.zip`) SHA256:** `641a1047f51715c7a736ba60c9ea80c5065871d96fe7c4a7878a4ab2732c5492` (19/19 byte-identical runtime entries)
- **Automated & review gates (2026-12-04):**
  - QA ([agents/trin/0.1.2-qa.md](agents/trin/0.1.2-qa.md)): 90/90 Node tests PASS; 6 PASS + 1 explicit opt-in diagnostic SKIP in full Chrome for Testing `158.0.8127.107`; `lint` & `store-check` PASS.
  - Security ([agents/switch/0.1.2-review.md](agents/switch/0.1.2-review.md)): `No blocking findings`, `gitleaks` 0, `npm audit` 0, `verify-hook` PASS.
  - Lead code/architecture review ([agents/morpheus/0.1.2-review.md](agents/morpheus/0.1.2-review.md)): `APPROVE` (`LOOP_IMPL` all PASS).
  - Clean SDLC conformance ([agents/tank/sdlc-check-0.1.2.md](agents/tank/sdlc-check-0.1.2.md)): `distclean`→`store-check` deterministic rebuild PASS.
  - Documentation & rubrics ([agents/oracle/0.1.2-groom.md](agents/oracle/0.1.2-groom.md)): `SDLC` and `DECISION (ADR-0005)` rubrics PASS, 136/136 links OK.
  - Bounded UX/UAT ([agents/smith/sprint1-uat.md](agents/smith/sprint1-uat.md)): live CFT 158 options & recovery probes PASS, 3/3 recaptured 0.1.2 store PNGs visually PASS, `UAT` and both `LESSON` rubrics PASS.

### Pending Owner Actions (Not Claimed Complete)
- Native desktop Chrome Stable manual validation: startup/session restore (on/off/delayed), native site-access allow/deny/revoke/regrant prompts, natural idle service-worker suspension, native bookmark-bar/address-bar/Back-Forward UI, screen-reader speech, and real signed-in Gmail / live provider sign-ins ([docs/MANUAL_VALIDATION.md](docs/MANUAL_VALIDATION.md)).
- Git commit & push (including updated 0.1.2 [PRIVACY.md](PRIVACY.md) for the public privacy policy URL).
- Chrome Web Store dashboard upload of `dist/pinster-0.1.2.zip` (replacing the existing 0.1.1 draft), live privacy definition check, and submission for review ([docs/webstore/SUBMISSION.md](docs/webstore/SUBMISSION.md)).

---

## [0.1.1] — 2026-12-03 (Superseded by 0.1.2)

### Added
- **Guarded direct-bookmark recovery:** Detected direct external `auto_bookmark` departures from a managed pin, opened the destination in an ordinary tab, and attempted `tabs.goBack` (with reload fallback) to preserve the app pin. *(Superseded by unified reload-based recovery in `0.1.2`.)*
- **Initial Chrome Web Store submission kit:** Added root [PRIVACY.md](PRIVACY.md), `docs/webstore/` guides (`LISTING.md`, `PRIVACY_DECLARATIONS.md`, `REVIEWER_GUIDE.md`, `SUBMISSION.md`, `ASSETS.md`), runtime icons (`16`/`32`/`48`/`128`), store icon (`assets/webstore/icon-128.png`), 3× `1280×800` demo screenshots with provenance, and `store-prepare` / `store-check` build targets.

### Changed
- **Required permissions:** Added `webNavigation` to inspect managed-pin navigation transitions.
  - Required: `bookmarks`, `storage`, `scripting`, `webNavigation`
  - Optional host permissions: `http://*/*`, `https://*/*`

### Notes
- Verified in CFT `158.0.8127.107` (50 Node tests, 5 PASS + 1 explicit opt-in diagnostic SKIP). Loaded into an unsubmitted Chrome Web Store draft by the owner; superseded by `0.1.2` prior to submission.

---

## [0.1.0] — 2026-12-03 (Initial Sprint 1 Implementation)

### Added
- **Dependable ordered pins (Milestone 1):**
  - Bookmark-folder selection in Settings (`extension/ui/options.html`); direct HTTP/HTTPS bookmark children become ordered apps while nested folders, unsupported URLs, and duplicate serialized URLs are excluded and listed in Settings.
  - Deterministic adoption in each normal Chrome window: exact-URL match first, then leftmost unused pinned tab on the exact hostname, preserving in-app state, surplus tabs, and unrelated pins.
  - Manual user control: closing, unpinning, or moving a managed pin suppresses automatic restoration in that window until Chrome restarts or the user triggers **Restore this window** / **Restore all windows**.
  - Safe reconciliation on bookmark edits/removals, folder switches, and missing folders (pauses without closing, unpinning, or navigating existing tabs).
  - Per-hostname optional site access requested explicitly from Settings; apps without access remain visibly waiting and never create blind duplicate pins.
- **External-link protection (Milestone 2):**
  - Isolated content script (`extension/content/links.js`) handling unmodified primary-click and keyboard activations of ordinary HTTP/HTTPS anchors (`""`, `_self`, `_blank`) in a managed pin's top-level document on its configured hostname.
  - Same-host links remain native; external hostnames (including separate Google properties such as `mail.google.com` vs `docs.google.com`) open in a new active unpinned tab in the source window while keeping the app intact.
  - Inline failure and uncertain-opening recovery controls (`Retry` where safe, `Check tabs`, `Copy link`, `Dismiss`) without replaying uncertain openings or navigating the app away.
- **Architecture & packaging:** Zero-runtime-dependency local-only Manifest V3 extension (`minimum_chrome_version: "158"`); required permissions `bookmarks`, `storage`, `scripting` plus optional host permissions `http://*/*`, `https://*/*`.
