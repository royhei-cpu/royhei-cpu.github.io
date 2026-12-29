import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createTargetFilter} from './target-exclusion-model.mjs';
import {addTargetExclusions} from './target-exclusion-build.mjs';
const evidence=JSON.parse(fs.readFileSync('home-care/site/target-assortment-exclusions.json'));
const filter=createTargetFilter({...evidence,requireClearance:false});
test('brand and title aliases exclude all Mrs Meyers packs without mutating records',()=>{
 for(const name of ["Mrs. Meyer’s Clean Day Lemon Dish Soap",'Mrs Meyers Clean Day 3 pack','MRS. MEYER\'S Lavender']){const item={id:name,name,brand:''},saved=JSON.stringify(item);assert.equal(filter.isEligible(item),false);assert.equal(JSON.stringify(item),saved);}
 assert.equal(filter.isEligible({brand:"Mrs. Meyer's",name:'Lemon Verbena'}),false);
 assert.equal(filter.isEligible({coverageBrand:'Method',name:'Dish soap'}),false);
 assert.equal(filter.isEligible({brand:'Great Value',name:'All Purpose Cleaner'}),true);
 assert.equal(filter.isEligible({brand:'Generic',name:'Replacement pad compatible with Swiffer'}),true);
});
test('exact item exclusions retain sibling variants',()=>{
 const f=createTargetFilter({brands:[],items:[{id:'a',url:'https://example.com/a'}]});assert.equal(f.isEligible({id:'a'}),false);assert.equal(f.isEligible({url:'https://example.com/a'}),false);assert.equal(f.isEligible({id:'b'}),true);
});
test('browser policy removes excluded saved IDs, keeps canonical records and filters international registration',()=>{
 const approved=evidence.clearances[0].records[0];
 const items=[{id:'mrs',brand:"Mrs. Meyer's",name:'Soap'},approved,{id:'unreviewed',brand:'Unknown',name:'Soap'}];
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify(items)+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set('+JSON.stringify(['mrs',approved.id,'unreviewed'])+'.filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script>references=await response.json();<div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:3,visible:2,selected:[approved.id,'unreviewed']});assert.ok(html.includes('references=(await response.json()).filter(window.HCTargetExclusions.isEligible);'));
});

test('strict mode hides unknown, new and changed records and exclusions always override clearance',()=>{
 assert.equal(evidence.requireClearance,false);
 const f=createTargetFilter({...evidence,requireClearance:true}),item=evidence.clearances[0].records[0];
 assert.equal(f.isEligible(item),true);
 for(const changed of [{...item,id:'new'}, {...item,brand:'Generic'}, {...item,url:'https://example.com'}, {...item,retailer:'Other retailer'}, {...item,name:'Different pack'}, {id:'unknown',name:'Unknown cleaner'}])assert.equal(f.isEligible(changed),false);
 const deny=createTargetFilter({...evidence,items:[{id:item.id}]});assert.equal(deny.isEligible(item),false);
 const conflicting=createTargetFilter({...evidence,brands:[...evidence.brands,{brand:item.brand}]});assert.equal(conflicting.isEligible(item),false);
 assert.equal(createTargetFilter({...evidence,requireClearance:true,clearances:[]}).isEligible(item),false);
});

test('all retailers use the same confirmed-overlap rule without a private-label allowlist',()=>{
 for(const retailer of ['TikTok Shop','Amazon US','Walmart','Costco','Quince','Other']){
  assert.equal(createTargetFilter(evidence).isEligible({retailer,name:'Unreviewed cleaner',brand:'Unreviewed'}),true);
  for(const rule of evidence.brands)assert.equal(createTargetFilter(evidence).isEligible({retailer,name:'Example pack',brand:rule.brand}),false,retailer+' '+rule.brand);
 }
});

