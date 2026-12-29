// These groups describe published offers. A packaging difference alone is not a launch.
function productReviewModel(items, reviewDate, state = {}, sameDay = []) {
  const dates = /^\d{4}-\d{2}-\d{2}$/;
  const seen = new Set(Array.isArray(state.seen) ? state.seen : []);
  const watches = new Map();
  for (const [category, follow] of Object.entries(state.watches || {})) {
    if (dates.test(follow?.date) && Array.isArray(follow.known)) {
      watches.set(category, {date: follow.date, known: new Set(follow.known)});
    }
  }

  function categories(product) {
    return [product.category, ...(product.secondaryCategories || [])];
  }

  function follow(category, on) {
    if (!on) return watches.delete(category);
    if (watches.has(category) || !dates.test(reviewDate)) return;
    const known = items.filter(product => categories(product).includes(category)
      && product.datePosted === reviewDate).map(product => product.id);
    watches.set(category, {date: reviewDate, known: new Set([...sameDay, ...known])});
  }

  function isAlert(product) {
    if (!watches.size || seen.has(product.id) || !dates.test(product.datePosted)
        || product.datePosted > reviewDate || /^Baseline/i.test(product.catalogDateBasis || '')) return false;
    return categories(product).some(category => {
      const watch = watches.get(category);
      return watch && (product.datePosted > watch.date
        || (product.datePosted === watch.date && !watch.known.has(product.id)));
    });
  }

  function serialize() {
    return JSON.stringify({
      seen: [...seen],
      watches: Object.fromEntries([...watches].map(([category, watch]) =>
        [category, {date: watch.date, known: [...watch.known]}]))
    });
  }

  // A migration timestamp is useful history, never a new-product signal.
  function added(product) {
    return dates.test(product.datePosted) && !/^Baseline/i.test(product.catalogDateBasis || '')
      && product.datePosted <= reviewDate ? product.datePosted : null;
  }

  function launch(product) {
    if (product.dateEvidenceType === 'Confirmed product launch' && dates.test(product.dateEvidenceDate) && /^https?:\/\//.test(product.dateEvidenceSource)) {
      return {date: product.dateEvidenceDate, source: product.dateEvidenceSource};
    }
    if (dates.test(product.launchDate) && /^https?:\/\//.test(product.launchSource)) {
      return {date: product.launchDate, source: product.launchSource};
    }
    return null;
  }

  function packExample(product) {
    const label = [product.name, product.pack, product.size].filter(Boolean).join(' ');
    if (/\b(?:bundles?|multi[ -]?pack|(?:[2-9]|[1-9]\d+)[ -]?(?:pack|pk)\b|(?:pack|case) of (?:[2-9]|[1-9]\d+)|(?:[2-9]|[1-9]\d+)[ -]+(?:(?:mega|triple|double|jumbo|giant|family|extra|large)[ -]+)*(?:pairs?|packs|rolls|boxes|bottles|cartons))\b/i.test(label)) return true;
    if (/^\s*\((?:[2-9]|[1-9]\d+) pack\)/i.test(label)) return true;
    if (product.category !== 'Trash Bags' && product.category !== 'Food Wrap & Storage') return false;
    return /\b(?:[1-9]\d{2,})[ -]?(?:ct|count|bags)\b/i.test(label);
  }

  return {seen, watches, follow, isAlert, serialize, added, launch, packExample};
}

if (typeof module !== 'undefined') module.exports = productReviewModel;

// Count retailer breadth separately from catalogue additions and launches.
// Each series uses one capacity and closure where those details are available.
function hcPatternReview(items, asOf) {
  const groups = [
    ['Bathroom', 'Toilet brushes with a holder or caddy', /\btoilet\b/i, /\bbrush(es)?\b/i, /\b(holder|caddy)\b/i],
    ['Dishwasher packs', 'Single-dose dishwasher detergent', /\bdishwasher\b/i, /\b(pacs?|pods?|tablets?|detergent packs?)\b/i, /^(?!.*\b(dishwasher cleaner|descal\w*|detergent powder)\b)/i],
    ['Dusting', 'Dusters with extendable handles', /\bdusters?\b/i, /\b(extendable|extender|telescop(?:ic|ing))\b/i],
    ['Refill bottles', '32 oz spray bottles and sprayers', /\b32\s*(?:fl\.?\s*)?oz\b/i, /\bspray(?:er)?\s+bottle\b/i, /^(?!.*\b(cleaner|ready to use|disinfectant)\b)/i],
    ['Kitchen bags', '13-gallon drawstring packs of 100 or more', /(?:13\s*[- ]?gal(?:lon)?s?\b)/i, /draw\s*string/i, /(?:\b[1-9]\d{2,}\s*[- ]?(?:ct|count|bags)\b)/i],
    ['Food storage', 'Stand-up or stand-and-fill bags and pouches', /\b(?:bags?|pouches?)\b/i, /stand[- ]?(?:up|and[- ]fill)|stand.?n.?(?:fill|stuff)/i, /freezer|sandwich|food|snack|kitchen|pouch/i],
    ['Dishwashing', 'Dish brushes and wands with soap or refill features', /\b(?:dish|dishwashing|dishwand|dishwands)\b/i, /brush|wand/i, /soap|dispens|refillable/i],
    ['Microfiber', 'Cloths dispensed from a roll', /microfiber/i, /roll|tear[- ]?(?:away|off)/i, /cloth|towel/i],
    ['Laundry', 'Multi-bottle bleach packs', /\bbleach\b/i, /\b(?:2|3|4|6)\s*[- ]?(?:pack|bottles|pk)\b|pack of [2346]\b/i, /laundry|disinfect|liquid|germicid/i],
    ['Surface care', 'All-purpose and multi-surface concentrates or tablets', /concentrate|tablets?/i, /all[- ]?purpose|multi[- ]?surface/i, /cleaner|cleaning/i]
  ];
  return groups.map(([label,description,...tests])=>{
    const merchants=new Map();
    for(const x of items){
      if(!x.retailer || x.globalReference || !/^https:\/\//.test(x.url) || x.merchantScope!=='Home Care')continue;
      const title=[x.name,x.pack].filter(Boolean).join(' ');
      if(!tests.every(r=>r.test(title)))continue;
      const key=x.retailer.trim().toLowerCase().replace(/\s+us$/,'');
      if(!merchants.has(key)) merchants.set(key,[]);
      const group=merchants.get(key);
      if(!group.some(t=>t.url===x.url))group.push(x);
    }
    const reps=[...merchants.values()].map(rows=>rows.sort((a,b)=>String(b.datePosted||'').localeCompare(a.datePosted||''))[0]);
    const matches=[...merchants.values()].flat();
    const dates=reps.filter(x=>!/^Baseline/i.test(x.catalogDateBasis||'')).map(x=>x.datePosted).filter(d=>d&&d<=asOf);
    return {label,description,reps,dates,matches};
  }).filter(g=>g.reps.length).sort((a,b)=>b.reps.length-a.reps.length);
}
if(typeof module!=='undefined')module.exports.patterns=hcPatternReview;
