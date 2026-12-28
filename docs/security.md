# Release security

- Public artifact: a static, facts-only replay; no API key, auth token, cookies, personal records, raw 10-Ks or live endpoint. External links point to original SEC filing sources. Numeric data is read-only.
- Content Security Policy: exact SHA-256 of the inline application script, no fetch/connect destinations or third-party scripts; inline presentation styles only. No HTML interpolation of research responses.
- Local FastAPI: local Host allowlist, same-origin JSON POST, bounds for declared body size and unbounded transfer, browser hardening headers. Bind to 127.0.0.1; do not expose this unauthenticated development API on a network. The Docker example must use loopback port publishing.
- SQL tool: fixed read-only queries, parameterized values and validated companies/metrics/periods. Local model endpoints use loopback without proxies or redirects and bounded output; cloud model suffixes blocked.
- Acquisition: HTTPS SEC-domain allowlist on redirects; local parsing blocks network access. Downloaded text and local databases are gitignored; fresh facts-only fixture is separate from the working index.
- CI: explicit permissions, immutable upstream action commits, no persisted checkout credentials, locked Python 3.12 Linux dependency closure. Pages uploads only the public folder.
- Regression: host, origin, payload, browser headers, cloud model and script hash checks. Full snapshot ran 63 tests; 60 pass on the public fact fixture (3 text-dependent tests skipped). Docker runtime and live local-model inference remain to be validated. No claim of comprehensive penetration testing.

The OSV advisory service returned zero known advisories for all 17 exact versions in the Linux lockfile on December 28, 2026. See [dependency audit](dependency-audit.json). This is a point-in-time dependency check, not a guarantee about future advisories.
