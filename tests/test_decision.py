import unittest
from oracle.agent import run, connection
from oracle.decision import difference
from fastapi.testclient import TestClient
from oracle.app import app

with connection() as _c:
    FACTS_ONLY = bool(_c.execute("SELECT 1 FROM metadata WHERE key='release_scope' AND value='facts_only'").fetchone())

PEER="Compare all three companies peer benchmark 2025"
class DecisionTests(unittest.TestCase):
    def test_peer_benchmark(self):
        r=run(PEER)
        self.assertEqual(r["status"],"ok")
        self.assertEqual(r["kind"],"peer_review")
        self.assertEqual(len(r["rows"]),12)
        self.assertEqual(len(r["evidence"]),15)
        self.assertEqual(len({e["id"] for e in r["evidence"]}),15)
    def test_peer_leaders_and_gaps(self):
        r=run(PEER)
        rows=r["rows"]
        leaders={m:max((x for x in rows if x["metric"]==m),key=lambda x:x["value"])["ticker"] for m in ("revenue","revenue_growth","operating_margin","free_cash_flow")}
        self.assertEqual(leaders,{"revenue":"AAPL","revenue_growth":"GOOGL","operating_margin":"MSFT","free_cash_flow":"AAPL"})
        text=" ".join(x["text"] for x in r["brief"]["findings"])
        self.assertIn("Microsoft leads operating margin by 13.59 percentage points over Alphabet",text)
        self.assertIn("Alphabet leads revenue growth by 0.16 percentage points over Microsoft",text)
    def test_margins_comparison(self):
        r=run("Compare all three companies operating margin 2025")
        self.assertIn("13.65 percentage points",r["brief"]["findings"][0]["text"])
    def test_dollar_gap(self):
        r=run("Compare Apple and Microsoft revenue 2025")
        self.assertIn("$134.44 billion",r["brief"]["findings"][0]["text"])
    def test_trend_growth_pp(self):
        r=run("Alphabet revenue growth 2023 2024 2025")
        self.assertIn("6.41 percentage points",r["brief"]["findings"][0]["text"])
    def test_single_no_unsupported_ranking(self):
        r=run("Apple net margin 2025")
        self.assertIn("baseline, not a trend or peer ranking",r["brief"]["findings"][0]["text"])
    @unittest.skipIf(FACTS_ONLY, "Full filing text requires local SEC ingestion")
    def test_filing_themes_match_excerpts(self):
        r=run("Microsoft cybersecurity risks 2025")
        self.assertTrue(r["brief"]["findings"])
        self.assertIn("Regulatory and compliance exposure",[x["text"] for x in r["brief"]["findings"]])
        self.assertIn("not proof",r["brief"]["implication"])
    def test_no_evidence_defers(self):
        r=run("Apple cybersecurity risks 2022")
        self.assertEqual(r["status"],"insufficient_evidence")
        self.assertIn("Defer",r["brief"]["decision"])
        self.assertFalse(r["brief"]["actions"])
    def test_unsupported_peer_year(self):
        self.assertEqual(run("Compare all three companies peer benchmark 2022")["status"],"unsupported")
    def test_peer_requires_two_companies(self):
        self.assertEqual(run("Apple peer benchmark 2025")["status"],"unsupported")
    def test_citation_closure_all_briefs(self):
        for q in [PEER,"Compare all three companies operating margin 2025","Alphabet revenue growth 2023 2024 2025","Microsoft cybersecurity risks 2025","Apple net margin 2025"]:
            if FACTS_ONLY and "cybersecurity" in q:continue
            r=run(q);ids={e["id"] for e in r["evidence"]}
            self.assertTrue(r["brief"]["findings"])
            for f in r["brief"]["findings"]:self.assertTrue(set(f["citations"])<=ids,(q,f))
            for row in r["rows"]:self.assertTrue(set(row["citations"])<=ids)
    def test_followups_are_supported(self):
        for q in [PEER,"Apple operating margin 2025","Apple revenue growth 2023","Microsoft cybersecurity risks 2025","Compare Apple and Microsoft revenue 2025"]:
            if FACTS_ONLY and "cybersecurity" in q:continue
            for action in run(q)["brief"]["actions"]:
                if action["question"]:
                    self.assertEqual(run(action["question"])["status"],"ok",(q,action))
    def test_partial_comparison_does_not_overclaim(self):
        r=run("Apple revenue growth 2022 2023")
        self.assertEqual(r["status"],"partial")
        self.assertIn("Resolve missing evidence",r["brief"]["decision"])
    def test_api_peer_benchmark(self):
        c=TestClient(app,base_url="http://localhost")
        r=c.post("/api/ask",json={"question":PEER}).json()
        self.assertEqual(r["kind"],"peer_review")
        self.assertTrue(r["brief"]["decision"])
    def test_fiscal_dates_not_calendar(self):
        r=run(PEER)
        self.assertEqual(len({x["end_date"] for x in r["rows"]}),3)
        self.assertIn("Fiscal periods",r["brief"]["implication"])
    def test_peer_margin_persistence(self):
        r=run("Compare all three companies operating margin 2024 2025")
        f=r["brief"]["findings"][0]
        self.assertIn("Microsoft led",f["text"])
        self.assertIn("12.53 percentage points to 13.59 percentage points",f["text"])
        self.assertTrue(set(f["citations"])<={e["id"] for e in r["evidence"]})
    def test_signed_difference(self):
        self.assertEqual(difference(-20,10,"percent"),"30.00 percentage points")
if __name__=="__main__":unittest.main()
