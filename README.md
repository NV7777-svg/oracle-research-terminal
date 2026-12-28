# ORACLE | Financial research terminal

An independent data and AI engineering portfolio project by Vince Nguyen. A governed decision-support application that retrieves SEC EDGAR facts, calculates financial metrics and presents evidence-backed comparisons, caveats and research actions. Redwood-inspired design; not affiliated with Oracle Corporation. Not investment advice.

![ORACLE project cover, using a verified FY2025 financial comparison](docs/images/cover.webp)

## Browser demo

[Launch the GitHub Pages demo](https://nv7777-svg.github.io/oracle-research-terminal/) or open [public/index.html](public/index.html) locally. The public version runs entirely in the browser: six starting examples, 41 verified precomputed research paths, animated peer benchmarks, source-linked decision briefs, CSV and Markdown export. This is a replay of the Python decision engine, **not a live AI service**.

## Local application

Python 3.12 and SQLite FTS5 are required.

```bash
python -m venv .venv
# Activate the virtual environment, then:
python -m pip install -r requirements.lock.txt
python -m uvicorn oracle.app:app --host 127.0.0.1 --port 8000
```

Visit http://127.0.0.1:8000. The included fresh, facts-only SQLite fixture contains 72 numeric financial facts from 12 original 10-Ks across Apple, Microsoft and Alphabet for FY2022–2025. Financial questions, peer benchmarking, exact arithmetic, decision briefs and source citations run locally. Filing-text retrieval needs a local corpus; raw filings and text passages are deliberately not redistributed.

Optional local model: install an Ollama model separately, start Ollama, and set `ORACLE_OLLAMA_MODEL` to the installed model name. The model selects a constrained research plan only; it cannot generate financial values, execute arbitrary SQL or invent sources. Deterministic fallback is implemented. Mocked model paths are tested; live inference is pending.

### Docker (local only)

The container uses the facts-only fixture and the pinned Linux dependency closure. Publish the port on loopback only:

```bash
docker build -t oracle-terminal .
docker run --rm -p 127.0.0.1:8000:8000 oracle-terminal
```

## Sources and reproducibility

[SEC EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces). Data reflects original annual filing dates, not later restatements. Issuer fiscal year-end dates differ; derived FCF means operating cash flow less capital expenditure. No price data, forecasts or investment recommendations.

To restore the full private research corpus from SEC directly, set SEC_USER_AGENT to your own name/organization and contact email (never commit it) and run:

```bash
python -m oracle.ingest --download --as-of 2026-12-28
```

The ETL stores raw inputs under gitignored data/raw, validates facts against original filing accession and date, and rebuilds SQLite transactionally. The original full source manifest records the private ingestion provenance; this release's fixture is a fresh facts-only database, not that full database. The downloaded working index is data/oracle.sqlite and gitignored. The public fixture is data/facts.sqlite, so the working corpus never replaces the tracked fixture.

## Architecture

```mermaid
flowchart LR
 SEC["SEC EDGAR"] --> ETL["Python ETL"]
 ETL --> SQL[("SQLite / FTS5")]
 Question --> Planner["Rules / optional local model"]
 Planner --> Guard["Scoped plan validation"]
 Guard --> Tools["Read-only SQL / retrieval"]
 SQL --> Tools
 Tools --> Evidence["Exact arithmetic and citations"]
 Evidence --> Brief["Decision brief and next actions"]
 Brief --> API["FastAPI browser UI"]
 Brief --> Static["Precomputed static replay"]
```

See [architecture](docs/architecture.md), [decision intelligence](docs/decision-intelligence.md), [SEC source manifest](docs/source-manifest.json), and [example memo](docs/example-decision-brief.md).

## Test and release

```bash
python -m unittest discover -s tests -v
node --check web/app.js
node --test tests/demo-ui.test.cjs
python scripts/verify_release.py
python scripts/build_preview.py --public --output public/index.html
```

The private snapshot passes 63 tests; the public fixture passes 60 with three intentional filing-text skips. All 41 public replay paths and the mobile controls pass Node DOM behavior tests. The mobile peer comparison was verified at a phone-width Chrome viewport. Local model inference, native iOS Safari, and Docker runtime remain unverified.

GitHub Pages uses the included GitHub Actions workflow to publish only the public directory after verification. The FastAPI application is not hosted by GitHub Pages. No secrets or service credentials are needed. To keep downloaded text from publication, keep data/oracle.sqlite and data/raw ignored; the fixture data/facts.sqlite is the clean read-only fallback.

[Release security and dependency checks](docs/security.md)

[Design review and brand-use references](docs/design-review.md)
