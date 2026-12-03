# Phase 0 evidence — Tank

2026-12-03; Linux x86_64; working tree, no commit. Minimal scaffold only.

Exact tools: project-local mise2026.12.1 (official binary SHA25654d8ad3a649752eebefb30d4e9bc6febc9f158fc6f472ff51a38e6a777c3a610), Node26.3.1/npm11.16.0, Task3.55.0, gitleaks8.30.1, Puppeteer26.0.0 dev-only. Official CFT Stable metadata checked2026-12-02 selected full158.0.8127.107; downloaded by pinned Puppeteer to .cache/puppeteer/chrome/linux-158.0.8127.107/chrome-linux64/chrome. Manifest minimum158. No runtime dependencies, cloud, remote, commit or publication.

| Command | Observed result |
|---|---|
| bobp make bootstrap/help | PASS; exact pins installed and tasks listed |
| bobp make lock | PASS; package-lock.json, zero vulnerabilities |
| distclean then install, cycle1 | PASS2026-12-02 22:49:01/22:49:13; dependencies/browser removed and rebuilt |
| distclean then install, cycle2 | PASS2026-12-03 11:00:07/11:00:19; same pinned full browser rebuilt |
| bobp make install again | PASS11:00:30; idempotent, npm lifecycle scripts explicitly disabled |
| bobp make lint | PASS; syntax + MV3/CSP/permissions/package constraints |
| bobp make test | PASS2 bootstrap contracts; zero product tests, explicitly reported |
| bobp make test-browser | PASS1 real headless full-CFT test; module worker, manifest/options loaded; isolated profile removed |
| bobp make package | PASS; extension-only ZIP, root manifest, archive entry allowlist verified |
| bobp make security-scan | PASS; zero history commits, ~764KB nonignored source scanned via temporary index, no leaks; npm audit0 vulnerabilities |
| bobp make verify-hook | PASS; real staged hook rejects fabricated high-entropy token; probe removed, real index untouched |

Source package SHA256: ffc10d5c4136d5644dcb63d47963f4fa99cd0e9c84ae493fbfcf0610762b9d56.
ZIP dist/pinster-0.1.0.zip SHA256: 3f71fd9ee37988ad1cbda933ca7fa0e724b61e0cdf513639ee0556ce510c3bec.

Resolved bootstrap issues: initial low-entropy fake token correctly did not trigger scanner, so probe now generates credential-shaped random test data. Immediate browser.extensions enumeration raced once; smoke now waits for actual worker target first and passed afterward. No sandbox bypass was needed.

Trin QA passed Phase0; its startup advisory was applied to tools/run.mjs: interactive launch now also waits for the extension worker before enumeration. Syntax/manifest lint passed after this small alignment; interactive run remains unexercised.

Not run/claimed: product behaviors/suites, interactive run, native Stable restore/prompts, Gmail/sign-in acceptance, CI/store delivery. Bootstrap is ready for sequential Trin→Switch→Morpheus review; Neo product work follows readiness. GitHub request belongs to conductor and remains independent of local readiness.
