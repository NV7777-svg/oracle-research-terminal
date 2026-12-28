"""Rebuild the research warehouse from official SEC APIs and annual reports."""
import argparse, datetime as dt, hashlib, json, os, pathlib, re, sqlite3, time, urllib.request
from lxml import html
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parents[1]
COMPANIES = {"AAPL":"0000320193","MSFT":"0000789019","GOOGL":"0001652044"}
METRICS = {
    "revenue": ("RevenueFromContractWithCustomerExcludingAssessedTax","Revenues","SalesRevenueNet"),
    "net_income": ("NetIncomeLoss","ProfitLoss"),
    "operating_income": ("OperatingIncomeLoss",),
    "assets": ("Assets",),
    "operating_cash_flow": ("NetCashProvidedByUsedInOperatingActivities",),
    "capex": ("PaymentsToAcquirePropertyPlantAndEquipment","PaymentsToAcquireProductiveAssets"),
}
SOURCES = "https://data.sec.gov/api/xbrl/companyfacts/CIK{}.json"
SUBMISSIONS = "https://data.sec.gov/submissions/CIK{}.json"
SCHEMA = """
PRAGMA foreign_keys=ON;
CREATE TABLE companies(ticker TEXT PRIMARY KEY,cik TEXT NOT NULL,name TEXT NOT NULL);
CREATE TABLE filings(ticker TEXT NOT NULL, fiscal_year INTEGER NOT NULL, accession TEXT NOT NULL,
 report_date TEXT NOT NULL,filed TEXT NOT NULL, url TEXT NOT NULL,
 PRIMARY KEY(ticker,fiscal_year),FOREIGN KEY(ticker) REFERENCES companies(ticker));
CREATE TABLE facts(ticker TEXT NOT NULL,fiscal_year INTEGER NOT NULL,metric TEXT NOT NULL,
 value INTEGER NOT NULL,unit TEXT NOT NULL CHECK(unit='USD'), start_date TEXT,end_date TEXT NOT NULL,
 tag TEXT NOT NULL, filed TEXT NOT NULL,accession TEXT NOT NULL,source_url TEXT NOT NULL,
 PRIMARY KEY(ticker,fiscal_year,metric), FOREIGN KEY(ticker,fiscal_year) REFERENCES filings(ticker,fiscal_year));
CREATE TABLE passages(id INTEGER PRIMARY KEY,ticker TEXT NOT NULL,fiscal_year INTEGER NOT NULL,
 section TEXT NOT NULL,body TEXT NOT NULL,url TEXT NOT NULL,filed TEXT NOT NULL);
CREATE VIRTUAL TABLE passage_search USING fts5(body,content='passages',content_rowid='id', tokenize='porter unicode61');
CREATE TABLE metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
"""
def filing_url(cik, accession, document):
    return f"https://www.sec.gov/Archives/edgar/data/{int(cik)}/{accession.replace('-','')}/{document}"

def fetch(url, destination, user_agent):
    if not user_agent or "@" not in user_agent:
        raise ValueError("Set SEC_USER_AGENT to your name/organization and contact email for live downloads.")
    def permitted(target):
        p=urlsplit(target)
        return p.scheme=="https" and p.netloc in {"data.sec.gov","www.sec.gov"}
    if not permitted(url):raise ValueError("Non-SEC source URL rejected")
    class SECOnlyRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl):
            if not permitted(newurl):raise ValueError("Non-SEC redirect rejected")
            return super().redirect_request(req,fp,code,msg,headers,newurl)
    request=urllib.request.Request(url,headers={"User-Agent":user_agent,"Accept":"*/*"})
    with urllib.request.build_opener(SECOnlyRedirect()).open(request,timeout=60) as response:
        data=response.read(30_000_001)
    if len(data)>30_000_000:
        raise ValueError("Source exceeded size limit")
    destination.write_bytes(data)
    time.sleep(.3)

def annual_filings(sub, cik, cutoff, archives=()):
    result={}
    for recent in [sub["filings"]["recent"], *archives]:
      for i,form in enumerate(recent["form"]):
        report=recent["reportDate"][i]; filed=recent["filingDate"][i]
        if form!="10-K" or not report or filed>cutoff or not (2022<=int(report[:4])<=2025):
            continue
        year=int(report[:4])
        if year in result and result[year]["filed"]>=filed: continue
        accession=recent["accessionNumber"][i]
        result[year]={"accession":accession,"report":report,"filed":filed,
                      "url":filing_url(cik,accession,recent["primaryDocument"][i])}
    return result

def select_fact(facts, metric, filing):
    """Use the original annual filing's consolidated USD fact, not a later restatement or quarter."""
    for tag in METRICS[metric]:
        candidate=[]
        for item in facts.get(tag,{}).get("units",{}).get("USD",[]):
            if item.get("accn")!=filing["accession"] or item.get("form")!="10-K" or item.get("filed")!=filing["filed"] or item.get("end")!=filing["report"]: continue
            start=item.get("start")
            if metric=="assets":
                if start: continue
            else:
                if not start: continue
                days=(dt.date.fromisoformat(item["end"])-dt.date.fromisoformat(start)).days
                if not 330<=days<=400: continue
            candidate.append(item)
        if candidate:
            values={x["val"] for x in candidate}
            if len(values)!=1: raise ValueError(f"Conflicting consolidated facts: {tag} {filing['accession']}")
            item=candidate[0]
            return tag,item
    return None

