'use strict';
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const labels = { revenue:'Revenue', net_income:'Net income', operating_income:'Operating income', assets:'Total assets', operating_cash_flow:'Operating cash flow', capex:'Capital expenditure', net_margin:'Net margin', operating_margin:'Operating margin', free_cash_flow:'Free cash flow', revenue_growth:'Revenue growth' };
const names = {AAPL:'Apple', MSFT:'Microsoft', GOOGL:'Alphabet'};
const examples = [
 ['Peer benchmark','Compare all three companies peer benchmark 2025'],
 ['Revenue','Compare Apple and Microsoft revenue in 2025'],
 ['Operating margin','Compare all three companies operating margin in 2025'],
 ['Growth','Alphabet revenue growth 2023 2024 2025'],
 ['Cash flow','Compare Apple and Microsoft free cash flow 2025'],
 ['Revenue trend','Apple revenue trend'],
 ['Filing risks','Microsoft cybersecurity risks in 2025']
];
const shortMoney = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(n);
const exactMoney = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const value = r => r.unit === 'percent' ? r.value.toFixed(2)+'%' : shortMoney(r.value);
const date = s => new Intl.DateTimeFormat('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
const stateLabels = {ok:'Verified',partial:'Partial coverage',insufficient_evidence:'No evidence',unsupported:'Unsupported request'};
let lastKey = '', lastResultKey = '', lastRows = [], busy = false, currentResult=null, currentQuestion='', priorResults=[];
function safeLink(url) {
  try { const p = new URL(url); if (p.protocol === 'https:' && p.hostname === 'www.sec.gov' && p.pathname.startsWith('/Archives/edgar/data/')) return p.href; }
  catch {} return null;
}
function loadStarters(list=examples) {
  $('starters').replaceChildren();
  const select=$('mobile-examples');select.replaceChildren(el('option','Choose a research example'));select.options[0].value='';
  select.onchange=()=>{if(select.value){$('question').value=select.value;$('ask').requestSubmit();}};
  for (const [label,q] of list) {
    const b=el('button',label,'starter'); b.type='button'; b.title=q; b.setAttribute('aria-pressed','false');
    b.dataset.question=q;
    b.addEventListener('click',()=>{ $('question').value=q; $('ask').requestSubmit(); });
    $('starters').append(b);
    const option=el('option',label);option.value=q;select.append(option);
  }
}
function highlightStarter(q) { for(const b of $('starters').children) b.setAttribute('aria-pressed',String(b.dataset.question===q));const select=$('mobile-examples');select.value=[...select.options].some(o=>o.value===q)?q:''; }
function issuerMark(ticker) {
  const mark=el('span',ticker,'issuer-mark');
  mark.dataset.issuer=ticker;
  mark.setAttribute('aria-hidden','true');
  return mark;
}
function populateCompanies(companies) {
  $('companies').replaceChildren();
  for (const c of companies) {
    const row=el('div',undefined,'issuer');
    row.append(issuerMark(c.ticker),el('span',names[c.ticker]||c.name)); $('companies').append(row);
  }
}
function showSources(){
  const source=$('source-section');
  if(source.hidden)return;
  source.open=true;
  $('source-title').focus({preventScroll:true});
  source.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}
$('source-jump').addEventListener('click',showSources);
function renderBrief(brief) {
  $('decision-brief').hidden=!brief;
  $('brief-findings').replaceChildren(); $('brief-actions').replaceChildren();
  if(!brief)return;
  for(const finding of brief.findings||[]) {
    const li=el('li'), text=el('span',finding.text,'brief-finding');
    li.append(text);
    $('brief-findings').append(li);
  }
  $('brief-findings').hidden=!(brief.findings||[]).length;$('brief-title').textContent=brief.findings?.length?'Key findings':'Research status';
  $('brief-implication').textContent=brief.implication||'';
  $('brief-decision').textContent=brief.decision||'';
  $('brief-action-box').hidden=!(brief.actions||[]).length;
  for(const action of brief.actions||[]) {
    const row=el('div',undefined,'brief-action');
    if(action.question) {
      const button=el('button',action.label,'research-action');button.type='button';
      button.addEventListener('click',()=>{ $('question').value=action.question; $('ask').requestSubmit(); });
      row.append(button);
    } else {
      const button=el('button',action.label,'research-action');button.type='button';button.addEventListener('click',showSources);row.append(button);
    }
    if(action.why)row.append(el('p',action.why)); $('brief-actions').append(row);
  }
}
const peerMetrics=['revenue','revenue_growth','operating_margin','free_cash_flow'];
// A metric-first table on narrow screens keeps all peer values in one view.
function renderMobilePeer(r,tickers,leaders){
  const compact=el('div',undefined,'peer-mobile-matrix');
  compact.append(el('p','Tap a metric to compare; tap a company for details.','peer-mobile-hint'));
  const table=el('table',undefined,'peer-comparison-table');
  table.setAttribute('aria-label','Peer comparison by metric');
  const columns=el('colgroup');const metricColumn=el('col');metricColumn.className='peer-metric-column';columns.append(metricColumn);
  tickers.forEach(()=>columns.append(el('col')));table.append(columns);
  const thead=el('thead'),head=el('tr'),first=el('th','Metric');first.setAttribute('scope','col');head.append(first);
  const metrics=new Map(),companies=new Map();
  const displayLabels={revenue:'Revenue',revenue_growth:'Growth',operating_margin:'Op. margin',free_cash_flow:'Free cash flow'};
  const panel=el('section',undefined,'peer-mobile-detail');panel.setAttribute('aria-label','Selected comparison or company details');
  let selectedMetric='operating_margin',activeMetric=null,activeCompany=null;
  const get=(ticker,metric)=>r.rows.find(x=>x.ticker===ticker&&x.metric===metric);
  function updateControls(metric,ticker){
    for(const [key,button] of metrics)button.setAttribute('aria-pressed',String(key===metric));
    for(const [key,button] of companies)button.setAttribute('aria-pressed',String(key===ticker));
  }
  function showMetric(metric){
    if(activeMetric===metric&&activeCompany===null)return;
    selectedMetric=metric;activeMetric=metric;activeCompany=null;updateControls(metric,null);panel.replaceChildren();
    panel.append(el('h4',labels[metric],'peer-detail-heading'));
    const available=tickers.map(t=>get(t,metric)).filter(Boolean);
    const max=Math.max(0,...available.map(x=>x.value)),min=Math.min(0,...available.map(x=>x.value)),span=max-min||1,zero=(0-min)/span*100;
    const chart=el('div',undefined,'peer-detail-chart');chart.setAttribute('aria-label',labels[metric]+' comparison');
    for(const ticker of tickers){
      const row=el('div',undefined,'peer-detail-row'),d=get(ticker,metric);
      row.append(el('span',names[ticker]||ticker,'peer-detail-name'));
      if(d){
        const track=el('div',undefined,'peer-detail-track');track.setAttribute('aria-hidden','true');
        const pos=(d.value-min)/span*100;
        const bar=el('span',undefined,'peer-detail-bar'+(d.value===leaders[metric]?' leading':''));
        bar.style.left=Math.min(pos,zero)+'%';bar.style.width=Math.abs(pos-zero)+'%';
        if(d.value<0)bar.style.transformOrigin='right center';
        track.append(bar);
        if(min<0&&max>0){const baseline=el('span',undefined,'peer-detail-zero');baseline.style.left=zero+'%';track.append(baseline);}
        const val=el('strong',value(d));if(d.value===leaders[metric]){val.setAttribute('aria-label',value(d)+', highest reported value');val.className='peer-detail-leader';}
        row.append(track,val);
      }else row.append(el('span','Not available','muted'));
      chart.append(row);
    }
    panel.append(chart);
  }
  function showCompany(ticker){
    if(activeCompany===ticker)return;
    activeMetric=null;activeCompany=ticker;updateControls(null,ticker);panel.replaceChildren();
    const first=r.rows.find(x=>x.ticker===ticker),heading=el('div',undefined,'peer-company-detail-title');
    heading.append(el('h4',names[ticker]||ticker),el('span','FY'+first.fiscal_year+' ended '+date(first.end_date),'muted'));
    const back=el('button','Compare '+labels[selectedMetric].toLowerCase(),'peer-return');back.type='button';back.addEventListener('click',()=>showMetric(selectedMetric));heading.append(back);
    panel.append(heading);
    const detail=el('dl',undefined,'peer-company-facts');
    for(const metric of peerMetrics){
      const row=el('div'),d=get(ticker,metric);
      row.append(el('dt',labels[metric]),el('dd',d?(d.unit==='percent'?d.value.toFixed(2)+'%':exactMoney(d.value)):'Not available'));detail.append(row);
    }
    panel.append(detail);
  }
  for(const ticker of tickers){
    const cell=el('th');cell.setAttribute('scope','col');const button=el('button',undefined,'peer-company-control');button.type='button';button.dataset.company=ticker;button.setAttribute('aria-label','View '+(names[ticker]||ticker)+' details');button.setAttribute('aria-pressed','false');
    button.append(el('span',names[ticker]||ticker,'peer-company-name'),el('small',ticker,'peer-company-ticker'));button.addEventListener('click',()=>showCompany(ticker));companies.set(ticker,button);cell.append(button);head.append(cell);
  }
  thead.append(head);table.append(thead);const tbody=el('tbody');
  for(const metric of peerMetrics){
    const tr=el('tr'),cell=el('th');cell.setAttribute('scope','row');const button=el('button',displayLabels[metric],'peer-metric-control');button.type='button';button.dataset.metric=metric;button.setAttribute('aria-label','Compare '+labels[metric].toLowerCase());button.setAttribute('aria-pressed','false');button.addEventListener('click',()=>showMetric(metric));cell.append(button);metrics.set(metric,button);tr.append(cell);
    for(const ticker of tickers){
      const d=get(ticker,metric),td=el('td');
      if(d){
        const v=el('span',value(d),'peer-mobile-value');
        if(d.value===leaders[metric]){v.className+=' peer-mobile-leader';v.setAttribute('aria-label',value(d)+', highest reported value');}
        td.append(v);
      }else td.append(el('span','—','muted'));
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody);compact.append(table);
  compact.append(el('p','Red rule = highest reported value. Fiscal years ended: '+tickers.map(t=>{const row=r.rows.find(x=>x.ticker===t);return t+' '+date(row.end_date)}).join('; ')+'.','peer-period-note'));
  compact.append(panel);showMetric(selectedMetric);return compact;
}
function renderPeer(r){
  $('financial').hidden=false;$('financial').classList.add('peer-view');$('chart').replaceChildren();$('chart').classList.remove('animate');
  const table=el('div',undefined,'peer-matrix');table.setAttribute('role','table');table.setAttribute('aria-label','Peer benchmark metrics');
  const header=el('div',undefined,'peer-header');header.setAttribute('role','row');
  for(const title of ['Company','Revenue','Revenue growth','Operating margin','Free cash flow']){const cell=el('div',title);cell.setAttribute('role','columnheader');header.append(cell);}table.append(header);
  const tickers=[...new Set(r.rows.map(row=>row.ticker))];
  const leaders={};
  for(const metric of peerMetrics){const rows=r.rows.filter(x=>x.metric===metric);if(rows.length===tickers.length)leaders[metric]=Math.max(...rows.map(x=>x.value));}
  for(const t of tickers){
    const row=el('div',undefined,'peer-row');row.setAttribute('role','row');
    const first=r.rows.find(x=>x.ticker===t),issuer=el('div',undefined,'peer-issuer');issuer.setAttribute('role','rowheader');const identity=el('div',undefined,'issuer-identity');identity.append(issuerMark(t),el('span',names[t]||t));issuer.append(identity,el('small',date(first.end_date)));row.append(issuer);
    for(const metric of peerMetrics){
      const d=r.rows.find(x=>x.ticker===t&&x.metric===metric),cell=el('div',undefined,'peer-cell');
      cell.setAttribute('role','cell'); cell.append(el('span',labels[metric]||metric,'peer-mobile-label'));
      if(d){
        const v=el('strong',value(d),'peer-value');if(d.value===leaders[metric]){v.classList.add('peer-leader');v.setAttribute('aria-label',value(d)+', highest reported value');}
        cell.append(v);
        const values=r.rows.filter(x=>x.metric===metric).map(x=>x.value);
        if(values.every(n=>n>=0)&&Math.max(...values)>0){const track=el('div',undefined,'peer-track');track.setAttribute('aria-hidden','true');const bar=el('span',undefined,'peer-bar'+(d.value===leaders[metric]?' leading':''));bar.style.setProperty('--fraction',String(d.value/Math.max(...values)));track.append(bar);cell.append(track);}

      }else cell.append(el('span','Not available','muted'));
      row.append(cell);
    }table.append(row);
  }
  $('chart').append(table,renderMobilePeer(r,tickers,leaders));$('formula').textContent='Basis: '+r.formula;$('formula').hidden=false;
}
function renderFinancial(r) {
  const rows=r.rows, isSingle=rows.length===1;
  const key=JSON.stringify(rows.map(x=>[x.ticker,x.fiscal_year,x.metric,x.value]));
  $('financial').hidden=false; $('financial').classList.remove('peer-view');$('chart').replaceChildren();
  $('chart').classList.toggle('animate',key!==lastKey && !isSingle);
  lastKey=key;
  const allSameYear=new Set(rows.map(x=>x.fiscal_year)).size===1;
  const best=Math.max(...rows.map(x=>x.value));
  const min=Math.min(0,...rows.map(x=>x.value)),max=Math.max(0,...rows.map(x=>x.value));
  const range=max-min || 1;
  const zero=(0-min)/range*100;
  for(const row of rows) {
    const item=el('div',undefined,'metric-row'+(isSingle?' single':'')+(allSameYear&&rows.length>1&&row.value===best?' leader':''));
    const label=el('div',undefined,'metric-name'),identity=el('div',undefined,'issuer-identity');identity.append(issuerMark(row.ticker),el('span',(names[row.ticker]||row.ticker)+' - FY'+row.fiscal_year));label.append(identity,el('span','Ended '+date(row.end_date),'metric-date'));item.append(label);
    if(!isSingle) {
      const track=el('div',undefined,'bar-track'); track.setAttribute('aria-hidden','true');
      const bar=el('div',undefined,'bar'+(row.value<0?' negative':''));
      const pos=(row.value-min)/range*100;
      bar.style.left=Math.min(pos,zero)+'%';bar.style.width=Math.abs(pos-zero)+'%';
      track.append(bar);
      if(min<0&&max>0) {const base=el('span');base.style.cssText='position:absolute;top:0;bottom:0;width:1px;background:#f0ddd2;left:'+zero+'%';track.append(base);}
      item.append(track);
    }
    item.append(el('div',value(row),'metric-val'));
    $('chart').append(item);
  }
  const formula=r.formula==='Reported consolidated USD fact'?'Reported consolidated USD values.':r.formula;
  $('formula').textContent=formula ? 'Basis: '+formula : '';
  $('formula').hidden=!formula;
}
function renderEvidence(items) {
  const groups=new Map();
  for(const e of items) {
    const key=[e.ticker,e.fiscal_year,e.url].join('|');
    if(!groups.has(key))groups.set(key,{meta:e,items:[]});
    groups.get(key).items.push(e);
  }
  const count=groups.size;
  $('count').textContent=count+' '+(count===1?'filing':'filings')+' - '+items.length+' '+(items.every(e=>e.kind==='XBRL fact')?(items.length===1?'fact':'facts'):(items.length===1?'excerpt':'excerpts'));
  $('evidence').replaceChildren();
  for (const {meta,items:entries} of groups.values()) {
    const section=el('article',undefined,'source-group');
    const head=el('div',undefined,'source-group-head'), left=el('div');
    const label=el('div',undefined,'issuer-identity');label.append(issuerMark(meta.ticker),el('h4',(names[meta.ticker]||meta.ticker)+' - FY'+meta.fiscal_year));left.append(label,el('small','Filed '+date(meta.filed)));head.append(left);
    const url=safeLink(meta.url);
    if(url){const a=el('a','Open SEC 10-K');a.href=url;a.target='_blank';a.rel='noopener noreferrer';head.append(a);}
    section.append(head);
    const technical=el('details');technical.append(el('summary','Technical source details'));
    const techList=el('ul',undefined,'source-meta');
    let hasFacts=false;
    for(const e of entries) {
      if(e.kind==='XBRL fact') {
        hasFacts=true;
        const fact=el('div',undefined,'source-row');fact.id='source-'+e.id;
        fact.append(el('span',e.id,'source-key'),el('span',labels[e.metric]||e.metric),el('span',exactMoney(e.value),'source-val'));section.append(fact);
        techList.append(el('li',e.id+' - '+e.tag+' | '+(e.start_date?e.start_date+' to ':'')+e.end_date+' | '+e.accession));
      } else {
        const passage=el('div',undefined,'filing-passage');passage.id='source-'+e.id;
        passage.append(el('small',e.id+' - '+e.section),el('p',e.excerpt));section.append(passage);
      }
    }
    if(hasFacts){technical.append(techList);section.append(technical);}
    $('evidence').append(section);
  }
  $('source-section').hidden=!items.length;
}
function renderSourceMapping(r) {
  const items=$('source-map');items.replaceChildren();$('source-mapping').open=false;
  const reference=(ids)=>{
    const holder=el('span',undefined,'reference-ids');
    for(const id of ids||[]){
      const link=el('a',id);link.href='#source-'+id;
      link.addEventListener('click',()=>{const target=$('source-'+id);if(target){target.tabIndex=-1;target.focus({preventScroll:true});}});
      holder.append(link);
    }
    return holder;
  };
  for(const row of r.rows||[]){
    const item=el('li');item.append(el('span',(names[row.ticker]||row.ticker)+' FY'+row.fiscal_year+' - '+(labels[row.metric]||row.metric)),reference(row.citations));items.append(item);
  }
  for(const [i,f] of (r.brief?.findings||[]).entries()){
    if(!f.citations?.length)continue;
    const item=el('li');item.append(el('span','Finding '+(i+1)),reference(f.citations));items.append(item);
  }
  $('source-mapping').hidden=!items.children.length;
}
function render(r) {
  const resultKey=JSON.stringify([r.kind,r.status,(r.rows||[]).map(x=>[x.ticker,x.fiscal_year,x.metric,x.value]),(r.evidence||[]).map(x=>x.accession+':'+x.id),r.answer]);
  const changed=resultKey!==lastResultKey;lastResultKey=resultKey;
  $('results').classList.remove('result-enter');
  $('welcome').hidden=true; $('results').hidden=false; $('resultstatus').textContent=stateLabels[r.status]||r.status; $('resultstatus').dataset.state=r.status;
  $('answer').hidden=true; $('financial').hidden=true; $('source-section').hidden=true; $('trace').replaceChildren(); $('trace-panel').open=false;
  $('gaps').textContent=r.gaps?.length?'Coverage: '+r.gaps.join(' - '):''; $('gaps').hidden=!r.gaps?.length;
  const rows=r.rows||[], docs=r.evidence||[];lastRows=rows;
  $('resultstatus').hidden=!(rows.length||docs.length);
  $('export').hidden=!rows.length;$('export-brief').hidden=!r.brief;$('source-jump').hidden=!docs.length;
  $('result-title').textContent=r.kind==='peer_review'?'Peer benchmark':rows.length?(labels[rows[0].metric]||'Financial comparison'):docs.length?'Filing evidence':stateLabels[r.status]||'Result';
  const yrs=[...new Set(rows.map(x=>x.fiscal_year))].sort((a,b)=>a-b);
  $('result-kicker').textContent=rows.length?(yrs.length===1?'Fiscal year '+yrs[0]:'Fiscal years '+yrs[0]+'–'+yrs.at(-1)):docs.length?'Original annual report passages':'';
  renderBrief(r.brief);
  $('previous').hidden=!priorResults.length;
  if(rows.length){$('financial-title').textContent=r.kind==='peer_review'?'Financial comparison':'Values by issuer and period';$('financial-caption').textContent=r.kind==='peer_review'?'Bars show each value relative to the largest in its column.':'Reported fiscal-year values';if(r.kind==='peer_review')renderPeer(r);else renderFinancial(r);}
  else { $('chart').replaceChildren(); if(!docs.length&&!r.brief){$('answer').textContent=r.answer;$('answer').hidden=false;} }
  renderEvidence(docs);renderSourceMapping(r);$('source-section').open=!rows.length&&docs.length>0;
  for(const t of r.trace||[]) {
    const li=el('li');
    li.append(el('strong',t.step[0].toUpperCase()+t.step.slice(1)+': '),document.createTextNode(t.detail));
    if(t.plan)li.append(el('div',JSON.stringify(t.plan),'source-meta'));
    $('trace').append(li);
  }
  $('trace-panel').hidden=!(r.trace||[]).length;
  if(changed){void $('results').offsetWidth;$('results').classList.add('result-enter');}
}
function closeResults(msg) {
  $('results').hidden=true; $('welcome').hidden=false;
  $('status').dataset.state='error'; $('status').textContent=msg;
}
function downloadText(data,filename,type) {
  const url=URL.createObjectURL(new Blob([data],{type}));const a=el('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
$('export-brief').addEventListener('click',()=>{
  const r=currentResult;if(!r?.brief)return;
  const b=r.brief;
  const refs=e=>(e||[]).map(id=>'['+id+']').join(' ');
  const lines=['# ORACLE decision brief','','Research question: '+currentQuestion,'','Historical SEC filing snapshot. Not investment advice.','','## Findings'];
  for(const f of b.findings||[])lines.push('- '+f.text+' '+refs(f.citations));
  lines.push('','## Why it matters',b.implication,'','## Decision',b.decision,'','## Next research actions');
  for(const a of b.actions||[])lines.push('- '+a.label+(a.why?': '+a.why:'')+(a.question?' — Query: '+a.question:''));
  if(r.rows?.length){
    lines.push('','## Verified comparison','','| Issuer | Fiscal year end | Metric | Exact value | Sources |','| --- | --- | --- | ---: | --- |');
    for(const row of r.rows)lines.push('| '+row.ticker+' | '+row.end_date+' | '+(labels[row.metric]||row.metric)+' | '+row.value+' '+row.unit+' | '+refs(row.citations)+' |');
    if(r.formula)lines.push('','Basis: '+r.formula);
  }
  if(r.gaps?.length)lines.push('','## Evidence gaps',...r.gaps.map(g=>'- '+g));
  lines.push('','## Source register');
  for(const e of r.evidence||[])lines.push('- ['+e.id+'] '+e.ticker+' FY'+e.fiscal_year+' - '+(e.kind==='XBRL fact'?(labels[e.metric]||e.metric)+': '+exactMoney(e.value):e.section)+'; filed '+e.filed+'. '+safeLink(e.url));
  downloadText(lines.join('\n'),'oracle-decision-brief.md','text/markdown;charset=utf-8');
});
$('previous').addEventListener('click',()=>{if(busy||!priorResults.length)return;const prev=priorResults.pop();currentQuestion=prev.question;currentResult=prev.result;$('question').value=prev.question;highlightStarter(prev.question);render(prev.result);$('status').dataset.state='complete';$('status').textContent='Previous result restored.';});
$('export').addEventListener('click',()=>{
  const cols=['ticker','fiscal_year','end_date','metric','value','unit','citations'];
  const quoted=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const csv=[cols.join(','),...lastRows.map(r=>cols.map(k=>quoted(Array.isArray(r[k])?r[k].join(';'):r[k])).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=url;a.download='oracle-research.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
});
async function submitQuery(resolveQuestion, offline=false) {
  const q=$('question').value.trim(); if(!q||busy)return;
  busy=true; $('ask').setAttribute('aria-busy','true');
  $('submit').disabled=true; $('question').disabled=true; $('mobile-examples').disabled=true;
  for(const b of $('starters').children)b.disabled=true;
  $('results').hidden=true; $('welcome').hidden=true;
  $('submit').textContent='Researching…'; $('status').dataset.state='loading'; $('status').textContent=offline?'Loading example…':'Retrieving evidence…'; highlightStarter(q);
  try {
    const result=await resolveQuestion(q);
    if(!result){closeResults('This demo supports the displayed examples and their linked research actions. Run the local application for other questions.');return;}
    if(currentResult&&currentQuestion!==q){priorResults.push({question:currentQuestion,result:currentResult});if(priorResults.length>12)priorResults.shift();}
    currentResult=result;currentQuestion=q;render(result); $('status').dataset.state='complete'; $('status').textContent='Research complete.';
  } catch(e) { closeResults('Research could not be completed. Check the local service and try again.'); }
  finally { busy=false; $('ask').setAttribute('aria-busy','false');$('submit').disabled=false; $('question').disabled=false; $('mobile-examples').disabled=false;for(const b of $('starters').children)b.disabled=false;$('submit').textContent='Research'; }
}
function initializeLive() {
  $('ask').addEventListener('submit',ev=>{ev.preventDefault();submitQuery(async q=>{
    const response=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q})});
    if(!response.ok)throw Error('Research request failed');return response.json();
  });});
  loadStarters();
  (async()=>{try {
    const h=await fetch('/api/health').then(r=>{if(!r.ok)throw Error();return r.json()});
    $('health').textContent=h.mode==='local LLM configured'?'Local model configured':'Verified tools mode';
    $('snapshot-date').textContent=date(h.as_of);
    if(h.passage_count===0){$('filing-coverage').textContent='Requires ingestion';loadStarters(examples.slice(0,-1));}
    populateCompanies(await fetch('/api/companies').then(r=>r.json()));
  }catch{$('health').textContent='Snapshot unavailable';}})();
}
// PREVIEW_ENTRY
initializeLive();