test('ACTIVE correction applies every retailer, casing and saved selection without blocking unresolved brands',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-11-25.json'));
 assert.equal(audit.retailers.length,20);
 for(const {retailer} of audit.retailers){
  for(const brand of ['ACTIVE','Active','active'])assert.equal(filter.isEligible({retailer,brand,name:'Washing Machine Cleaner for Pet Owners'}),false);
  assert.equal(filter.isEligible({retailer,name:'ACTIVE Washing Machine Cleaner 6ct',brand:''}),false);
  assert.equal(filter.isEligible({retailer,name:'Unreviewed washing machine cleaner',brand:'Unreviewed brand'}),true);
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'active-saved',brand:'ACTIVE',name:'Pet owner variant'},{id:'keep',brand:'Unreviewed brand',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["active-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
});

test('26 November queue continuation excludes confirmed brands without false homonym matches',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-11-26.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,17);
 assert.equal(audit.newlyExcludedCount,296);
 for(const {retailer} of audit.retailers){
  for(const brand of ['Kikkerland','Granite Gold','WD-40','Hagerty','Chef Craft'])assert.equal(filter.isEligible({retailer,brand,name:brand+' example'}),false,retailer+' '+brand);
  // Viking remained unresolved on 26 November, then an exact Target Plus
  // cleaning-cloth page confirmed the brand on 30 November.
  assert.equal(filter.isEligible({retailer,brand:'Viking',name:'Viking cleaning tool'}),false,retailer+' Viking confirmed later');
  assert.equal(filter.isEligible({retailer,brand:'Harper',name:'Harper broom'}),false,retailer+' Harper confirmed later');
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 assert.ok(audit.remainingVisibleBrandQueue.some(x=>x.brand==='(not recorded)'&&x.count===2061));
});

test('27 November queue continuation excludes confirmed brands and exact ACTIVE identities without false title matches',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-11-27.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,7);
 assert.equal(audit.newItemRules,3);
 assert.equal(audit.newlyExcludedCount,121);
 assert.equal(audit.visibleAfter,4643);
 for(const {retailer} of audit.retailers){
  for(const brand of ['30 SECONDS','AMMEX','Earth Breeze','Tork','CLR Brands','Little Giant','Shurhold'])assert.equal(filter.isEligible({retailer,brand,name:brand+' example'}),false,retailer+' '+brand);
  assert.equal(filter.isEligible({retailer,brand:'Simple Green',name:'Simple Green cleaner'}),true,retailer+' unresolved Simple Green');
  assert.equal(filter.isEligible({retailer,brand:'Quickie',name:'Quickie mop'}),false,retailer+' Quickie confirmed later');
 }
 for(const item of evidence.items)assert.equal(filter.isEligible(item),false,item.id);
 assert.equal(filter.isEligible({id:'unrelated-1',brand:'',name:'DadMode cleaner for Active Families'}),true);
 assert.equal(filter.isEligible({id:'unrelated-2',brand:'NUAN',name:'NUAN Active Spray'}),true);
 assert.equal(filter.isEligible({id:'unrelated-3',brand:'Era',name:'Era Active Stainfighter'}),true);
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'earth-breeze-saved',brand:'Earth Breeze',name:'Laundry sheets'},{id:'keep',brand:'Unreviewed brand',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["earth-breeze-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,687);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,2054);
});

test('28 November queue continuation excludes 18 confirmed brands while unresolved identities remain visible',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-11-28.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,18);
 assert.equal(audit.newItemRules,0);
 assert.equal(audit.newlyExcludedCount,164);
 assert.equal(audit.visibleAfter,4479);
 for(const {retailer} of audit.retailers){
  for(const brand of ['Angel Soft','Drano','Hoover','iRobot',"Nature's Miracle",'Woolite','Fantastik','Mold Armor','Easy-Off','Combat','iDesign','Little Trees','RMR Solutions','Sterilite',"Dr. Bronner's",'Lemi Shine','Joseph Joseph','Stasher'])assert.equal(filter.isEligible({retailer,brand,name:brand+' example'}),false,retailer+' '+brand);
  for(const brand of ['Simple Green','Minwax','Dirty Labs','Puracy'])assert.equal(filter.isEligible({retailer,brand,name:brand+' retained identity'}),true,retailer+' unresolved '+brand);
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'drano-saved',brand:'Drano',name:'Drain cleaner'},{id:'keep',brand:'Simple Green',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["drano-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,666);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,1987);
});

