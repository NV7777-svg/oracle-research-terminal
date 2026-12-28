"""Check the export boundary before a public commit or Pages deployment."""
from pathlib import Path
import json,sqlite3,hashlib,re,base64
ROOT=Path(__file__).resolve().parents[1]
db=ROOT/"data/facts.sqlite"
with sqlite3.connect(f"file:{db}?mode=ro",uri=True) as c:
    assert c.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    assert c.execute("SELECT count(*) FROM facts").fetchone()[0]==72
    assert c.execute("SELECT count(*) FROM passages").fetchone()[0]==0
assert hashlib.sha256(db.read_bytes()).hexdigest()==json.loads((ROOT/"docs/public-fixture.json").read_text())["sha256"]
pages=ROOT/"public"
assert {p.name for p in pages.iterdir()}=={"index.html",".nojekyll"}
page=(pages/"index.html").read_text()
js=re.search(r"<script>(.*?)</script>",page,re.S).group(1)
assert "connect-src 'none'" in page and "'sha256-"+base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()+"'" in page
assert "/api/ask" not in js
data=json.loads(re.search(r"const replay = (.*?);\nconst previewExamples",page,re.S).group(1))
assert len(data)==41
for result in data.values():
    assert all(e["kind"]=="XBRL fact" and "excerpt" not in e for e in result["evidence"])
print("Public release boundary verified: numeric fixture, static page, 41 citation-backed replays.")
