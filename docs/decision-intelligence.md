# ORACLE v0.3 — From answer to decision

**Portfolio problem:** A finance or strategy analyst needs to determine which peer should be used as a benchmark and what should be investigated next. Simply showing numbers does not establish a defensible decision.

## Decision workflow

1. Select the peer benchmark or ask a supported annual research question.
2. ORACLE routes the intent to a named financial SQL tool or filing retrieval tool. The peer tool invokes four governed metrics and deduplicates facts and evidence.
3. The decision layer computes comparative gaps, endpoint changes and metric leaders, or labels matched filing themes. It references the same verified evidence IDs; it never treats correlation as causation.
4. The result explains the finding, why it matters, the decision to consider, and one or two specific follow-up queries.
5. Run the next query with one click; restore the prior result without re-running it. Export a decision memo or structured CSV for review. Unsupported or missing evidence explicitly defers the conclusion.

![Peer benchmark decision brief](screenshots/13-decision-detail.jpg)

## Example narrative (original FY2025 reports)

Apple leads revenue and defined free cash flow among the three selected issuers. Microsoft leads operating margin by 13.59 percentage points over Alphabet; Alphabet leads revenue growth by only 0.16 points over Microsoft. The implication is that growth and efficiency champions are not necessarily the same issuer. A strategy analyst should select a peer that matches the objective and validate the drivers, rather than equate one number with overall superiority.

Click **Track margin persistence** to compare the 2024 and 2025 reported fiscal periods. The lead remained with Microsoft and its gap to the next-highest selected issuer widened from 12.53 to 13.59 percentage points. That supports reviewing operating-margin persistence and then examining underlying income and growth, not a causal conclusion. The selected companies have different fiscal year ends and business mixes.

The product does not issue buy/sell recommendations or establish fair value. These are business research decisions, not investment advice.

## What the project demonstrates

| Capability | Visible evidence |
| --- | --- |
| Data engineering | SEC API ingestion, CIK-to-filing reconciliation, original annual grain, validated warehouse and repeatable source manifests |
| Analytics engineering | Governed SQL fact retrieval, derived metrics, period and issuer scope, deduplication, Decimal calculations and evidence closure |
| AI engineering | Typed tool planning with optional local Ollama, allowlist, strict scope checking, fallback and abstention; live model benchmark still pending |
| Decision intelligence | Domain-aware interpretation, measurable peer gaps, data limitations, executable next queries and traceable decision memos |
| Software engineering | FastAPI, responsive UI, local model adapter, Dockerfile, CI workflow, regression and browser checks |
| Product design | Task-first dark Redwood-inspired UI, progressive disclosure, clear navigation, mobile flow and evidence-linked actions |

## Verification

- 53 automated tests passed (36 original plus 17 decision tests).
- Peer benchmark: 12 metric observations, 15 unique source facts across six annual filings, every row and both findings' evidence IDs close to original source records.
- Verified exact peer leaders and gaps, multi-year persistence, single-result baseline limits, filing review themes, missing evidence and unsupported scope.
- Real browser: peer benchmark, financial follow-up, previous-result restoration, downloaded decision memo, citation expansion, filing themes, missing-evidence decision, stale results cleared, 390px mobile peer matrix without overflow.
- Portable preview: 7 initial examples and 46 valid precomputed queries in the reachable follow-up graph; click-through and return verified. It does not claim live AI inference.
- The original 72 observations, 1,308 text passages and source snapshot are unchanged. Live Ollama inference, unseen model evaluation, native iOS and production deployment are not yet verified.

## Recommended next priorities

1. Validate the local model with a held-out natural-language and adversarial benchmark; compare the model's routing accuracy, latency and abstention to the deterministic baseline.
2. Extend to a larger industry-specific issuer universe, 10-Q and point-in-time restatement tracking, after verifying period comparability.
3. Add sector-level segment data and operating cost drivers before claiming explanations for financial changes.
4. Add source-linked export versions and a controlled reproducible benchmark, then publish a sanitized public demonstration after approval and source-rights review.