test('29 November queue continuation excludes 16 confirmed brands and preserves unresolved identities',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-11-29.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,16);
 assert.equal(audit.newItemRules,0);
 assert.equal(audit.newlyExcludedCount,222);
 assert.equal(audit.visibleAfter,4257);
 const confirmed=['Concrobium','Great Stuff','Smells Begone',"Tub O' Towels",'Genuine Joe','Dart','Allway','Impact','Star brite','Kitchen Innovations','Refresh Your Car!','Ruffies','DQB','Gloveworks','Carrand','Drillbrush'];
 const unresolved=['Simple Green','Rug Doctor','Gonesh','Spontex','Howard','Venom Steel','Betco'];
 for(const {retailer} of audit.retailers){
  for(const brand of confirmed)assert.equal(filter.isEligible({retailer,brand,name:brand+' example'}),false,retailer+' '+brand);
  for(const brand of unresolved)assert.equal(filter.isEligible({retailer,brand,name:brand+' retained identity'}),true,retailer+' unresolved '+brand);
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'gloveworks-saved',brand:'Gloveworks',name:'Disposable gloves'},{id:'keep',brand:'Simple Green',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["gloveworks-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,650);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,1983);
});

test('30 November queue continuation applies three confirmed brands across every retailer and keeps unresolved brands visible',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-11-30.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,3);
 assert.equal(audit.newItemRules,0);
 assert.equal(audit.newlyExcludedCount,59);
 assert.equal(audit.visibleAfter,4198);
 for(const {retailer} of audit.retailers){
  for(const brand of ['Boardwalk','Viking','3M','3M Company'])assert.equal(filter.isEligible({retailer,brand,name:brand+' example'}),false,retailer+' '+brand);
  for(const brand of ['Simple Green','Rug Doctor','Gonesh','Howard','Superio Brand','Venom Steel','Betco'])assert.equal(filter.isEligible({retailer,brand,name:brand+' retained identity'}),true,retailer+' unresolved '+brand);
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'viking-saved',brand:'Viking',name:'Microfiber cloth'},{id:'keep',brand:'Simple Green',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["viking-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,647);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,1978);
});

test('fresh trend review UI renders its date and change summary from the current payload',()=>{
 const review=JSON.parse(fs.readFileSync('home-care/site/trend-review.json'));
 const ui=fs.readFileSync('home-care/site/trend-review.js','utf8');
 assert.match(review.reviewedAt,/^\d{4}-\d{2}-\d{2}$/);
 assert.ok(review.reviewedAt>='2026-11-30');
 assert.equal(review.areas.length,7);
 assert.ok(review.whatChanged.trim().length);
 assert.match(ui,/d\.reviewedAt/);
 assert.match(ui,/d\.whatChanged/);
 assert.doesNotMatch(ui,/25 November 2026/);
});

test('1 December queue continuation applies six confirmed brands across every retailer and preserves ambiguous identities',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-01.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,6);
 assert.equal(audit.newItemRules,0);
 assert.equal(audit.newlyExcludedCount,35);
 assert.equal(audit.visibleAfter,4163);
 for(const {retailer} of audit.retailers){
  for(const brand of ['Umbra',"Aunt Fannie's",'Lodge','Formula 409','Suavitel','Rain-X'])assert.equal(filter.isEligible({retailer,brand,name:brand+' example'}),false,retailer+' '+brand);
  for(const brand of ['Dirty Labs','Puracy','Spontex','Simple Green','Rug Doctor','Superio Brand','Venom Steel','Betco'])assert.equal(filter.isEligible({retailer,brand,name:brand+' retained identity'}),true,retailer+' unresolved '+brand);
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'suavitel-saved',brand:'Suavitel',name:'Fabric softener'},{id:'keep',brand:'Independent',name:'Appliance accessory'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["suavitel-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,641);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,1968);
});


