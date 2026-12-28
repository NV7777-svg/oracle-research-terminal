const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('public/index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
// Minimal DOM doubles exercise transitions, data rendering and source mappings,
// without claiming visual-browser or assistive-technology verification.
class Element {
  constructor(tag='div',id=''){this.tagName=tag;this.id=id;this.children=[];this.dataset={};this.attrs={};this.events={};this.style={setProperty:(key,v)=>{this.style[key]=v}};this.classList={add(){},remove(){},toggle(){}};this.textContent='';this.value='';this.hidden=false;this.open=false}
  get options(){return this.children}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,fn){this.events[k]=fn}
  requestSubmit(){this.events.submit?.({preventDefault(){}})}
  click(){this.events.click?.({preventDefault(){}})}
  focus(){this.focused=true}
  scrollIntoView(){this.scrolled=true}
}
const nodes=Object.fromEntries([...html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"/g)].map(m=>[m[2],new Element(m[1],m[2])]));
function search(n,id){if(n instanceof Element){if(n.id===id)return n;for(const c of n.children){const a=search(c,id);if(a)return a}}}
const document={getElementById(id){return nodes[id]||Object.values(nodes).map(n=>search(n,id)).find(Boolean)},createElement:tag=>new Element(tag),createTextNode:x=>String(x)};
const ctx=vm.createContext({document,URL,Intl,Blob,setTimeout,matchMedia:()=>({matches:true})});
const tick=()=>new Promise(r=>setImmediate(r));
function count(n,fn){return n instanceof Element?(fn(n)?1:0)+n.children.reduce((s,c)=>s+count(c,fn),0):0}
test('all 41 public research paths have visible results and one complete source register',async()=>{
 vm.runInContext(script,ctx);await tick();
 const replay=vm.runInContext('replay',ctx);
 assert.ok(!nodes.results.hidden);
 for(const [question,result] of Object.entries(replay)){
  nodes.question.value=question;nodes.ask.requestSubmit();await tick();
  assert.equal(nodes.results.hidden,false,question);
  assert.equal(nodes['source-section'].hidden,false,question);
  assert.equal(nodes['source-section'].open,false,question);
  assert.equal(count(nodes.evidence,n=>n.id.startsWith('source-')),result.evidence.length,question);
  // A source ID never appears as a link next to charts or findings.
  assert.equal(count(nodes.chart,n=>n.tagName==='a'),0,question);
  assert.equal(count(nodes['brief-findings'],n=>n.tagName==='a'),0,question);
  const expected=result.rows.reduce((n,r)=>n+r.citations.length,0)+result.brief.findings.reduce((n,f)=>n+f.citations.length,0);
  assert.equal(count(nodes['source-map'],n=>n.tagName==='a'),expected,question);
  nodes['source-jump'].click();
  assert.equal(nodes['source-section'].open,true);
  assert.equal(nodes['source-title'].focused,true);
 }
 const previous=nodes.question.value;
 nodes.previous.click();
 assert.notEqual(nodes.question.value,previous);
 nodes.question.value='Not a precomputed question';nodes.ask.requestSubmit();await tick();
 assert.equal(nodes.results.hidden,true);
 assert.match(nodes.status.textContent,/supports the displayed examples/);
});

function find(n,p){if(n instanceof Element){if(p(n))return n;for(const child of n.children){const result=find(child,p);if(result)return result;}}}
test('mobile peer matrix and metric/company controls stay in sync',async()=>{
 const question='Compare all three companies peer benchmark 2025';
 nodes.question.value=question;nodes.ask.requestSubmit();await tick();
 assert.equal(nodes.results.hidden,false);
 const mobile=find(nodes.chart,n=>n.className==='peer-mobile-matrix');
 assert.ok(mobile);
 const table=find(mobile,n=>n.tagName==='table');
 assert.equal(count(table,n=>n.tagName==='td'),12);
 assert.equal(count(table,n=>n.className?.includes('peer-mobile-leader')),4);
 assert.equal(count(table,n=>Boolean(n.dataset.metric)),4);
 assert.equal(count(table,n=>Boolean(n.dataset.company)),3);
 const panel=find(mobile,n=>n.className==='peer-mobile-detail');
 const revenue=find(table,n=>n.dataset.metric==='revenue');
 const margin=find(table,n=>n.dataset.metric==='operating_margin');
 assert.equal(margin.attrs['aria-pressed'],'true');
 revenue.click();
 assert.equal(revenue.attrs['aria-pressed'],'true');
 assert.equal(margin.attrs['aria-pressed'],'false');
 assert.equal(panel.children[0].textContent,'Revenue');
 assert.equal(count(panel,n=>n.className?.startsWith('peer-detail-bar')),3);
 const previous=panel.children[0];revenue.click();assert.equal(panel.children[0],previous);
 const microsoft=find(table,n=>n.dataset.company==='MSFT');microsoft.click();
 assert.equal(microsoft.attrs['aria-pressed'],'true');
 assert.equal(revenue.attrs['aria-pressed'],'false');
 assert.equal(count(panel,n=>n.tagName==='dd'),4);
 assert.ok(find(panel,n=>n.textContent==='$281,724,000,000'));
 find(panel,n=>n.className==='peer-return').click();
 assert.equal(panel.children[0].textContent,'Revenue');
 assert.equal(revenue.attrs['aria-pressed'],'true');
 nodes.question.value='Compare Apple and Microsoft revenue in 2025';nodes.ask.requestSubmit();await tick();
 assert.equal(find(nodes.chart,n=>n.className==='peer-mobile-matrix'),undefined);
});
