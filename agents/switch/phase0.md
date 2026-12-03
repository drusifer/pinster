# Phase 0 security gate — Switch

2026-12-03; local working tree, no commits. Tooling/scaffold review only.

security gate (phase0): No blocking findings

- Independent `bobp make security-scan` exit0: history0 commits, ~780.56KB nonignored working source scanned through temporary index; no leaks; npm audit0 vulnerabilities, including dev dependencies.
- Independent `bobp make verify-hook` exit0: executable fail-closed staged hook rejected fabricated credential; temporary probe removed, real index remains empty. `core.hooksPath=.githooks`; no secret baseline/allowlist or accepted-risk/open-finding records.
- Exact mise/tool/npm/browser pins inspected. Installed mise SHA256 matches bootstrap's pinned `54d8ad3a649752eebefb30d4e9bc6febc9f158fc6f472ff51a38e6a777c3a610`; HTTPS download is verified before installation. Lockfile registry URLs and integrity records inspected. npm lifecycle scripts disabled by install/lock commands; browser installation explicitly invokes locked Puppeteer for full CFT158.0.8127.107. Runtime dependencies absent.
- Manifest permits bookmarks/storage/scripting, optional HTTP(S) hosts, no mandatory host access/external messaging; CSP requires packaged scripts. Build rejects symlinks/nonregular sources, unsafe worker/options paths and private/development entries; only extension sources enter root-manifest ZIP. Independently inspected archive entries and verified ZIP SHA256 `3f71fd9ee37988ad1cbda933ca7fa0e724b61e0cdf513639ee0556ce510c3bec`.
- Trin independently observed full CFT scaffold load. Current interactive helper now waits for worker readiness before enumeration; interactive execution remains NOT RUN. Clean reinstall was not repeated. No product handlers, product acceptance, native Stable/Gmail or release security pass claimed; browser provenance/install evidence remains Tank's record.

Next: @Morpheus readiness review, then Neo implementation; re-review actual privileged handlers, grants and message/storage boundaries in product phases.

Severity: Info | Verdict: No blocking findings | Owner: Morpheus
