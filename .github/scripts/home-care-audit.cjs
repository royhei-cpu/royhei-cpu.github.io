/*
 * Run against a trusted, locally built Home Care release or the matching
 * verified Pages files. This check runs no network requests. It exercises
 * the catalog controllers with a disposable DOM. Real mobile layout,
 * React navigation, external sources and downloaded workbooks need separate
 * verification. Never run with a third party's HTML or scripts.
 *
 * npm install --prefix "$tmp" --no-audit --no-fund jsdom@26.1.0
 * NODE_PATH="$tmp/node_modules" node .github/scripts/home-care-audit.cjs _site/home-care
 * An optional second argument is the expected latest review date (YYYY-MM-DD).
 * The input directory contains index.html and the referenced files alongside it.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {JSDOM, VirtualConsole} = require('jsdom');
const root = path.resolve(process.argv[2] || '_site/home-care');
const expectedDay = process.argv[3];
const base = 'https://royhei-cpu.github.io/home-care/';
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const errors = [];
const report = {catalogStates:0, analysisStates:0, directions:0, examples:0};
const log = new VirtualConsole();
log.on('jsdomError', error => {
  if (error.type !== 'css parsing' && !error.message.startsWith('Could not parse CSS')) errors.push(error.message);
});
const dom = new JSDOM(read('index.html'), {
  url:base+'?view=catalog#category-directory', runScripts:'outside-only',
  pretendToBeVisual:true, virtualConsole:log
});
const win=dom.window, doc=win.document, context=dom.getInternalVMContext();
win.CSS={escape:value=>String(value).replace(/["\\]/g,'\\$&')};
win.HTMLElement.prototype.scrollIntoView=()=>{};
win.matchMedia=()=>({matches:false,addEventListener(){}});
const run=(source,filename='checks')=>vm.runInContext(source,context,{filename});
const all=selector=>[...doc.querySelectorAll(selector)];
const byId=id=>{const el=doc.getElementById(id); assert.ok(el,'Missing #'+id); return el};
const click=id=>byId(id).click();
const pick=(id,value)=>{
  const el=byId(id);
  el.value=value;
  assert.equal(el.value,value,'Unavailable selection in '+id);
  el.dispatchEvent(new win.Event(id==='search'?'input':'change',{bubbles:true}));
};
const options=id=>[...byId(id).options].map(opt=>opt.value);
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const webUrl=value=>{try{return ['https:','http:'].includes(new URL(value).protocol)}catch{return false}};
function checkIdentity(d,photo,href){
  assert.ok(d.id && d.name && d.retailer && d.category,'Missing product identity '+d.id);
  assert.ok(webUrl(href),'Invalid source '+d.id);
  assert.ok(photo && !/placeholder|photo-pending|\.svg(?:\?|$)/i.test(photo),'Missing product photo '+d.id);
}
function verifyRanking(label,before){
  const controls=byId('sales-ranking-controls'),select=byId('sales-comparison-group');
  const rows=all('#product-grid .card');
  const active=byId('rank-by-sales').getAttribute('aria-pressed')==='true';
  assert.equal(active,byId('sort').value==='sales',label+' inconsistent sorting');
  assert.equal(!controls.hidden,active,label+' inconsistent controls');
  if(active){
    assert.ok(rows.length>=2 && !select.disabled && select.value && select.options.length,label+' empty ranking');
    const ranks=all('#product-grid .hc-sales-rank').map(el=>Number(el.dataset.rank));
    assert.equal(ranks.length,rows.length,label+' missing ranks');
    assert.equal(ranks[0],1,label+' first rank');
    assert.ok(ranks.every((n,i)=>!i||n>=ranks[i-1]),label+' incorrect ordering');
  }else{
    assert.equal(byId('sales-reset-filters').hidden,false,label+' no recovery action');
    assert.equal(rows.length,before,label+' lost matching cards');
    assert.equal(byId('empty').hidden,Boolean(before),label+' empty message');
    assert.equal(all('#product-grid .hc-sales-rank').length,0,label+' stale ranks');
  }
  report.catalogStates++;
}
async function reset(){click('reset');await settle()}
async function exercise(){
  for(const [i,s] of [...doc.scripts].entries()){
    if(s.type==='module'||s.type==='application/json'||s.defer) continue;
    if(!s.src){run(s.textContent,'inline-'+i);continue}
    const url=new URL(s.src);
    assert.ok(url.href.startsWith(base) && /^\/home-care\/[a-zA-Z0-9.-]+\.js$/.test(url.pathname),'Unexpected script '+url.href);
    const name=path.basename(url.pathname);
    run(read(name),name);
  }
  await settle();
  const audit=JSON.parse(read('item-photo-audit.json'));
  const items=run('ITEMS'), refs=JSON.parse(read('global-reference-products.json')).filter(win.HCTargetExclusions.isEligible);
  const withheld=new Set(audit.withheld);
  assert.equal(items.length,audit.visibleUS,'U.S. count');
  assert.equal(refs.length,audit.international,'International count');
  assert.equal(new Set([...items,...refs].map(d=>d.id)).size,items.length+refs.length,'Duplicate visible ID');
  const cached=run('cached');
  for(const d of items){
    assert.ok(win.HCTargetExclusions.isEligible(d) && !withheld.has(d.id),'Ineligible item '+d.id);
    checkIdentity(d,d.image||cached.get(d.id)?.querySelector('img')?.getAttribute('src'),d.url);
  }
  for(const d of refs) checkIdentity(d,d.image,d.link);
  Object.assign(report,{us:items.length,international:refs.length,withheld:withheld.size,retailers:new Set(items.map(d=>d.retailer)).size});
  const days=options('hw-review-day');
  assert.equal(new Set(days).size,days.length,'Duplicate decision date');
  assert.ok(days.every((d,i)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&(!i||days[i-1]>d)),'Review order');
  if(expectedDay)assert.equal(days[0],expectedDay,'Latest decision missing');
  report.latestReview=days[0];report.decisionDays=days.length;
  if(days.length>1){pick('hw-review-day',days[1]);assert.equal(byId('hw-review-day').value,days[1]);pick('hw-review-day',days[0])}
  const tabs=all('[data-edit]');
  assert.ok(tabs.length>=4,'Missing home tabs');
  for(const b of tabs){b.click();assert.ok(byId('hw-feed').textContent.trim(),'Empty home tab '+b.dataset.edit)}
  click('nav-catalog');await reset();
  pick('search','spray');assert.ok(all('#product-grid .card').length,'No spray results');
  pick('search','___qa_no_matching_products___');assert.equal(byId('empty').hidden,false);
  click('empty-reset');await settle();assert.ok(all('#product-grid .card').length,'No reset results');
  const first=doc.querySelector('#product-grid .card').dataset.id;
  click('next');assert.notEqual(doc.querySelector('#product-grid .card').dataset.id,first);
  click('prev');assert.equal(doc.querySelector('#product-grid .card').dataset.id,first);
  doc.querySelector('#product-grid [data-details]').click();
  assert.equal(doc.querySelector('#product-grid .product-details').hidden,false);
  click('hc-watch-toggle');const watch=doc.querySelector('#hc-watch-list input');
  watch.click();assert.ok(watch.checked);watch.click();assert.ok(!watch.checked);click('hc-watch-toggle');
  doc.querySelector('#product-grid [data-seen]').click();pick('hc-seen-filter','seen');
  assert.equal(all('#product-grid .card').length,1,'Seen items');
  doc.querySelector('#product-grid [data-seen]').click();assert.equal(all('#product-grid .card').length,0);
  await reset();
  // Always exercise the weekly view. Counts change each day. The explicit
  // missing-count filter also guarantees the empty-ranking path is tested.
  for(const [key,value] of [['hc-focus','added'],['sales-only','missing'],['hc-seen-filter','seen'],['catalog-since','2099-12-31']]){
    await reset();pick(key,value);
    const before=all('#product-grid .card').length;
    pick('sort','sales');verifyRanking(key+':'+value,before);
    if(key==='sales-only'){
      assert.notEqual(byId('sort').value,'sales');
      click('sales-reset-filters');await settle();
      assert.equal(byId('hc-focus').value,'all');assert.equal(byId('sales-only').value,'all');
      verifyRanking('recover',before);assert.equal(byId('sort').value,'sales');
    }
  }
  await reset();click('rank-by-sales');
  assert.equal(byId('sort').value,'sales','Default ranking unavailable');
  const groups=options('sales-comparison-group');
  assert.ok(groups.length,'No comparable sales groups');report.salesGroups=groups.length;
  for(const key of groups){pick('sales-comparison-group',key);verifyRanking(key);assert.equal(byId('sales-comparison-group').value,key)}
  for(const id of ['retailer','category','hc-focus']){
    await reset();
    for(const value of options(id)){
      pick('sort','newest');pick(id,value);
      const before=all('#product-grid .card').length;
      pick('sort','sales');verifyRanking(id+':'+value,before);
    }
  }
  await reset();
  for(const b of all('#product-grid [data-save]').slice(0,2))b.click();
  click('compare-selected');assert.equal(all('#compare-view img').length,2,'Compare photos');
  click('nav-analysis');
  for(const id of ['analysis-retailer','analysis-category']){
    click('analysis-reset');
    for(const value of options(id)){
      pick(id,value);
      const el=byId('analysis-sales-group'), bars=all('#analysis-sales-bars li');
      assert.equal(el.closest('label').hidden,el.disabled,id+':'+value);
      assert.ok(el.disabled?bars.length===0:Boolean(el.value&&bars.length>=2),'Analysis ranking '+value);
      report.analysisStates++;
    }
  }
  click('analysis-reset');click('nav-opportunities');
  const directions=all('#opportunity-rows [data-opportunity]').map(b=>b.dataset.opportunity);
  assert.ok(directions.length,'Missing product directions');
  for(const id of directions){
    all('#opportunity-rows [data-opportunity]').find(n=>n.dataset.opportunity===id).click();
    const images=all('#opportunity-products img');
    assert.ok(images.length && images.every(n=>n.getAttribute('src')&&!/placeholder|photo-pending/i.test(n.src)),'Direction photos '+id);
    assert.ok(all('#opportunity-products a[href]').every(a=>webUrl(a.href)),'Direction links '+id);
    report.examples+=images.length;report.directions++;
  }
  await settle();assert.deepEqual(errors,[]);
}
exercise().then(()=>{console.log(JSON.stringify({passed:true,...report}));process.exit(0)})
  .catch(e=>{console.error(JSON.stringify({passed:false,...report,errors:errors.slice(0,3)}));console.error(e.message,e.stack?.split('\n').slice(1,5).join('\n'));process.exit(1)});
