# Design decisions and limits

## Data layer
- Issuer identity is CIK; the user-facing tickers are a fixed allowlist.
- The normalized key is issuer, fiscal year and metric. The filing's report date, filing date, accession and URL accompany every XBRL fact.
- The fiscal year is the year of the issuer's annual report date. Duration metrics must cover 330–400 days; assets are point-in-time. Only original 10-K, matching accession and USD consolidated values are selected. Conflicting facts fail the ingest.
- Source hashes are stored in the warehouse and manifest. Rebuild is atomic. The snapshot is not a continuously refreshed feed.
- Text indexing currently selects paragraphs from the 2025 filing, excludes tables and tags sections heuristically. These are retrieved passages, not comprehensive legal interpretations. FTS is lexical BM25 with Porter stemming, not vector embedding or semantic reranking.

## AI orchestration
The planner returns a typed intent: financial metric or filing search. Optional local LLM planning uses structured JSON and rejects arbitrary unknown fields, unsupported actions and out-of-universe values. Deterministic planning is the no-model alternative. Where the question explicitly defines scope, check ticker/year/metric agreement against the requested scope. No direct model-generated financial claims. Only tools retrieve data and run arithmetic; the renderer supplies citations.

## Boundaries
- No orders, forecasts, trading recommendations, pricing or live data.
- No arbitrary SQL, URLs or external tools are exposed to the model. SQLite is opened read-only.
- Plain text DOM rendering and allowlisted SEC hyperlinks prevent displayed filing text from becoming script or external actions.
- No model credentials are collected. Local loopback binding by default.
- Deployment on the public Internet would require authentication, rate limits, CORS/CSRF review, observability, resource limits, and source-rights review. Not part of this prototype.
- No pgvector or hosted LLM is claimed. Start with SQLite FTS5, then add Postgres/pgvector and a versioned embedding index as a separately evaluated enhancement.
- Real model routing is an outstanding test. Evaluate on an unseen benchmark; record answer coverage, exact numeric correctness, source-link closure, retrieval relevance and abstention rate. Do not claim production accuracy from this small deterministic regression suite.

## Next release
1. Connect and benchmark a local model on the target workstation, including paraphrases and adversarial queries.
2. Introduce holdout questions and source-labelled relevance judgments; qualify model routing versus the deterministic baseline.
3. Extend sector coverage, model fiscal versus calendar period explicitly, support 10-Q only with tested grain rules, and preserve restatement/as-of history.
4. Add vectors and retrieval reranking only after lexical baseline evaluation. Public release uses synthetic fixtures or owner-approved excerpts; no corporate data.

## v0.3 decision intelligence
The peer benchmark reuses governed financial tools for four metrics, deduplicates the source register by issuer, period, metric and accession, remaps all row references, and computes comparisons using Decimal arithmetic over validated rows. Decision support remains a deterministic function of tool results, never model-invented. For comparable endpoints, compute the leading issuer and gap to runner-up in each period; do not rank incomplete peer records. Filing theme labels are explicit pattern matches to retrieved language, not inferred likelihood or impact. Suggested research queries are built from validated issuer names, governed metrics and in-scope years. The client keeps the last 12 results in session memory for reversible follow-ups, not a persistent user profile. Exported briefs contain findings, caveats, actions and original source URLs, with exact metric values.
