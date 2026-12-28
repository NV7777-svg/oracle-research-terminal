import json,re,unittest
from pathlib import Path
class PublicDemoTests(unittest.TestCase):
    def test_replay_graph_and_source_safety(self):
        src=(Path(__file__).resolve().parents[1]/"public/index.html").read_text()
        payload=json.loads(re.search(r"const replay = (.*?);\nconst previewExamples",src,re.S).group(1))
        self.assertEqual(len(payload),41)
        for question,r in payload.items():
            self.assertEqual(r["status"],"ok",question)
            ids={e["id"] for e in r["evidence"]}
            self.assertTrue(all(e["kind"]=="XBRL fact" and "excerpt" not in e for e in r["evidence"]))
            for x in r["rows"]+r["brief"]["findings"]:self.assertTrue(set(x["citations"])<=ids)
            for a in r["brief"]["actions"]:
                if a.get("question"):self.assertIn(a["question"],payload)
    def test_compact_header_and_actions(self):
        src=(Path(__file__).resolve().parents[1]/"public/index.html").read_text()
        self.assertNotIn('class="brand-product"',src)
        self.assertNotIn('class="mode-sub"',src)
        self.assertNotIn("Check whether the operating-margin gap persists across periods.",src)
        self.assertNotIn("Examine the reinvestment side of free cash flow.",src)
        self.assertIn("Not affiliated with Oracle Corporation",src)
        payload=json.loads(re.search(r"const replay = (.*?);\nconst previewExamples",src,re.S).group(1))
        actions=payload["Compare all three companies peer benchmark 2025"]["brief"]["actions"]
        self.assertEqual([a["label"] for a in actions],["Track margin persistence","Compare capital investment"])
        self.assertTrue(all(not a["why"] and a["question"] in payload for a in actions))
    def test_accessible_motion(self):
        src=(Path(__file__).resolve().parents[1]/"public/index.html").read_text()
        self.assertIn("prefers-reduced-motion:reduce",src)
        self.assertIn("Portfolio demo",src)
        self.assertIn("Precomputed",src)
if __name__=="__main__":unittest.main()
