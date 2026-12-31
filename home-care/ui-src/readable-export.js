import ExcelJS from 'exceljs';
import {embedPhotos,loadPhoto} from './export-photos.js';
import {summaryColumns,summaryValue,csvText,fillSheet} from './export-model.js';
function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
window.HCReadableExport={open({selected,fields,headers,value,photo}){
 document.getElementById('hc-export-dialog')?.remove();
 const dialog=document.createElement('dialog');dialog.id='hc-export-dialog';dialog.setAttribute('aria-labelledby','hc-export-title');dialog.style.cssText='border:1px solid #cbd6cc;border-radius:18px;padding:28px;max-width:520px;width:calc(100% - 40px);color:#254333;background:#fafbf7;box-sizing:border-box';
 dialog.innerHTML='<h2 id="hc-export-title" style="margin-top:0">Export '+selected.length+' selected item'+(selected.length===1?'':'s')+'</h2><p>Choose a format. Every option includes your full selection.</p><div style="display:grid;gap:12px"><button id="hc-export-excel" type="button">Formatted Excel — recommended</button><button id="hc-export-simple" type="button">Simple CSV — key product details</button><button id="hc-export-full" type="button">Full evidence CSV — all columns</button></div><p style="font-size:13px">Excel includes a shortlist with one photo per item and a separate evidence sheet. CSV includes links to the photos. If a photo fails to load, retry the Excel download.</p><p id="hc-export-status" role="status"></p><button id="hc-export-close" type="button">Close</button>';
 document.body.append(dialog);dialog.showModal();dialog.querySelector('#hc-export-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());
 const summary=(item,key)=>summaryValue(item,key,value,photo);
 const allFields=[...new Set([...summaryColumns.map(c=>c[0]),...fields,'photoUrl'])];const evidence=allFields.map(key=>[key,key==='size'?'Original size field':headers[key]||summaryColumns.find(c=>c[0]===key)?.[1]||key,32]);
 const fullValue=(item,key)=>key==='image'?summary(item,'photoUrl'):summaryColumns.some(c=>c[0]===key)?summary(item,key):value(item,key);
 const status=dialog.querySelector('#hc-export-status');
 const csv=(label,fields,getValue,name)=>{
  try{
   download(csvText(fields,selected,getValue),name,'text/csv;charset=utf-8');
   status.textContent=label+' download started. '+selected.length+' item'+(selected.length===1?'':'s')+' with product and photo links.';
  }catch{status.textContent='Could not prepare '+label+'. Please retry.'}
 };
 const simple=dialog.querySelector('#hc-export-simple'),full=dialog.querySelector('#hc-export-full');
 simple.onclick=()=>csv('Simple CSV',summaryColumns,summary,'Home_Care_Selected_Items.csv');
 full.onclick=()=>csv('Full evidence CSV',evidence,fullValue,'Home_Care_Selected_Full_Evidence.csv');
 dialog.querySelector('#hc-export-excel').onclick=async()=>{const button=dialog.querySelector('#hc-export-excel'),status=dialog.querySelector('#hc-export-status');simple.disabled=full.disabled=button.disabled=true;status.textContent='Preparing workbook…';try{const book=new ExcelJS.Workbook();book.creator='Homecare';const shortlist=book.addWorksheet('Selected products');fillSheet(shortlist,[['embeddedPhoto','Item photo',20],...summaryColumns],selected,(item,key)=>key==='embeddedPhoto'?'':summary(item,key),{links:true});shortlist.views=[{state:'frozen',ySplit:1,xSplit:4}];const photoResult=await embedPhotos(book,shortlist,selected,item=>summary(item,'photoUrl'),{load:async url=>{try{return await loadPhoto(url)}catch{return await loadPhoto(url)}},onProgress:(done,total)=>{status.textContent='Adding photos '+done+' of '+total+'…'}});if(photoResult.embedded!==selected.length){status.textContent='Excel paused. '+(selected.length-photoResult.embedded)+' item photo(s) could not be embedded. Check your connection and retry. Your selection is saved.';return;}fillSheet(book.addWorksheet('Full evidence'),evidence,selected,fullValue);const notes=book.addWorksheet('Read me');notes.columns=[{width:110}];['Homecare selected products','Selected products: key details, clickable product/photo/source links, frozen header and filters.','Full evidence: retained date, source, scope and verification columns. Original observations are not refreshed by export.','Prices retain their saved currency and pack wording. Unknown values are not zero.','Item photos are embedded in Selected products. CSV contains links only.','Catalog addition, retailer first available and source-check dates are distinct.'].forEach(t=>notes.addRow([t]));notes.eachRow(r=>{r.alignment={wrapText:true};r.height=32});download(await book.xlsx.writeBuffer(),'Home_Care_Selected_Items.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');status.textContent=[
  'Excel download started.',
  photoResult.embedded+' item photo'+(photoResult.embedded===1?'':'s')+' embedded.',
  photoResult.pending?photoResult.pending+' pending.':'',
  photoResult.failed?photoResult.failed+' unavailable. See photo links.':''
 ].filter(Boolean).join(' ')}catch(e){status.textContent='Could not prepare Excel. Use one of the CSV options.'}finally{simple.disabled=full.disabled=button.disabled=false}};
}};