test('2 December queue continuation excludes Quickie, Harper and Contek across every retailer',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-02.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,3);
 assert.equal(audit.newItemRules,0);
 assert.equal(audit.newlyExcludedCount,47);
 assert.equal(audit.visibleAfter,4116);
 assert.equal(audit.affectedBrandSummaries.reduce((n,x)=>n+x.count,0),47);
 for(const {retailer} of audit.retailers){
  for(const brand of ['Quickie','Harper','Contek','Conntek'])assert.equal(filter.isEligible({retailer,brand,name:brand+' cleaning tool'}),false,retailer+' '+brand);
  for(const brand of ['Simple Green','Spontex','Lundmark','Mr. LongArm',"LA's Totally Awesome",'Venom Steel'])assert.equal(filter.isEligible({retailer,brand,name:brand+' retained identity'}),true,retailer+' unresolved '+brand);
 }
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'quickie-saved',brand:'Quickie',name:'Push broom'},{id:'keep',brand:'Simple Green',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["quickie-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,638);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,1968);
});


test('3 December queue continuation excludes Iron-Hold across every retailer and prunes saved selection',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-03.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,1);
 assert.equal(audit.newItemRules,0);
 assert.equal(audit.newlyExcludedCount,7);
 assert.equal(audit.visibleAfter,4109);
 assert.equal(audit.affectedRecords.length,7);
 assert.equal(audit.affectedBrandSummaries.reduce((n,x)=>n+x.count,0),7);
 for(const {retailer} of audit.retailers){
  for(const brand of ['Iron-Hold','Iron Hold'])assert.equal(filter.isEligible({retailer,brand,name:brand+' trash bags'}),false,retailer+' '+brand);
  for(const brand of ['Simple Green','Spontex','Lundmark','Mr. LongArm',"LA's Totally Awesome",'Venom Steel'])assert.equal(filter.isEligible({retailer,brand,name:brand+' retained identity'}),true,retailer+' unresolved '+brand);
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'iron-saved',brand:'Iron-Hold',name:'Trash bags'},{id:'keep',brand:'Simple Green',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["iron-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:2,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,637);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,1968);
});


test('4 December queue continuation excludes Member\'s Mark and Kirkland Signature across every retailer and prunes saved selections',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-04.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newBrandRules,2);
 assert.equal(audit.newItemRules,0);
 assert.equal(audit.newlyExcludedCount,113);
 assert.equal(audit.visibleAfter,3996);
 assert.equal(audit.affectedRecords.length,113);
 assert.equal(audit.affectedBrandSummaries.reduce((n,x)=>n+x.count,0),113);
 for(const {retailer} of audit.retailers){
  for(const brand of ["Member's Mark",'Members Mark','Member’s Mark','Kirkland Signature','Kirkland'])assert.equal(filter.isEligible({retailer,brand,name:brand+' example'}),false,retailer+' '+brand);
  for(const brand of ['Superio Brand','Simple Green','Spontex','Lundmark','Mr. LongArm',"LA's Totally Awesome",'Venom Steel'])assert.equal(filter.isEligible({retailer,brand,name:brand+' retained identity'}),true,retailer+' unresolved '+brand);
 }
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'member-saved',brand:"Member's Mark",name:'Paper towels'},{id:'kirk-saved',brand:'Kirkland Signature',name:'Trash bags'},{id:'keep',brand:'Simple Green',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["member-saved","kirk-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const c=vm.createContext({window:{}});for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],c);
 assert.deepEqual(JSON.parse(JSON.stringify(c.window.result)),{canonical:3,visible:1,selected:['keep']});
 assert.equal(audit.remainingQueue.visibleBrandLabels,634);
 assert.equal(audit.remainingQueue.recordsWithoutUsableBrand,1964);
 assert.equal(audit.remainingVisibleBrandQueue[0].brand,'(not recorded)');
 assert.equal(audit.remainingVisibleBrandQueue[0].count,1964);
});

