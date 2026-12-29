import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {summaryColumns,summaryValue,csvText,fillSheet} from './ui-src/export-model.js';import {addReadableExport} from './readable-export-build.mjs';
const require=createRequire(new URL('./ui-src/package.json',import.meta.url)),ExcelJS=require('exceljs');
const items=[{id:'a',retailer:'Walmart',name:'Test, "quoted" product',displayPrice:'US$4.97',size:'22 fl oz',datePosted:'2026-11-01',url:'https://www.walmart.com/ip/123',image:'photos/a.webp'},{id:'b',retailer:'Amazon US',name:'=not a formula',url:'https://www.amazon.com/dp/TEST'}];
const value=(d,k)=>summaryValue(d,k,(d,k)=>d[k],d=>d.image);
test('simple CSV prioritizes product fields and keeps exact links, selections and unknowns',()=>{const csv=csvText(summaryColumns,items,value);assert.ok(csv.startsWith('\ufeff"Retailer","Brand","Product"'));assert.equal(csv.split('\r\n').length,3);assert.ok(csv.includes('Test, ""quoted"" product'));assert.ok(csv.includes("'=not a formula"));assert.ok(csv.includes('https://royhei-cpu.github.io/home-care/photos/a.webp'));assert.equal(value(items[1],'photoUrl'),'');assert.equal(value(items[1],'displayPrice'),'Not verified');assert.equal(value(items[0],'datePosted'),'2026-11-01');});
test('Excel round trip retains rows, styled filters, frozen headers and real hyperlinks',async()=>{const b=new ExcelJS.Workbook();fillSheet(b.addWorksheet('Selected products'),summaryColumns,items,value,{links:true});const full=b.addWorksheet('Full evidence');fillSheet(full,[['id','Item ID'],['datePosted','Added to catalog']],items,(d,k)=>d[k]);const reopened=new ExcelJS.Workbook();await reopened.xlsx.load(await b.xlsx.writeBuffer());const s=reopened.getWorksheet('Selected products');assert.equal(s.rowCount,3);assert.equal(s.getCell('C3').value,'=not a formula');assert.equal(s.getCell('N2').value,'Not verified');assert.equal(s.getCell('Q2').value.hyperlink,items[0].url);assert.equal(s.getCell('R2').value.hyperlink,'https://royhei-cpu.github.io/home-care/photos/a.webp');assert.equal(s.getCell('R3').value,'');assert.equal(s.views[0].ySplit,1);assert.ok(s.autoFilter);assert.ok(s.getColumn(3).width>=60);assert.equal(reopened.getWorksheet('Full evidence').getCell('B2').value,'2026-11-01');});

test('Excel embeds photos on their selected rows and retains items when a photo fails',async()=>{
 const {embedPhotos}=await import('./ui-src/export-photos.js');const book=new ExcelJS.Workbook();const sheet=book.addWorksheet('Selected products');fillSheet(sheet,[['embeddedPhoto','Item photo',20],...summaryColumns],items,(d,k)=>k==='embeddedPhoto'?'':value(d,k),{links:true});
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 const result=await embedPhotos(book,sheet,items,d=>d.id,{load:async id=>{if(id==='b')throw Error('missing');return {base64:png,width:1,height:1}}});assert.equal(result.embedded,1);assert.equal(result.failed,1);assert.equal(sheet.rowCount,3);assert.match(sheet.getCell('A3').value,/unavailable/);assert.equal(sheet.getCell('D3').value,'=not a formula');assert.equal(sheet.getCell('S2').value.hyperlink,'https://royhei-cpu.github.io/home-care/photos/a.webp');
 const restored=new ExcelJS.Workbook();await restored.xlsx.load(await book.xlsx.writeBuffer());const images=restored.getWorksheet('Selected products').getImages();assert.equal(images.length,1);assert.equal(images[0].range.tl.nativeRow,1);assert.equal(restored.model.media.length,1);
});

test('pending images retain the product with no dummy download, image link or embedded photo',async()=>{
 const {embedPhotos}=await import('./ui-src/export-photos.js');
 const {asNativeReference}=await import('./ui-src/upgrade-model.js');
 const rows=['/assets/photo-pending.svg','/home-care/global-photo-pending.svg?v=123',null].map((image,i)=>
  asNativeReference({id:'global-'+i,name:'Example '+i,image,link:'https://example.org/product/'+i}));
 assert.equal(value({...items[0],image:'/home-care/photos/label.svg'},'photoUrl'),'https://royhei-cpu.github.io/home-care/photos/label.svg');
 for(const item of rows){
  assert.equal(value(item,'photoUrl'),'');
  assert.equal(item.photoVerification,'Photo pending');
  assert.equal(item.photoSource,'');
  assert.equal(value(item,'url'),item.url);
 }
 const csv=csvText(summaryColumns,rows,value);
 assert.ok(!csv.includes('photo-pending.svg'));
 const b=new ExcelJS.Workbook(),s=b.addWorksheet('Products');
 fillSheet(s,[['embeddedPhoto','Item photo'],...summaryColumns],rows,(row,k)=>k==='embeddedPhoto'?'':value(row,k),{links:true});
 let calls=0;
 const result=await embedPhotos(b,s,rows,row=>row.image,{load:()=>{calls++;throw Error('placeholder fetched')}});
 assert.equal(calls,0);assert.equal(result.pending,3);assert.equal(result.failed,0);
 assert.equal(result.embedded,0);assert.equal(s.getImages().length,0);
 for(let i=0;i<rows.length;i++){
  assert.equal(s.getCell('A'+(i+2)).value,'Photo pending');
  assert.equal(s.getCell('S'+(i+2)).value,'');
  assert.equal(s.getCell('R'+(i+2)).value.hyperlink,rows[i].url);
 }
});
