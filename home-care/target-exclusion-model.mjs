// Shared build/browser policy. Never mutate or delete canonical observations.
export function createTargetFilter(evidence){
 const normalize=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/&/g,' and ').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 const rules=evidence.brands.flatMap(r=>[r.brand,...(r.aliases||[])].map(alias=>({key:normalize(alias),rule:r}))).sort((a,b)=>b.key.length-a.key.length);
 // Exact record bindings cover verified brands embedded mid-title without treating compatibility text as a match.
 const boundBrands=new Map(evidence.brands.flatMap(rule=>(rule.matchingRecordIds||[]).map(id=>[id,rule.brand])));
 const cleared=new Map((evidence.clearances||[]).filter(r=>r.sourceUrl&&r.checkedAt&&r.basis).flatMap(r=>(r.records||[]).map(item=>[item.id,item])));
 const exact=new Set((evidence.items||[]).flatMap(r=>[r.id,r.url].filter(Boolean)));
 function reason(item){
  if(boundBrands.has(item.id))return boundBrands.get(item.id);
  if(exact.has(item.id)||exact.has(item.url||item.link))return 'Exact item carried by Target';
  // Walmart sometimes puts the multipack count before an otherwise leading brand.
  const title=String(item.name||item.title||'').replace(/^\s*\(\s*\d+\s*[- ]?pack\s*\)\s*/i,'');
  const brands=[item.brand,item.coverageBrand].map(normalize).filter(Boolean),name=normalize(title);
  for(const {key,rule} of rules){
   // Match explicit brands or a title-leading brand, not compatibility mentions.
   // A title can start with an unrelated name, e.g. Spectrum Essentials.
   // Use the recorded brand, a verified binding or the observed product family.
   if(key==='spectrum'&&!brands.includes(key)&&!/^spectrum (?:toilet (?:paper|tissue)|tissue roller)\b/.test(name))continue;
   if(key==='premier'&&!brands.includes(key)&&!/^premier (?:brooklyn|z pro|paint|.*extension pole|.*cheese cloth)\b/.test(name))continue;
   // Solo cups and SOLO EN IBIZA fragrance are unrelated. Require tableware
   // context when Solo appears only in a title.
   if(key==='solo'&&!brands.includes(key)&&!/^solo (?!en ibiza |stove ).*\b(?:cups?|plates?|bowls?|cutlery|napkins?|straws?|lids?|forks?|knives|spoons?)\b/.test(name))continue;
   if(brands.includes(key)||((key!=='all'&&key.length>2)&&(name===key||name.startsWith(key+' '))))return rule.brand;
   if(key==='all'&&/^all (?:free clear|free and clear|unscented|laundry|stainlifter)\b/.test(name))return rule.brand;
  }
  if(evidence.requireClearance){
   const reviewed=cleared.get(item.id);
   // Bind approval to the exact retained identity. A new record, changed brand,
   // retailer, title or source must be reviewed; an ID alone is insufficient.
   if(!reviewed||['name','brand','coverageBrand','retailer','url'].some(k=>String(reviewed[k]||'')!==String(item[k]||'')))return 'Pending Target overlap review';
  }
  return null;
 }
 return {reason,isEligible:item=>!reason(item),checkedAt:evidence.checkedAt};
}