def passages(path):
    root=html.parse(str(path),parser=html.HTMLParser(no_network=True))
    for element in root.xpath("//*[local-name()='script' or local-name()='style' or local-name()='table' or local-name()='hidden' or local-name()='header']"):
        if element.getparent() is not None: element.drop_tree()
    section="Annual report"
    seen=set()
    for node in root.xpath("//p | //div[not(descendant::p or descendant::div)]"):
        t=re.sub(r"\s+"," "," ".join(node.itertext())).strip()
        if not t: continue
        if len(t)<110:
            if re.search(r"\bitem\s+1a\b",t,re.I):section="Risk factors"
            elif re.search(r"\bitem\s+1\b",t,re.I):section="Business"
            elif re.search(r"\bitem\s+7\b",t,re.I):section="Management discussion"
            elif re.search(r"\bitem\s+(1b|1c|2|3|4|5|6|7a|8|9|10|11|12|13|14|15|16)\b",t,re.I):section="Other disclosure"
            continue
        if len(t)>=160 and t not in seen and not t.isdigit():
            seen.add(t)
            # Preserve intact excerpts whenever possible; bounded text for retrieval.
            for chunk in re.findall(r".{1,1800}(?:\s+|$)",t):
                chunk=chunk.strip()
                if len(chunk)>=140:yield section,chunk

def build(raw, destination, cutoff="2026-12-28"):
    tmp=destination.with_suffix(".tmp")
    tmp.unlink(missing_ok=True)
    con=sqlite3.connect(tmp)
    try:
        con.executescript(SCHEMA)
        hashes={}
        for ticker,cik in COMPANIES.items():
            fp=raw/f"{ticker}-facts.json"; sp=raw/f"{ticker}-submissions.json"
            for p in [fp,sp]: hashes[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
            f=json.loads(fp.read_text()); s=json.loads(sp.read_text())
            if int(f["cik"])!=int(cik) or int(s["cik"])!=int(cik):raise ValueError("CIK mismatch")
            con.execute("INSERT INTO companies VALUES(?,?,?)",(ticker,cik,s["name"]))
            archives=[]
            for archive in sorted(raw.glob(f"{ticker}-archive-*.json")):
                hashes[archive.name]=hashlib.sha256(archive.read_bytes()).hexdigest()
                archives.append(json.loads(archive.read_text()))
            for year,filing in annual_filings(s,cik,cutoff,archives).items():
                con.execute("INSERT INTO filings VALUES(?,?,?,?,?,?)",(ticker,year,filing["accession"],filing["report"],filing["filed"],filing["url"]))
                for metric in METRICS:
                    selected=select_fact(f["facts"]["us-gaap"],metric,filing)
                    if not selected:continue
                    tag,item=selected
                    con.execute("INSERT INTO facts VALUES(?,?,?,?,?,?,?,?,?,?,?)",(ticker,year,metric,item["val"],"USD",item.get("start"),item["end"],tag,item["filed"],item["accn"],filing["url"]))
                p=raw/f"{ticker}-{year}-10k.html"
                if p.exists():
                    hashes[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
                    con.executemany("INSERT INTO passages(ticker,fiscal_year,section,body,url,filed) VALUES(?,?,?,?,?,?)",
                        ((ticker,year,section,body,filing["url"],filing["filed"]) for section,body in passages(p)))
        con.execute("INSERT INTO passage_search(passage_search) VALUES('rebuild')")
        if con.execute("SELECT count(*) FROM facts").fetchone()[0]<30:raise ValueError("Insufficient fact coverage")
        for key,val in {"as_of":cutoff,"dataset":"SEC EDGAR annual filings; 2022–2025 fiscal year end dates; text indexed for 2025 only","source_hashes":json.dumps(hashes,sort_keys=True),"coverage":"original 10-K filings; no market prices or forecasts"}.items():
            con.execute("INSERT INTO metadata VALUES(?,?)",(key,val))
        con.commit()
        print("Facts",con.execute("SELECT count(*) FROM facts").fetchone()[0],"Passages",con.execute("SELECT count(*) FROM passages").fetchone()[0])
    except Exception:
        con.close();tmp.unlink(missing_ok=True);raise
    con.close();tmp.replace(destination)

def main():
    p=argparse.ArgumentParser();p.add_argument("--download",action="store_true");p.add_argument("--as-of",default="2026-12-28")
    args=p.parse_args();raw=ROOT/"data"/"raw";raw.mkdir(parents=True,exist_ok=True)
    if args.download:
        ua=os.environ.get("SEC_USER_AGENT","")
        for ticker,cik in COMPANIES.items():
            fetch(SOURCES.format(cik),raw/f"{ticker}-facts.json",ua)
            fetch(SUBMISSIONS.format(cik),raw/f"{ticker}-submissions.json",ua)
            s=json.loads((raw/f"{ticker}-submissions.json").read_text())
            for idx,entry in enumerate(s["filings"].get("files",[])):
                if entry["filingTo"] >= "2022-01-01" and entry["filingFrom"] <= "2026-12-28":
                    fetch("https://data.sec.gov/submissions/"+entry["name"],raw/f"{ticker}-archive-{idx}.json",ua)
            filing=annual_filings(s,cik,args.as_of).get(2025)
            if filing:fetch(filing["url"],raw/f"{ticker}-2025-10k.html",ua)
    build(raw,ROOT/"data"/"oracle.sqlite",args.as_of)
if __name__=="__main__":main()
