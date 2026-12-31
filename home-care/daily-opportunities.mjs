import assert from 'node:assert/strict';

// The ledger is editorial. A catalog import or deployment must never generate an issue.
export function dailyReviews(ledger, items, targetFilter, asOf) {
  const available=new Map(items.filter(x=>!x.globalReference && targetFilter.isEligible(x)).map(x=>[x.id,x]));
  const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0,10)===d;
  const hasText=x=>typeof x==='string' && x.trim().length>0;
  const dates=new Set();
  assert(Array.isArray(ledger.reviews),'Daily reviews must be an array');
  return ledger.reviews.map(({date,status,scope,ideas,checks=[],notPromoted=[],signals=[]})=>{
    assert(validDate(date) && !dates.has(date),'Invalid or repeated review date '+date);
    dates.add(date);
    assert(hasText(scope) && Array.isArray(ideas) && Array.isArray(checks),'Missing daily scope or evidence');
    assert((status==='reviewed' && ideas.length) ||
      (status==='no-change' && !ideas.length && checks.length),'Use dated evidence even for a no-change day');
    function verify(source,benchmark=false){
      const url=new URL(source.url);
      assert(url.protocol==='https:' && !url.username && !url.password && hasText(source.label));
      if(benchmark)assert(/(^|\.)target\.com$/i.test(url.hostname),'Benchmarks must link to Target');
      assert(validDate(source.checkedAt) && source.checkedAt<=date,'Bad source check date');
    }
    checks.forEach(s=>verify(s));
    assert(Array.isArray(notPromoted),'Rejected ideas must be an array');
    const rejected=notPromoted.map(x=>{assert(hasText(x?.idea?.title)&&hasText(x?.reason),'Rejected idea needs title and reason');return {title:x.idea.title,reason:x.reason,signal:x.idea.signal||''};});
    if(status==='no-change')assert(checks.some(s=>s.checkedAt===date),'Missing same-day checks');
    const signalIds=new Set();
    assert(Array.isArray(signals));
    const market=signals.filter(x=>{
      assert([x.id,x.brand,x.name,x.event,x.title,x.signal,x.difference,x.rationale,x.test,x.limitation,x.decision].every(hasText),'Incomplete market review');
      assert(!signalIds.has(x.id),'Duplicate market signal');
      signalIds.add(x.id);
      assert(['Launched','Announced','First observed','Changed'].includes(x.stage),'Unknown launch stage');
      if(x.stage==='Launched')assert(validDate(x.launchDate)&&x.launchDate<=date,'Launch requires an event date');
      else assert(!x.launchDate,'Keep planned and observed dates separate from launch dates');
      assert(/^market-photos\/[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(x.image)&&!/(?:placeholder|pending)/i.test(x.image),'Missing local item photo');
      assert(new URL(x.photoSource).protocol==='https:','Photo source required');
      assert(x.sources?.length && x.benchmarks?.length && x.sources.some(s=>s.url===x.url&&s.checkedAt===date),'Missing same-day market evidence');
      x.sources.forEach(s=>verify(s));
      x.benchmarks.forEach(s=>verify(s,true));
      assert(x.benchmarks.some(s=>s.checkedAt===date),'Refresh the Target comparison');
      return targetFilter.isEligible(x);
    });
    const screened=ideas.filter(idea=>{
      const {decision,title,signal,difference,test,context,limitation,references,benchmarks}=idea;
      assert([decision,title,signal,difference,test,context,limitation].every(hasText),'Incomplete daily decision');
      assert(references.length && benchmarks.length && new Set(references.map(r=>r.id)).size===references.length);
      references.forEach(s=>verify(s));
      benchmarks.forEach(s=>verify(s,true));
      assert([...references,...benchmarks].some(s=>s.checkedAt===date),'No source checked on decision date');
      // If even one reference changes identity or is excluded, suppress the entire comparison.
      return references.every(ref=>{
        const x=available.get(ref.id);
        return x && x.url===ref.listing && x.image && x.evidenceLevel==='Individual item link'
          && new URL(ref.url).hostname===new URL(x.url).hostname
          && !/out of stock|unavailable|sold out|discontinued|waitlist|broken link/i.test([x.availability,x.availabilityStatus,x.verificationStatus].join(' '));
      });
    });
    return {date,status,scope,ideas:screened,signals:market,withheld:ideas.length-screened.length+signals.length-market.length,checks,rejected};
  }).filter(x=>x.date<=asOf).sort((a,b)=>b.date.localeCompare(a.date));
}

