"""Build the local, explicitly labeled offline preview from verified research responses."""
from pathlib import Path
import json,sys,base64,argparse,hashlib
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from oracle.agent import run
examples=[
 ("Peer benchmark","Compare all three companies peer benchmark 2025"),
 ("Revenue","Compare Apple and Microsoft revenue in 2025"),
 ("Operating margin","Compare all three companies operating margin in 2025"),
 ("Growth","Alphabet revenue growth 2023 2024 2025"),
 ("Cash flow","Compare Apple and Microsoft free cash flow 2025"),
 ("Revenue trend","Apple revenue trend"),
 ("Filing risks","Microsoft cybersecurity risks in 2025"),
]
def build(public=False, output=None):
    web=ROOT/"web"
    page=(web/"index.html").read_text()
    css=(web/"styles.css").read_text()
    js=(web/"app.js").read_text()
    icon=base64.b64encode((web/"mark.svg").read_bytes()).decode()
    selected=examples[:-1] if public else examples
    results={q:run(q) for _,q in selected}
    assert all(r["status"]=="ok" for r in results.values())
    # Replay all reachable bounded, governed follow-up queries so the portable
    # demo can show real decision chains without pretending to run an API.
    queue=list(results)
    while queue:
        q=queue.pop(0)
        for action in (results[q].get("brief") or {}).get("actions",[]):
            follow=action.get("question")
            if follow and follow not in results:
                if len(results)>180:raise RuntimeError("Unexpected preview action graph expansion")
                results[follow]=run(follow)
                queue.append(follow)
    if public:
        assert all(e["kind"]=="XBRL fact" for r in results.values() for e in r["evidence"]), "Filing text must not enter public demo"
    # Preserve source truth and avoid creating misleading live AI behavior.
    page=page.replace('href="mark.svg"','href="data:image/svg+xml;base64,'+icon+'"')
    page=page.replace('<link rel="stylesheet" href="styles.css">','<style>'+css+'</style>')
    page=page.replace('<script defer src="app.js"></script>','')
    page=page.replace('Connecting…','Portfolio demo' if public else 'Offline preview')
    if public:
        page=page.replace('<span class="coverage">Filing text: <span id="filing-coverage">FY2025</span></span>','')
    page=page.replace('Compare annual financials or investigate company disclosures using original SEC filings.','Compare revenue, growth, profitability and cash flow.')
    page=page.replace('Ask a research question','Choose a research example')
    page=page.replace('Include an issuer, annual metric or filing topic, and fiscal year.','Precomputed examples and follow-up questions. New questions require the local app.')
    js=js[:js.index('function initializeLive()')]
    if public:js=js.replace(",\n ['Filing risks','Microsoft cybersecurity risks in 2025']",'')
    data=json.dumps(results,ensure_ascii=False).replace('<','\\u003c')
    list_json=json.dumps(selected,ensure_ascii=False)
    js+=f'\nconst replay = {data};\nconst previewExamples = {list_json};\n'
    js+="""
$('ask').addEventListener('submit',ev=>{ev.preventDefault();submitQuery(q=>Promise.resolve(Object.hasOwn(replay,q)?replay[q]:null),true);});
loadStarters(previewExamples);
populateCompanies([{ticker:'AAPL',name:'Apple Inc.'},{ticker:'MSFT',name:'Microsoft Corp.'},{ticker:'GOOGL',name:'Alphabet Inc.'}]);
$('question').value=previewExamples[0][1];
$('ask').requestSubmit();
"""
    digest=base64.b64encode(hashlib.sha256(js.encode("utf-8")).digest()).decode()
    policy="default-src 'none'; script-src 'sha256-"+digest+"'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"
    page=page.replace('<meta charset="UTF-8">','<meta charset="UTF-8">\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    page=page.replace('</body>','<script>'+js+'</script></body>')
    (Path(output) if output else ROOT/"ORACLE_Preview.html").write_text(page)
    return len(selected),len(results)
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--public",action="store_true");parser.add_argument("--output");args=parser.parse_args();roots,total=build(args.public,args.output);print(f"Built {roots} starting examples and {total} total verified replay queries.")
