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

  function launch(product) {
    if (product.dateEvidenceType === 'Confirmed product launch' && product.dateEvidenceDate && product.dateEvidenceSource) {
      return {date: product.dateEvidenceDate, source: product.dateEvidenceSource};
    }
    if (product.launchDate && product.launchSource) {
      return {date: product.launchDate, source: product.launchSource};
    }
    return null;
  }

  function packExample(product) {
    const label = [product.name, product.pack, product.size].filter(Boolean).join(' ');
    if (/\b(?:multi[ -]?pack|(?:pack|case) of (?:[2-9]|[1-9]\d+)|(?:[2-9]|[1-9]\d+)\s+(?:packs|rolls|boxes|bottles|cartons))\b/i.test(label)) return true;
    if (/^\s*\((?:[2-9]|[1-9]\d+) pack\)/i.test(label)) return true;
    if (product.category !== 'Trash Bags' && product.category !== 'Food Wrap & Storage') return false;
    return /\b(?:[1-9]\d{2,})[ -]?(?:ct|count|bags)\b/i.test(label);
  }

  return {seen, watches, follow, isAlert, serialize, launch, packExample};
}

if (typeof module !== 'undefined') module.exports = productReviewModel;
