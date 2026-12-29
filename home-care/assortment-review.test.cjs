const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('./site/review-model.js');
const first = {category:'Dishwashing', id:'a', datePosted:'2026-12-15'};
test('watches separate new additions, restored records, category scope and seen state', () => {
 const start = model([first],first.datePosted,{},['hidden']);
 start.follow(first.category,true);
 const later = model([], '2026-12-16', JSON.parse(start.serialize()));
 assert.equal(later.isAlert(first),false);
 assert.equal(later.isAlert({...first,id:'hidden'}),false);
 assert.equal(later.isAlert({...first,id:'b'}),true);
 const next = {...first,id:'c',datePosted:'2026-12-16'};
 assert.equal(later.isAlert(next),true);
 assert.equal(later.isAlert({...next,category:'Air Care'}),false);
 assert.equal(later.isAlert({...next,category:'Air Care',secondaryCategories:[first.category]}),true);
 for(const datePosted of ['2026-12-14','2026-12-17',''])assert.equal(later.isAlert({...next,datePosted}),false);
 later.seen.add('c');
 const again = model([], '2026-12-16', JSON.parse(later.serialize()));
 assert.equal(again.isAlert(next),false);
 again.seen.delete('c');
 assert.equal(again.isAlert(next),true);
 again.follow(first.category,false);
 assert.equal(again.isAlert(next),false);
});
test('launch needs a separate dated product source', () => {
 const {launch}=model([],first.datePosted);
 assert.equal(launch({...first,retailerListedDate:first.datePosted,launchDate:first.datePosted}),null);
 const e={dateEvidenceDate:first.datePosted,dateEvidenceSource:'https://example.com'};
 assert.equal(launch({...e,dateEvidenceType:'Announcement'}),null);
 assert.equal(launch({...e,dateEvidenceType:'Confirmed product launch'}).date,first.datePosted);
});
test('bulk review separates count and size',()=>{
 const {packExample}=model([],first.datePosted);
 for(const name of ['(2 pack) Liners','13 gal 160ct','120 bags','pack of 3','3 rolls'])assert.equal(packExample({category:'Trash Bags',name}),true,name);
 for(const name of ['100 gallon 8 count','57 ct','1 box'])assert.equal(packExample({category:'Trash Bags',name}),false,name);
 assert.equal(packExample({category:'Dishwashing',name:'100ct tablets'}),false);
});
test('A repeated retailer or a second offer is not another retailer',()=>{
 const x={name:'13 gal drawstring bags 100ct',retailer:'Walmart',url:'https://example.com/item',merchantScope:'Home Care',datePosted:'2026-12-23'};
 const [g]=model.patterns([x,{...x,retailer:'Walmart US',url:x.url+'2'},{...x,retailer:'Costco',datePosted:'2026-12-16'},{...x,retailer:'Kroger',name:'13 gallon drawstring bags 40ct'}],'2026-12-23');
 assert.deepEqual(g.reps.map(r=>r.retailer),['Walmart','Costco']);
 assert.equal(model([],x.datePosted).packExample({name:'81 oz. bleach (2-Pack)'}),true);
});

test('unknown and imported dates remain separate from product evidence',()=>{
 const m=model([],first.datePosted);
 assert.equal(m.added(first),first.datePosted);
 for(const x of [{...first,catalogDateBasis:'Baseline import'},{},{datePosted:'2027-01-02'}])assert.equal(m.added(x),null);
 assert.equal(m.launch({launchDate:'2026',launchSource:'https://example.com'}),null);
 assert.equal(m.launch({launchDate:first.datePosted,launchSource:'unknown'}),null);
});
test('paper roll sizes, pairs and bundles are packaging signals',()=>{
 const m=model([],first.datePosted);
 for(const name of ['12 Mega Rolls','2 Double Rolls','12 Triple Rolls','Gloves (5-Pair)','Paper and towel bundle'])assert.equal(m.packExample({name}),true,name);
 for(const name of ['1 pair','1 mega roll','32 oz bottle','12 in. roller'])assert.equal(m.packExample({name}),false,name);
});
test('grouped offers count one retailer and preserve links to each offer',()=>{
 const x={id:'a',name:'13 gal drawstring bags 100 ct',retailer:'Meijer',url:'https://example.com/a',merchantScope:'Home Care',datePosted:first.datePosted};
 const [group]=model.patterns([x,{...x,id:'b',url:'https://example.com/b',catalogDateBasis:'Baseline'},{...x,id:'c',globalReference:true,retailer:'Other'}],first.datePosted);
 assert.equal(group.reps.length,1);
 assert.equal(group.matches.length,2);
});
test('patterns distinguish empty bottles, appliance cleaners and dish detergent',()=>{
 const examples=['32 oz Spray Bottle','Carpet cleaner in a 32 oz spray bottle','Dishwasher Cleaner Tablets','Dishwasher Detergent Pods','Dishwasher detergent powder alternative to pods'];
 const items=examples.map((name,i)=>({...first,name,id:String(i),merchantScope:'Home Care',retailer:'One',url:'https://example.com/'+i}));
 const groups=model.patterns(items,first.datePosted);
 assert.deepEqual(groups.map(g=>g.matches.map(x=>x.id)).flat().sort(),['0','3']);
});