test('5 December queue continuation excludes Garden Works across discovery, selection and export registration',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-05.json'));
 assert.equal(audit.canonicalCount,10279);
 assert.equal(audit.visibleBefore,3996);
 assert.equal(audit.visibleAfter,3956);
 assert.equal(audit.visibleHomeCareUSAfter,3884);
 assert.equal(audit.newlyExcludedCount,40);
 assert.equal(audit.requireClearance,false);
 assert.ok(evidence.brands.some(r=>r.brand==='Garden Works'&&r.sourceUrl.includes('target.com/p/-/A-1006414744')));
 for(const retailer of ['Ace Hardware','Amazon US','Walmart','Costco','TikTok Shop','Quince']){
  assert.equal(filter.isEligible({retailer,brand:'Garden Works',name:'Cultivating hand fork'}),false,retailer);
 }
 assert.equal(filter.isEligible({retailer:'Amazon US',brand:'ACTIVE',name:'Washing Machine Cleaner for Pet Owners'}),false);
 assert.equal(filter.isEligible({retailer:'Walmart',brand:"Mrs. Meyer's",name:'Clean Day soap'}),false);
 assert.equal(filter.isEligible({retailer:'Ace Hardware',brand:'Simple Green',name:'Cleaner'}),true);
 const html=addTargetExclusions('<head></head><script>const ITEMS='+JSON.stringify([{id:'garden-saved',brand:'Garden Works',name:'Angle weeder'},{id:'keep',brand:'Simple Green',name:'Cleaner'}])+';\nconst COVERAGE={};const byId=new Map(ITEMS.map(d=>[d.id,d]));const picks=new Set(["garden-saved","keep"].filter(id=>byId.has(id)));window.result={canonical:CANONICAL_ITEMS.length,visible:ITEMS.length,selected:[...picks]};</script><div class="grid" id="product-grid">','home-care/site');
 const sandbox={window:{},localStorage:{getItem(){return '["garden-saved","keep"]'},setItem(){}},URL,document:{querySelectorAll(){return[]}}};vm.createContext(sandbox);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],sandbox);
 assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.result)),{canonical:2,visible:1,selected:['keep']});
});

test('15 December review keeps confirmed aliases and embedded brands out of every retailer',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-follow-up-2026-12-15.json'));
 assert.equal(audit.requireClearance,false);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.visibleBefore-audit.visibleAfter,audit.affectedRecords.length);
 assert.equal(audit.retailers.reduce((n,r)=>n+r.visibleAfter,0),audit.visibleAfter);
 for(const {retailer} of audit.retailers){
  for(const brand of ['9 Elements','9Elements','Nine Elements','Matter','ColorScents','Plastic Place','Unique Bargains','Lola Products','ACTIVE',"Mrs. Meyer's"])
   assert.equal(filter.isEligible({retailer,brand,name:'Cleaner'}),false,retailer+' '+brand);
  assert.equal(filter.isEligible({retailer,brand:'Ingredients Matter',name:'Ingredients Matter Laundry Soap'}),true);
  assert.equal(filter.isEligible({retailer,brand:'Other',name:'Liner compatible with Plasticplace cans'}),true);
 }
 for(const id of ['HC-43e5bda869d9','HC-85347dcc9a87','HC-efd32bd9772f'])assert.equal(filter.isEligible({id}),false);
 for(const item of audit.affectedRecords)assert.equal(filter.isEligible(item),false,item.id);
});

test('pack count prefixes, tableware and unrelated names stay distinct',()=>{
 for(const name of ['(3 pack) Fabuloso 2X cleaner','( 2 pack) Febreze Plug','(4-pack) ACTIVE Washer Cleaner',"(2 pack) Mrs. Meyer’s Clean Day",'Solo Cups Squared 18oz','Kärcher cordless broom','S&T Inc. microfiber cloth'])assert.ok(filter.reason({name}),name);
 for(const name of ['SOLO EN IBIZA Resort Collection Room Spray','Solo Stove accessory','(3 pack) Replacement pad for Swiffer','(3 pack) All purpose cloth'])assert.ok(filter.isEligible({name}),name);
});

test('17 December title review and eligibility counts reconcile for each retailer',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-17.json'));
 assert.equal(evidence.requireClearance,false);
 assert.equal(audit.remainingVisibleBrandQueue.reduce((sum,x)=>sum+x.count,0),audit.visibleAfter);
 for(const row of audit.retailers){
  assert.equal(row.visibleBefore+row.verifiedAdditions-row.newlyExcluded,row.visibleAfter);
  for(const name of ['Anchor Hocking TrueSeal 4 cups','The Clean People laundry sheets','(2 pack) Cloralen bleach','ACTIVE Washing Machine Cleaner',"Mrs. Meyer’s Clean Day Lemon"])
   assert.equal(filter.isEligible({name,retailer:row.retailer,brand:''}),false,name);
  assert.equal(filter.isEligible({name:'Replacement tray for Anchor Hocking glassware',retailer:row.retailer,brand:'Unreviewed example'}),true);
 }
 for(const item of audit.affectedRecords)assert.ok(filter.reason(item),item.id);
});

