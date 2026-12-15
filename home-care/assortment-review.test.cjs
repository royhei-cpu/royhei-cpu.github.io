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
