"""Write a fresh fact-only SQLite fixture, never copy the original text index."""
import hashlib, json, sqlite3, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from oracle.ingest import SCHEMA
def build(source, destination):
    source=Path(source).resolve();destination=Path(destination).resolve()
    if source==destination or destination.exists():raise ValueError("Destination must be a new file")
    destination.parent.mkdir(parents=True,exist_ok=True)
    with sqlite3.connect(f"file:{source}?mode=ro",uri=True) as src,sqlite3.connect(destination) as dst:
        dst.executescript(SCHEMA)
        for table in ["companies","filings","facts"]:
            rows=src.execute(f"SELECT * FROM {table} ORDER BY 1,2").fetchall()
            dst.executemany(f"INSERT INTO {table} VALUES ({','.join('?' for _ in rows[0])})",rows)
        metadata=dict(src.execute("SELECT key,value FROM metadata"))
        dst.executemany("INSERT INTO metadata VALUES (?,?)",[("as_of",metadata["as_of"]),("dataset","SEC annual financial facts; FY2022–2025; no filing passages"),("coverage","public facts-only fixture"),("source_hashes",metadata["source_hashes"]),("release_scope","facts_only")])
        assert dst.execute("SELECT count(*) FROM facts").fetchone()[0]==72
        assert dst.execute("SELECT count(*) FROM passages").fetchone()[0]==0
        assert dst.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    return hashlib.sha256(destination.read_bytes()).hexdigest()
if __name__=="__main__":
    print(build(ROOT/"data/oracle.sqlite", Path(sys.argv[1])))