test('18 December applies newly verified Target Plus and title matches across all channels',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-18.json'));
 assert.equal(evidence.requireClearance,false);
 assert.equal(audit.completed,false);
 assert.equal(audit.visibleBefore+audit.verifiedAdditions-audit.newlyExcludedCount,audit.visibleAfter);
 assert.equal(new Set(audit.affectedRecords.map(x=>x.id)).size,audit.newlyExcludedCount);
 for(const row of audit.affectedRecords)assert.equal(filter.isEligible(row),false,row.id);
 for(const {retailer,canonical,visibleBefore,visibleAfter,newlyExcluded,verifiedAdditions} of audit.retailers){
  assert.equal(visibleBefore+verifiedAdditions-newlyExcluded,visibleAfter,retailer);
  assert.ok(canonical>=visibleAfter);
  for(const brand of ['ACTIVE',"Mrs. Meyer's",'NatureZway','Bakken','Bakken-Swiss','Pyrex','Bell & Howell','VEVOR']){
   assert.equal(filter.isEligible({retailer,brand,name:'Test variant'}),false,brand);
   assert.equal(filter.isEligible({retailer,brand:'',name:brand+' test variant'}),false,brand);
  }
  assert.equal(filter.isEligible({retailer,brand:'Independent',name:'Pads compatible with O-Cedar'}),true);
 }
 assert.ok(audit.confirmedBrands.some(r=>r.brand==='NatureZway' && r.sourceUrl.endsWith('1010516628')));
 assert.equal(filter.isEligible({id:'HC-63bf07469708',brand:'',name:'1433 O-Cedar RinseClean Spin Mop With Bucket'}),false);
});
test('21 December Target evidence reconciles all retailers and binds specific missing-brand records',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-21.json'));
 const added=JSON.parse(fs.readFileSync('home-care/site/catalog-review/daily-2026-12-21.json'));
 assert.equal(evidence.requireClearance,false);
 assert.equal(audit.retailers.length,20);
 assert.equal(added.length,audit.verifiedAdditions);
 assert.equal(new Set(added.map(x=>x.id)).size,added.length);
 for(const x of added){
  assert.equal(x.datePosted,audit.checkedAt);
  assert.equal(x.retailerListedDate,'');
  assert.ok(fs.existsSync(x.image.replace('/home-care/','home-care/site/')));
 }
 for(const row of audit.retailers){
  assert.equal(row.visibleBefore+row.verifiedAdditions-row.newlyExcluded,row.visibleAfter);
  for(const brand of ['ACTIVE',"Mrs. Meyer's",...audit.confirmedBrands.map(b=>b.brand)]){
   assert.equal(filter.isEligible({brand,retailer:row.retailer,name:'Different pack'}),false);
  }
 }
 assert.equal(audit.visibleAfter,audit.remainingVisibleBrandQueue.reduce((n,r)=>n+r.count,0));
 assert.equal(audit.newlyExcludedCount,audit.affectedRecords.length);
 for(const x of audit.affectedRecords)assert.ok(filter.reason(x),x.id);
 for(const x of audit.titleReview.bindings)assert.equal(filter.reason({id:x.id}),x.brand);
 assert.equal(filter.isEligible({brand:'Independent',name:'Refills for Pursonic scrubber'}),true);
});
test('22 December photo matches and exact napkin exclusion preserve unrelated variants',()=>{
 const a=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-22.json'));
 assert.equal(a.retailers.length,20);
 assert.equal(a.requireClearance,false);
 assert.equal(a.visibleAfter,a.visibleBefore+a.verifiedAdditions-a.newlyExcludedCount);
 assert.equal(a.affectedRecords.length,a.newlyExcludedCount);
 for(const r of a.retailers){
  assert.equal(r.visibleAfter,r.visibleBefore+r.verifiedAdditions-r.newlyExcluded);
  for(const brand of ['ACTIVE',"Mrs. Meyer's",...a.confirmedBrands.map(b=>b.brand)]){
   assert.ok(filter.reason({retailer:r.retailer,brand,name:'Another size'}));
  }
 }
 for(const x of a.affectedRecords) assert.ok(filter.reason(x),x.id);
 for(const x of a.titleReview.bindings) assert.equal(filter.reason({id:x.id}),x.brand);
 assert.ok(filter.reason({url:a.confirmedItems[0].url}));
 assert.equal(filter.reason({name:'Compatible with simplehuman bins',brand:'Independent'}),null);
 assert.equal(filter.reason({name:'Other print lunch napkin',id:'other-print'}),null);
});

