import base64,hashlib,re,unittest
from pathlib import Path
from fastapi.testclient import TestClient
from oracle.app import app
from oracle.agent import ollama_plan, Unsupported
class SecurityTests(unittest.TestCase):
    def setUp(self):self.c=TestClient(app,base_url="http://localhost")
    def test_untrusted_host(self):self.assertEqual(self.c.get("/api/health",headers={"Host":"evil.invalid"}).status_code,400)
    def test_cross_origin(self):self.assertEqual(self.c.post("/api/ask",json={"question":"Apple revenue 2025"},headers={"Origin":"https://evil.invalid"}).status_code,403)
    def test_wrong_content_type(self):self.assertEqual(self.c.post("/api/ask",content="Apple revenue 2025").status_code,415)
    def test_large_body(self):self.assertEqual(self.c.post("/api/ask",json={"question":"x"*9000}).status_code,413)
    def test_headers(self):
        r=self.c.get("/")
        self.assertIn("frame-ancestors 'none'",r.headers["content-security-policy"])
        self.assertEqual(r.headers["x-content-type-options"],"nosniff")
    def test_cloud_model_rejects(self):
        for name in ["gpt-oss:cloud","gpt-oss:120b-cloud"]:
            with self.assertRaises(Unsupported):ollama_plan("Apple revenue 2025",name)
    def test_replay_script_hash(self):
        page=(Path(__file__).resolve().parents[1]/"public/index.html").read_text()
        js=re.search(r"<script>(.*?)</script>",page,re.S).group(1)
        digest=base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()
        self.assertIn("'sha256-"+digest+"'",page)
        self.assertIn("connect-src 'none'",page)
        self.assertNotIn('<script src=',page)
if __name__=="__main__":unittest.main()
