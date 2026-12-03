# Local candidate and SDLC evidence — Tank

2026-12-03. Version0.1.0, minimum Chrome158, uncommitted working source. Product candidate; no launch/publication approval. Neo/Trin Phase2 source SHA256: `d6a6a2763e68a3b0b60ef0908166b589fe2c0b51168b059ac1b1ead69f10e8af`.

## Candidate packaging

`bobp make package` PASS12:04:57 after Smith's isolated UX copy/probe finished. Candidate: `dist/pinster-0.1.0.zip`, SHA256 `5ff9ead664e245a8a449b565e9f48f7e03dac3763f61292b822989c20bf58565`; source identity matches reviewed Phase2 source above. Independent ZIP inspection compared every entry byte-for-byte with extension/; root manifest/version0.1.0/minimum158 match. No tools/tests/node_modules/profiles/logs/private artifacts are included. All executable code is packaged locally under restrictive MV3 CSP. No production/source/tool changes made by this delivery task.

Archive entries (14): background/{links.js,messages.js,reconcile.js,scripts.js,state.js,worker.js}; content/links.js; core/{apps.js,matching.js,policy.js}; manifest.json; ui/{options.html,options.js,styles.css}.

## Conformance inspection

- Pins agree across mise.toml, .node-version, package engines/manager, npm lockfile, Puppeteer config, install recipe, browser metadata and manifest minimum: Node26.3.1/npm11.16.0, Task3.55.0, gitleaks8.30.1, dev-only Puppeteer26.0.0, full CFT158.0.8127.107, minimum158. No runtime dependencies.
- Official CFT JSON rechecked2026-12-03; timestamp `2026-12-03T10:17:35.061Z`, Stable remains158.0.8127.107. Source: https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json. CFT fixtures do not establish native installed-Stable lifecycle/prompts.
- Hook executable; core.hooksPath=.githooks; real index empty. .tools/node_modules/.cache/build/dist ignored; tool recipes and SDLC agree. Two clean setup cycles passed at Phase0; no dependency/toolchain changes since.
- Reused unchanged-source independent evidence: Trin node31/31, browser4PASS+1optionalDiagnosticSKIP and lint; Switch12:01:12 security-scan no leaks/npm0. See agents/trin/phase2.md and agents/switch/phase2.md. No redundant tests run for read-only inspection.
- C5 local SDLC conformance **PASS** after Smith confirmed probe/report complete and conductor cleared build mutation. One sequential product bookend ran: distclean12:06:11, locked install12:06:21, lint12:06:27, node31/31PASS12:06:28, build12:06:29, package12:06:30, browser4PASS+1explicitDiagnosticSKIP12:06:37, security-scan12:06:43(no leaks/npm0), hook probe12:06:55PASS. No source/tool changes. Rebuilt source/ZIP hashes identical to candidate above; independent post-rebuild comparison verified all14 archive files and manifest byte-for-byte against source/build. Lockfile SHA256 remains `80adf23343b90c192a9f497cd68e2f003e564de454414890c7dd7bc7ddf6a470`. Real index empty/hooks unchanged. Smith probe/screenshots remain preserved in ignored build/. This is local mechanism conformance, not milestone/launch acceptance.

README has actual build/load/reload/disable instructions; docs/MANUAL_VALIDATION.md records unexecuted operator acceptance. Remaining: native Stable restore on/off/delayed, optional grant/deny/revoke prompts, native idle lifecycle and signed-in Gmail/sign-in. These remain NOT RUN, block affected milestone/launch acceptance, and do not prevent a clearly labelled local candidate package.

Root conductor owns the requested GitHub repo; no remote/auth/index/commit/publication changes by Tank.