test('Dec 24 package identities survive missing brand fields across all retailers',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-24.json'));
 assert.equal(evidence.requireClearance,false);
 assert.equal(filter.reason({id:'HC-daa3bb4bb34c',brand:'',name:'Washing Machine Cleaner Descaler 24 Pack'}),'ACTIVE');
 for(const {id,brand} of audit.titleReview.bindings)assert.equal(filter.reason({id}),brand);
 for(const row of audit.affectedRecords)assert.ok(filter.reason(row));
 for(const {retailer} of audit.retailers){
  for(const brand of ['ACTIVE',"Mrs. Meyer's",...audit.confirmedBrands.map(x=>x.brand)])assert.ok(filter.reason({brand,retailer}));
  assert.equal(filter.reason({retailer,name:'Filter compatible with McKesson equipment',brand:'Unrelated'}),null);
 }
});

test('Dec 25 brandless packs and co-brands are excluded without suppressing unrelated packs',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-25.json'));
 for(const {id,brand} of audit.titleReview.bindings)assert.equal(filter.reason({id}),brand);
 for(const row of audit.affectedRecords)assert.ok(filter.reason(row));
 for(const {retailer} of audit.retailers){
  for(const brand of ['ACTIVE',"Mrs. Meyer's",'Top Cup','Safer Home'])assert.ok(filter.reason({brand,retailer}));
  assert.equal(filter.reason({retailer,name:'Xtra laundry detergent',brand:'Xtra'}),null);
  assert.equal(filter.reason({retailer,name:'MOXIE Select-a-size paper towels'}),null);
 }
});

test('Dec 26 verified cloth lines and marketplace brands apply at every retailer',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-26.json'));
 const adds=JSON.parse(fs.readFileSync('home-care/site/catalog-review/daily-2026-12-26.json'));
 assert.equal(evidence.requireClearance,false);
 for (const {retailer} of audit.retailers) {
  for(const brand of ['ACTIVE',"Mrs. Meyer's",'Stretch-Tite','Miele','Wet It!'])assert.ok(filter.reason({brand,retailer}));
  for (const line of ['Pippa','Wet-It','FishKiss'])assert.equal(filter.reason({name:'Swedish Treasures '+line+' Cotton Cloth',retailer}),'Wet-It!');
  assert.equal(filter.reason({name:'Filter compatible with Miele',brand:'Independent',retailer}),null);
  assert.equal(filter.reason({name:'Swedish Treasures other collection',retailer}),null);
 }
 for (const row of audit.affectedRecords)assert.ok(filter.reason(row),row.id);
 for (const x of adds) {
  assert.equal(x.datePosted,'2026-12-26');
  assert.ok(!x.retailerListedDate && !x.launchDate && x.image && x.photoSource);
  assert.ok(x.targetAssortmentSource.startsWith('https://www.target.com/'));
 }
});

test('Dec 27 licensed tabletop and Bayer rules distinguish unrelated identities',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-27.json'));
 assert.equal(evidence.requireClearance,false);
 assert.equal(audit.retailers.length,20);
 for(const {retailer} of audit.retailers){
  for(const brand of ['ACTIVE',"Mrs. Meyer's",'NFL','National Football League','Bayer Advanced','Unique Industries']){
   assert.ok(filter.reason({retailer,brand}));
   assert.ok(filter.reason({retailer,name:brand+' sample pack'}));
  }
  for(const name of ['Unique Natural Products Clean Scent','BioAdvanced Home Pest Control','Party plates for NFL fans']){
   assert.equal(filter.reason({name,retailer}),null);
  }
 }
 for(const row of audit.affectedRecords)assert.equal(filter.reason(row),row.matchedBrand,row.id);
 for(const row of JSON.parse(fs.readFileSync('home-care/site/catalog-review/daily-2026-12-27.json'))){
  assert.equal(row.datePosted,'2026-12-27');
  assert.ok(!row.launchDate && !row.retailerListedDate && row.photoSource && row.targetAssortmentSource);
  assert.ok(fs.existsSync('home-care/site/'+row.image.slice('/home-care/'.length)));
 }
});

test('Dec 28 Evergrace identity and known Target aliases across all retailers',()=>{
 const audit=JSON.parse(fs.readFileSync('home-care/site/catalog-review/target-overlap-audit-2026-12-28.json'));
 assert.equal(evidence.requireClearance,false);
 assert.equal(audit.completed,false);
 assert.equal(audit.retailers.length,20);
 for(const {retailer} of audit.retailers){
  for(const brand of ['Evergrace','EVERGRACE HOME INC','Evergrace Home','ACTIVE',"Mrs. Meyer's Clean Day"]){
   assert.ok(filter.reason({brand,retailer}));
   assert.ok(filter.reason({retailer,name:brand+' sample'}));
  }
  for(const name of ['Era Active Stainfighter','Independent towels for Evergrace holders','NUAN Active Spray']){
   assert.equal(filter.reason({name,retailer}),null);
  }
 }
 for(const x of audit.affectedRecords)assert.equal(filter.reason(x),x.matchedBrand);
 for(const x of JSON.parse(fs.readFileSync('home-care/site/catalog-review/daily-2026-12-28.json'))){
  assert.equal(x.datePosted,'2026-12-28');
  assert.ok(!x.retailerListedDate && !x.launchDate && x.photoSource && x.targetAssortmentSource);
  assert.ok(fs.existsSync('home-care/site/'+x.image.slice('/home-care/'.length)));
 }
});

test('Dec 29 title matches, scoped bath aliases and price comparisons',()=>{
 const read=file=>JSON.parse(fs.readFileSync('home-care/site/catalog-review/'+file+'-2026-12-29.json'));
 const audit=read('target-overlap-audit'),additions=read('daily');
 assert.equal(audit.completed,false);
 assert.equal(audit.retailers.length,20);
 assert.equal(audit.newlyExcludedCount,audit.affectedRecords.length);
 assert.equal(audit.visibleBefore+additions.length-audit.newlyExcludedCount,audit.visibleAfter);
 for(const row of audit.affectedRecords)assert.equal(filter.reason(row),row.matchedBrand);
 for(const {retailer} of audit.retailers){
  for(const name of ['Who Gives a Crap Bamboo','HoldOn Compostable Kitchen Bags','Sweetcrispy Mop','Grove Co. Bags','GARVEE jars','Hygea Natural spray','Premier Z-Pro cloth','Spectrum Tissue Roller','ACTIVE washing machine cleaner',"Mrs. Meyer’s Clean Day"]){
   assert.ok(filter.reason({name,retailer}),name);
  }
  for(const name of ['Spectrum Essentials Oil','Premier League Cups','Era Active Stainfighter','Storage for HoldOn bags','NUAN Active Spray']){
   assert.equal(filter.reason({name,retailer}),null,name);
  }
 }
 for(const row of additions){
  assert.equal(row.datePosted,audit.checkedAt);
  assert.ok(!row.launchDate&&!row.retailerListedDate&&row.photoSource&&row.targetAssortmentSource);
  assert.ok(fs.existsSync('home-care/site/'+row.image.slice('/home-care/'.length)));
 }
});

test('Dec 29 follow-up covers all stores without blocking similar names',()=>{
 for(const brand of ['Manna','UST Brands','Paper Chef','PaperChef','Cogit','9 Elements']){
  for(const retailer of ['Amazon US','Walmart','Costco','TikTok Shop','Quince','LOHACO']){
   assert.equal(filter.isEligible({id:'other-variant',brand,retailer,name:'Other pack'}),false,brand);
  }
 }
 for(const brand of ['Cogito','RST','Mannara']) assert.equal(filter.isEligible({id:'other-brand',brand,name:'Other pack'}),true,brand);
});
