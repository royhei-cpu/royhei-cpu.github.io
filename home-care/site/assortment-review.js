// This script runs after the native catalog and uses its screened products and selection.
(() => {
  const directory = $('category-directory');
  const grid = $('product-grid');
  if (!directory || !grid) return;
  const storageKey = 'hc-product-review-v1';
  const asOf = weeklyUpdates.checkedAt;
  const date = d => /^\d{4}-\d{2}-\d{2}$/.test(d)
    ? new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
    : 'Unknown';
  const themes = [
    {
      id: 'sprayers', name: 'Measuring a refill', feature: true,
      ids: ['HC-62122088108a','HC-4a7f59637e15'],
      finding: 'Great Value lists a dilution scale. HDX also lists a contents checklist. Compare both with the up&up refillable bottle using water. Do the markings reduce fill errors?',
      sources: [['up&up 32 oz bottle', '90377851']]
    },
    {
      id: 'scrapers', name: 'Scraping inside a pan', feature: true,
      ids: ['HC-4a976acb7677'],
      finding: 'A handheld sponge puts a scraper next to the grip. Compare reach inside a small pan with the scraper on a dishwand.',
      sources: [['Scrub Daddy dishwand', '84284930']]
    },
    {
      id: 'cloths', name: 'Dispensing a reusable cloth', feature: true,
      ids: ['HC-65874e15e72e'],
      finding: 'HDX offers washable cloths in a tear-off roll. Compare one-handed dispensing with folded cloths and measure how much space each format needs.',
      sources: [['up&up microfiber cloths', '90377949']]
    },
    {
      id: 'dustpans', name: 'Holding a dustpan steady', feature: true,
      ids: ['HC-bc758b68e149'],
      finding: 'A foot tab can steady the dustpan during sweeping. Check floor contact on wood and tile and compare storage with a clip-on pan.',
      sources: [['up&up clip-on dustpan', '90377931']]
    },
    {
      id: 'packvalue', name: 'Pack and price comparisons', feature: false,
      ids: ['HC-1cfbdf0b9af3','HC-950653462e06','HC-c52d67f8346a','HC-f273f7955026','HC-5b26bf2c4c71','HC-8e44beb3cbc5','HC-d8ca18dbdf0d','HC-ed22fdb6b765','HC-8cac8435eecf','HC-2fe9094fd8d8','HC-44a1d2a167eb'],
      finding: 'Compare unit cost within the same size, formula and function. A larger pack may take more room or cost more up front.',
      sources: [['up&up sandwich bags, 280 count','14730777'],['up&up bleach, 81 fl oz','76536622']]
    },
    {
      id: 'pouches', name: 'Labelled storage pouches', feature: true,
      ids: ['HC-a59e52333872', 'HC-b07c375fc9c8', 'HC-fe1201fc3272'],
      finding: 'Home Depot lists a three-size set of stand-up pouches with labels. Lowe’s lists one small size. Would a size mix and write-on labels make portions easier to find in a freezer?',
      sources: [['up&up 355-count variety pack', '84051678'], ['Target Plus foil pouches', '1001788192'], ['Target Plus 30-pack', '1006166315']]
    },
    {
      id: 'liners', name: 'One-at-a-time liners', feature: true,
      ids: ['HC-aee98994f26d', 'HC-c03ab0bdd1a4'],
      finding: 'Target already offers separated 4-gallon liners. Compare how easily shoppers can pull one bag from a kitchen-size roll with one hand. Count double pulls before proposing a new dispenser.',
      sources: [['up&up 4-gallon bags and staff Q&A', '94644446'], ['up&up 13-gallon bags', '94769217']]
    },
    {
      id: 'brush', name: 'Interchangeable dish tools', feature: true,
      ids: ['HC-2821a8a22aec'],
      finding: 'Target already lists refillable wands. This TikTok Shop set pairs a brush and sponge with one handle. Test whether switching heads is easier than keeping two tools, and check refill availability.',
      sources: [['OXO brush at Target', '16965145'], ['LOLA wand kit at Target', '1004779685']]
    },
    {
      id: 'basics', name: 'Familiar kitchen bags', feature: false,
      ids: ['HC-fe1818857f0a', 'HC-bc632cbe95be', 'HC-495e20e5e902'],
      finding: 'Target already sells 13-gallon drawstring bags in large packs. These listings show pack and construction choices. Check storage space, dispensing and cost per bag before prioritizing another count.',
      sources: [['up&up 160-count', '94769217'], ['up&up 100-count UltraStretch', '87823129']]
    }
  ];
  const themeById = new Map(themes.flatMap(theme => theme.ids.map(id => [id, theme])));
  const options = themes.filter(theme => theme.ids.some(id => byId.has(id)));
  // A pattern is a set of screened offers, never an estimate of sales or growth.
  const patterns = hcPatternReview(ITEMS,asOf).map(group => ({
    ...group, key:'pattern-'+group.label.toLowerCase().replace(/ /g,'-'),
    members:new Set(group.matches.map(x=>x.id)),
    added:group.matches.filter(x=>newItemIds.has(x.id) && !/^Baseline/i.test(x.catalogDateBasis||'')).length
  })).sort((a,b)=>b.added-a.added || b.reps.length-a.reps.length);
  const patternMap = new Map(patterns.map(g=>[g.key,g]));
  const categoryNames = [...new Set(ITEMS.flatMap(d => [d.category, ...(d.secondaryCategories || [])]))].filter(Boolean).sort();
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}
  let model = productReviewModel(ITEMS, weeklyUpdates.checkedAt, saved || {}, weeklyUpdates.recordedToday);
  // Show merchant-visible screened coverage, not the retained raw collection.
  const screened=ITEMS.filter(item=>!item.globalReference);
  const screenedRetailers=new Set(screened.map(item=>item.retailer).filter(Boolean)).size;
  const heading=document.querySelector('.hc-catalog-header h1') || [...document.querySelectorAll('h1')].find(n=>n.textContent.trim()==='U.S. products');
  const retained=typeof CANONICAL_ITEMS!=='undefined'?CANONICAL_ITEMS.length:null;
  if(heading?.nextElementSibling)heading.nextElementSibling.textContent=screened.length.toLocaleString('en-US')+' screened competitor listings · '+screenedRetailers+' retailers';
  const coverageNote=$('target-assortment-note');
  if(coverageNote&&retained!==null)coverageNote.textContent='Visible catalog: '+screened.length.toLocaleString('en-US')+' screened listings across '+screenedRetailers+' retailers. '+retained.toLocaleString('en-US')+' source records retained for audit. Confirmed Target and Target Plus overlaps are excluded; unchecked listings may still overlap. Coverage is collected evidence, not full retailer inventories.';
  const numericPrice=item=>[item.followupPrice,item.observedPrice,item.displayPrice,item.price].find(value=>value!==undefined&&value!==null&&/\d/.test(String(value))&&!/unknown|not (?:recorded|verified|available)|unverified/i.test(String(value)));
  const hasPrice=item=>numericPrice(item)!==undefined;
  // The observedPrice field is specifically a USD observation, separate from older saved offers.
  function priceEvidence(item){
    const observed=item.observedPrice;
    if(observed!==undefined&&observed!==null&&String(observed).trim()&&Number.isFinite(Number(observed))&&Number(observed)>0){
      return {label:new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(observed)),
        kind:'Observed price',date:item.priceObservedDate,source:item.observedPriceSource,note:item.observedPriceNote};
    }
    const candidate=numericPrice(item);
    if(candidate===undefined)return null;
    const followup=item.followupPrice===candidate;
    return {label:String(candidate),kind:followup?'Follow-up price':'Saved offer',date:followup?item.sourceCheckDate:'',source:followup?item.currentSource:'',note:item.priceBasis};
  }
  window.HCMerchantPriceEvidence=priceEvidence;
  const hasSales=item=>Boolean(item.hasSales&&item.displaySales)||Number(window.HomeCareSalesRanking?.exportValue?.(item,'salesCountValue')||0)>0;
  const setFreshSort=()=>{if($('sort')?.querySelector('option[value="newest"]'))$('sort').value='newest';};
  const panel = document.createElement('section');
  panel.className = 'hc-review';
  panel.setAttribute('aria-label', 'Review products');
  panel.innerHTML = `
    <div class="hc-review-fields">
      <label>Product focus
        <select id="hc-focus">
          <option value="all">All products</option>
          <option value="features">Features to investigate</option>
          <option value="packs">Pack &amp; price</option>
          <option value="added">Catalog additions this week</option>
          <option value="launch">Verified product launches</option>
          <option value="price-evidence">With recorded price</option>
          <option value="sales-evidence">With published sales signal</option>
          <optgroup label="Reviewed themes">${options.map(t => '<option value="'+t.id+'">'+esc(t.name)+'</option>').join('')}</optgroup>
          <optgroup label="Retailer patterns">${patterns.map(g => '<option value="'+g.key+'">'+esc(g.description)+'</option>').join('')}</optgroup>
        </select>
      </label>
      <label>Review status
        <select id="hc-seen-filter">
          <option value="all">All items</option>
          <option value="unseen">Unseen</option>
          <option value="seen">Seen</option>
          <option value="alerts">New in watched categories</option>
        </select>
      </label>
      <button type="button" id="hc-watch-toggle" aria-expanded="false" aria-controls="hc-watch-list">Watch categories</button>
    </div>
    <div id="hc-watch-list" hidden>
      <p>Choose categories for alerts on your next visit in this browser. Only additions after you start watching count. Marking an item seen clears its alert.</p>
      <div>${categoryNames.map(c => '<label><input type="checkbox" value="'+esc(c)+'"> '+esc(c)+'</label>').join('')}</div>
    </div>
    <p id="hc-unsaved" role="alert" hidden>Browser storage is unavailable. Seen items and watches will last only for this visit.</p>
    <button id="hc-alerts" type="button" hidden></button>
    <div id="hc-focus-note"></div>`;
  directory.append(panel);
  const focus = $('hc-focus'), status = $('hc-seen-filter');
  const watchButton = $('hc-watch-toggle'), watchList = $('hc-watch-list');
  const homeNotice = document.createElement('button');
  homeNotice.type = 'button';
  homeNotice.className = 'hc-home-alert';
  homeNotice.hidden = true;
  $('homecare-start')?.prepend(homeNotice);
  const bar = document.createElement('div');
  bar.className = 'hc-review-actions';
  bar.innerHTML = '<span id="hc-selection-count" aria-live="polite"></span><button id="hc-shortlist" type="button">Compare selected</button><button id="hc-download" type="button">Excel with photos / CSV</button><button type="button" id="hc-page-seen">Mark page seen</button>';
  grid.before(bar);
  const count = $('hc-selection-count');
  let currentPage = [];
  let recentPage = [];

  // A reference can be opened directly without granting eligibility to the original listing.
  let updateReference;
  const spray=CANONICAL_ITEMS.find(p=>p.id==='US-003' && p.url==='https://www.walmart.com/ip/719159398');
  if(spray && !byId.has(spray.id)){
    const note=document.createElement('aside');
    note.id='hc-cleaner';note.hidden=true;note.setAttribute('aria-labelledby','hc-cleaner-name');
    note.innerHTML=`<img width="202" height="202" loading="lazy" src="/home-care/photos/97f702e04008f2716fdf0175.jpg" alt="9 Elements Eucalyptus 18 fl oz multi-purpose cleaner with black trigger">
      <div><strong>Home Care · Product reference</strong>
      <h2 id="hc-cleaner-name">9 Elements Eucalyptus Multi-Purpose Cleaner</h2>
      <p>18 fl oz (532 mL) · U.S. · Vinegar-based cleaning spray</p>
      <p>Walmart item 719159398 could not be verified for purchase. Kroger lists the 18 oz spray, UPC 0003700095086. Pickup and delivery showed as unavailable in the Dec 29, 2026 check. Local availability may vary.</p>
      <p><a href="https://www.kroger.com/p/9-elements-eucalyptus-multi-surface-all-purpose-cleaner-vinegar-spray/0003700095086" target="_blank" rel="noopener noreferrer">View product details at Kroger ↗</a> &nbsp; <a href="/home-care/?view=catalog&amp;reference=US-003#hc-cleaner">Direct reference link</a></p>
      <small>Target lists <a href="https://www.target.com/p/-/A-84130807" target="_blank" rel="noopener noreferrer">9 Elements detergent</a>. The brand stays outside competitor picks and exports. This exact spray’s Target status is unknown.</small></div>`;
    $('search').closest('.search-row').after(note);
    const search=$('search');
    function match(){
      const q=search.value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/^(9|nine)\s*elements?\b/,'9 elements');
      if(['0003700095086','719159398','9 elements','eucalyptus'].includes(q))return true;
      return /\b(9 elements|eucalyptus)\b/.test(q) && q.split(/ +/).every(w=>['9','elements','all','purpose','cleaner','multi','multipurpose','surface','spray','eucalyptus','vinegar','18','oz','fl','532','ml','trigger','bottle','cleaning'].includes(w));
    }
    function linked(){return new URLSearchParams(location.search).get('reference')===spray.id;}
    function refreshReference(){
      const inScope=!savedOnly && focus.value==='all' && status.value==='all' &&
        ['all','Home Care'].includes($('scope').value) && ['all','Walmart','Kroger'].includes($('retailer').value) &&
        ['all',spray.category,'Surface Cleaners'].includes($('category').value) &&
        filters.every(id=>id==='sort'||$(id).value==='all') &&
        ['since','catalog-since','launch-since'].every(id=>!$(id).value);
      note.hidden=!inScope || !(linked() || match());
    }
    function releaseReference(){
      if(linked()){
        const url=new URL(location.href);url.searchParams.delete('reference');
        if(url.hash==='#hc-cleaner')url.hash='';
        history.replaceState(history.state,'',url);
      }
      refreshReference();
    }
    updateReference=refreshReference;
    search.addEventListener('input',releaseReference);
    for(const el of ['reset','empty-reset','saved'])$(el).addEventListener('click',releaseReference);
    $('retailer').addEventListener('change',releaseReference);
    document.addEventListener('homecare:viewchange',()=>queueMicrotask(()=>{
      refreshReference();
      if(linked() && document.body.dataset.homecareView==='catalog')requestAnimationFrame(()=>note.scrollIntoView({block:'center'}));
    }));
    refreshReference();
  }
  function save() {
    try {
      localStorage.setItem(storageKey, model.serialize());
      $('hc-unsaved').hidden = true;
    } catch { $('hc-unsaved').hidden = false; }
  }
  function showWatches() {
    const total = ITEMS.filter(model.isAlert).length;
    watchButton.textContent = model.watches.size ? 'Watching ' + model.watches.size + (model.watches.size === 1 ? ' category' : ' categories') : 'Watch categories';
    for (const box of watchList.querySelectorAll('input')) box.checked = model.watches.has(box.value);
    for (const button of [$('hc-alerts'), homeNotice]) {
      button.hidden = total === 0;
      button.textContent = 'Review ' + total + (total === 1 ? ' new item' : ' new items') + ' in watched categories →';
    }
  }
  function showAlerts() {
    window.HCHomecareUpgradeController?.navigate('catalog',{history:'push',scroll:false});
    reset('all', 'all');
    focus.value = 'all';
    status.value = 'alerts';
    refresh();
    requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
  }
  homeNotice.onclick = $('hc-alerts').onclick = showAlerts;
  watchButton.onclick = () => {
    watchList.hidden = !watchList.hidden;
    watchButton.setAttribute('aria-expanded', String(!watchList.hidden));
    updateReviewAddress();
  };
  watchList.addEventListener('change', event => {
    model.follow(event.target.value, event.target.checked);
    save();
    showWatches();
    refresh();
  });
  const text = {
    all: 'Search or choose a category and retailer. Use evidence filters to find recorded prices or published sales signals.',
    features: 'These examples suggest questions to test against existing Target offers. They do not establish assortment gaps or sales growth.',
    packs: 'Compare bundles, multipacks, large bag counts and reviewed price examples. Products featured for their design appear under Features to investigate.',
    added: 'Catalog additions are dated when we record them. Older products can appear here.',
    launch: 'A verified launch needs a dated source for the exact product. A catalog addition, a family announcement or a retailer listing alone does not qualify.',
    'price-evidence':'Only listings with a saved numeric price or observed price. Check the source and date; current checkout prices may differ.',
    'sales-evidence':'Only listings with a published purchase or sold-count signal. Do not combine unlike retailers, metrics or periods.'
  };
  function focusNote() {
    const active = options.filter(t => t.id === focus.value || (focus.value === 'features' && t.feature));
    const note = $('hc-focus-note');
    if (focus.value === 'features') {
      note.innerHTML = '<p>Choose a task for the Target comparison and the question to test.</p>'+active.map(t =>
        '<button type="button" data-theme="'+t.id+'">'+esc(t.name)+'</button>').join('');
    } else note.innerHTML = (text[focus.value] ? '<p>'+esc(text[focus.value])+'</p>' : '') + active.map(t =>
      '<div class="hc-theme"><strong>'+esc(t.name)+'</strong><p>'+esc(t.finding)+'</p>'+
      t.sources.map(([name, id]) => link('https://www.target.com/p/-/A-'+id, name)).join(' · ')+'</div>').join('');
    if (patternMap.has(focus.value)) {
      const group=patternMap.get(focus.value);
      note.innerHTML='<p>'+esc(group.description)+'. Compare the exact size, variant and source date. Retailer coverage alone cannot establish demand.</p>';
    }
    if (active.length) note.innerHTML += '<small>Check each source for its date and pack. Target and Target Plus checks are incomplete.</small>';
    if (status.value === 'alerts') {
      note.innerHTML += '<p>'+(model.watches.size ? 'Showing unseen additions for '+esc([...model.watches.keys()].join(', '))+'.' : 'Choose Watch categories to start receiving alerts here.')+'</p>';
    }
  }
  // Keep a link reproducible even when a theme, watch panel and status are combined.
  function updateReviewAddress(){
    const address=new URL(location.href),q=address.searchParams;
    if(q.get('view')!=='catalog')return;
    const primary=focus.value!=='all'?focus.value:!watchList.hidden?'watch':status.value;
    q.delete('review');q.delete('status');q.delete('watch');
    if(primary!=='all')q.set('review',primary);
    if(status.value!=='all' && status.value!==primary)q.set('status',status.value);
    if(!watchList.hidden && primary!=='watch')q.set('watch','1');
    if(address.href!==location.href)history.replaceState(history.state,'',address);
  }
  function refresh() {
    updateReviewAddress();
    page = 1;
    recentPage = [];
    focusNote();
    draw();
  }
  $('hc-focus-note').onclick = event => {
    const choice = event.target.closest('[data-theme]');
    if (choice) { focus.value = choice.dataset.theme; refresh(); focus.focus({preventScroll:true}); }
  };
  focus.onchange = status.onchange = refresh;
  function clear() {
    focus.value = status.value = 'all';
    recentPage = [];
    focusNote();
  }
  for (const id of ['reset', 'empty-reset', 'saved']) $(id).addEventListener('click', () => {
    clear();
    watchList.hidden=true;
    watchButton.setAttribute('aria-expanded','false');
    updateReviewAddress();
  }, true);
  function accepts(product) {
    if (status.value === 'seen' && !model.seen.has(product.id)) return false;
    if (status.value === 'unseen' && model.seen.has(product.id)) return false;
    if (status.value === 'alerts' && !model.isAlert(product)) return false;
    const group = themeById.get(product.id);
    switch (focus.value) {
      case 'all': return true;
      case 'features': return Boolean(group?.feature);
      case 'packs': return !group?.feature && (group?.id === 'packvalue' || model.packExample(product));
      case 'added': return newItemIds.has(product.id);
      case 'launch': return Boolean(model.launch(product));
      case 'price-evidence': return hasPrice(product);
      case 'sales-evidence': return hasSales(product);
      default: return patternMap.get(focus.value)?.members.has(product.id) ?? (group?.id === focus.value);
    }
  }
  let syncWeekly;
  function render(shown) {
    updateReference?.();
    syncWeekly?.();
    currentPage = shown.filter(d => !d.globalReference);
    count.textContent = picks.size ? picks.size === 1 ? '1 selected · Add another to compare or export this item' : picks.size.toLocaleString() + ' selected' : 'Select items to compare or export';
    $('hc-shortlist').hidden = $('hc-download').hidden = !picks.size;
    bar.classList.toggle('has-picks', picks.size > 0);
    const pageButton = $('hc-page-seen');
    pageButton.textContent = recentPage.length ? 'Undo mark page seen' : 'Mark page seen';
    pageButton.disabled = !recentPage.length && currentPage.every(d => model.seen.has(d.id));
    for (const product of currentPage) {
      const card = cached.get(product.id);
      if (!card) continue;
      const facts=card.querySelector('.card-facts');
      if(facts&&!facts.querySelector('.hc-merchant-price')){
        const evidence=priceEvidence(product);
        if(!facts.querySelector('.price')||evidence?.kind==='Observed price'||evidence?.kind==='Follow-up price'){
          const price=document.createElement('div');
          price.className='hc-merchant-price';
          price.textContent=evidence?evidence.kind+': '+evidence.label+(evidence.date?' · '+date(evidence.date):' · Verify source'):'Price not recorded';
          if(evidence?.source&&/^https:\/\//.test(evidence.source)){
            const source=document.createElement('a');source.href=evidence.source;source.target='_blank';source.rel='noopener noreferrer';source.textContent='Price source ↗';price.append(' · ',source);
          }
          facts.prepend(price);
        }
      }
      let toggle = card.querySelector('[data-seen]');
      if (!toggle) {
        toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'hc-seen';
        toggle.dataset.seen = product.id;
        card.querySelector('.actions').after(toggle);
        const theme = themeById.get(product.id);
        if (theme) {
          const label = document.createElement('p');
          label.className = 'hc-theme-name';
          label.textContent = theme.name;
          card.querySelector('.card-category')?.after(label);
        }
        const launch = model.launch(product);
        const info = card.querySelector('.date-history');
        if (info) info.insertAdjacentHTML('beforeend', '<p>Product launch: '+(launch ? link(launch.source, humanDate(launch.date)) : 'Unknown')+' · Listing checked: '+esc(date(product.sourceCheckDate))+'</p>');
      }
      if(!card.querySelector('.hw-check')){
        const meta=document.createElement('p');
        meta.className='hw-check';
        const launched=model.launch(product);
        meta.textContent=(model.added(product)?'Added '+date(product.datePosted):'Catalog addition unknown')+' · '+(launched?'Launched '+launched.date:'Launch date unknown')+' · '+(/out of stock|sold out|unavailable|waitlist/i.test([product.availability,product.availabilityStatus].join(' '))?'Availability uncertain':'Check local stock');
        toggle.before(meta);
      }
      const seen = model.seen.has(product.id);
      toggle.textContent = seen ? 'Seen ✓ · Mark unseen' : 'Mark seen';
      toggle.setAttribute('aria-pressed', String(seen));
    }
  }
  $('hc-shortlist').onclick = () => $('compare-selected').click();
  $('hc-download').onclick = () => $('export').click();
  grid.addEventListener('click', event => {
    const toggle = event.target.closest('[data-seen]');
    if (!toggle) return;
    const id = toggle.dataset.seen;
    if (model.seen.has(id)) model.seen.delete(id);
    else model.seen.add(id);
    recentPage = [];
    save();
    showWatches();
    draw();
    if (toggle.isConnected) toggle.focus({preventScroll:true});
  });
  $('hc-page-seen').onclick = () => {
    if (recentPage.length) {
      recentPage.forEach(id => model.seen.delete(id));
      recentPage = [];
    } else {
      recentPage = currentPage.filter(d => !model.seen.has(d.id)).map(d => d.id);
      recentPage.forEach(id => model.seen.add(id));
    }
    save();
    showWatches();
    draw();
  };
  window.addEventListener('storage', event => {
    if(event.key==='hc-merchant-picks'||event.key===null){
      // Other open tabs must use this page's screened identities, including global references.
      try{
        const savedIds=JSON.parse(localStorage.getItem('hc-merchant-picks')||'[]');
        if(Array.isArray(savedIds)){
          picks.clear();
          for(const id of savedIds)if(byId.has(id))picks.add(id);
          draw();
          document.dispatchEvent(new CustomEvent('hc-selection-change',{detail:{selectedCount:picks.size}}));
        }
      }catch{}
    }
    if (event.key !== storageKey && event.key !== null) return;
    try { model = productReviewModel(ITEMS, weeklyUpdates.checkedAt, JSON.parse(event.newValue || '{}') || {}, weeklyUpdates.recordedToday); }
    catch { return; }
    recentPage = [];
    showWatches();
    focusNote();
    draw();
  });
  // Benchmark links are comparison references only. Never add them to PICKS or ITEMS.
  function weeklyDesk(){
    const start=$('homecare-start'),hero=start?.querySelector('.hc-home-hero');
    if(!hero)return;
    const age=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?(Date.parse(asOf)-Date.parse(d))/86400000:Infinity;
    // Only these IDs may supply the corresponding claim, pack, photo or source.
    const profiles=[
      ['HC-a59e52333872','Three sizes with date labels','Storage','30 stand-up foil pouches in three sizes','1006166315','Unique Bargains 30-pack on Target Plus','Target Plus already has stand-up pouches in one size per pack. LAIFUCAM mixes three sizes and leaves room to write the date.','Test whether the labels stay legible after freezing and whether households use all three sizes.'],
      ['HC-2821a8a22aec','One handle for two cleaning jobs','Dishwashing','Gray handle with brush and replacement sponge','16965145','OXO refillable brush','Target already offers a soap brush. This kit lets the same handle take a brush or a sponge.','Can people swap heads with wet hands? Check replacement availability and the cost of each refill.'],
      ['HC-1cfbdf0b9af3','What do 13 extra bags cost?','Freezer bags','40 half-gallon freezer sliders','89977333','Hefty 27 half-gallon freezer sliders','Both bags stand up. Great Value was $4.67 for 40 on Dec 27. Hefty at Target was $3.99 for 27 on Dec 29. That is 11.7¢ versus 14.8¢ per bag.','Is a lower unit price worth 68¢ more at checkout? Compare seal strength and usable capacity.'],
      ["HC-62122088108a", "Clearer marks for refills", "Refill design", "32 oz trigger bottle with dilution scale", "90377851", "up&up spray bottle, 32 oz", "Great Value lists a dilution scale. HDX adds a contents checklist. Check the markings on the up&up bottle before proposing a change.", "Try larger fill marks and a write-on contents panel. With water, measure fill errors, spills and legibility after repeated handling."],
      ["HC-950653462e06", "One price, three dishwasher packs", "Pack value", "Original, 115 Fresh Scent dishwasher pacs", "92932795", "Cascade Platinum, Fresh, 59 count", "Walmart listed Original 115, Premium 87 and Premium Plus 66 at $13.94 each on Dec 29. That works out to 12.1¢, 16.0¢ and 21.1¢ per pac.", "Compare residue and repeat washes under the same conditions before judging cost per clean load."],

      ["HC-5b26bf2c4c71", "What does the second pack save?", "Pack value", "2 × 12 double rolls, 2,640 sheets total", "89685856", "up&up Make-A-Size, 12 triple rolls", "On Dec 28, Walmart listed two packs for $19.57. Two comparable 1,320-sheet packs bought separately cost $21.84. The $2.27 saving compares Walmart offers only.", "Can a denser roll reduce storage space? Measure sheet area, absorbency and package volume before comparing cost per use."],
      ["HC-8e44beb3cbc5", "A bigger box of sandwich bags", "Pack value", "300 double-zipper sandwich bags", "14730777", "up&up sandwich bags, 280 count", "Walmart listed 300 bags for $5.88 on Dec 27, 2026. Three 100-count boxes cost $6.84. Target already offers a similar large box. The $0.96 difference compares Walmart packs only.", "Would a compact dispenser fit more kitchen drawers? Compare box dimensions, closure durability and upfront cost with the 280-count option."],
      ["HC-d8ca18dbdf0d", "One order for kitchen and bath", "Pack format", "2 double rolls of paper towels and 12 mega rolls of toilet paper", "1007821193", "up&up Soft & Strong, 12 mega rolls", "Walmart’s $17.42 bundle cost the same as the two packs separately on Dec 25, 2026. The benefit to test is one-click restocking.", "Would households run out of both at the same time? Test a customizable pair of packs against a fixed bundle."],
      ["HC-ed22fdb6b765", "Six boxes of dryer sheets", "Pack value", "6 boxes × 180 sheets", "77678337", "up&up Fresh Linen, 250 sheets", "On Dec 26, Walmart listed one 180-sheet box at $5.94 and six at $29.59. Buying six together saves $6.05. On Dec 24, Target listed 250 sheets in a different scent for $7.99.", "Would households have space for six boxes? Test a smaller bundle against a single box for storage and upfront cost."],
      ['HC-65874e15e72e','Reusable cloths on a roll','Microfiber','50 washable cloths on a roll','90377949','up&up microfiber cloths, 3-pack','A roll lets guests pull a clean cloth at the point of use. Would a smaller roll fit a kitchen drawer?','Test whether a damp cloth tears cleanly and holds up after washing.'],
      ['HC-8cac8435eecf','Two-bottle bleach pack','Pack value','Two 81 fl oz bottles','76536622','up&up regular bleach, 81 fl oz','A two-pack can reduce the price per bottle for households with room to store it.','Compare the formulas and shelf space before requesting a quote.'],
      ['HC-4a976acb7677','A scraper built into the sponge','Dishwashing','Dual-sided silicone sponge','84284930','Scrub Daddy dishwand with scraper','The scraper sits on a handheld sponge. Target’s reference puts it on a wand. Which grip works better inside a small pan?','Compare reach, grip and cleaning time with a dishwand.'],
      ['HC-bc758b68e149','Steady a dustpan by foot','Floor care','15 in angle broom and dustpan','90377931','up&up clip-on dustpan','Guests can hold the pan down with one foot while sweeping. The Target reference clips to a broom for storage.','Test whether the lip stays flat on tile and wood.'],
      ['HC-44a1d2a167eb','Five pairs of gloves','Pack value','Reusable latex gloves, L/XL','94272194','up&up heavy-duty latex gloves, large','A multipack could let guests keep a separate pair in each room. Fit and lining can affect value.','Check whether guests prefer a mixed-size pack or five identical pairs.']
    ];
    const eligible=x=>x && !x.globalReference && x.merchantScope==='Home Care' && /^https:\/\//.test(x.url)
      && x.image && x.evidenceLevel==='Individual item link' && age(x.sourceCheckDate)>=0 && age(x.sourceCheckDate)<=28
      && age(x.targetAssortmentCheckDate)>=0 && age(x.targetAssortmentCheckDate)<=28
      && !/out of stock|unavailable|sold out|discontinued|waitlist|broken link/i.test([x.availability,x.availabilityStatus,x.verificationStatus].join(' '))
      && (!window.HCTargetExclusions||window.HCTargetExclusions.isEligible(x));

    // Never inject a record into discovery from a feature check. Only annotate screened rows.
    const latest=new Map((weeklyUpdates.featureChecks||[]).map(c=>[c.id,c]));
    const offers=new Map();
    for(const item of ITEMS){
      const check=latest.get(item.id);
      let x=item;
      if(check && check.sourceCheckDate>(item.sourceCheckDate||'') && check.sourceCheckDate<=asOf){
        x={...item,sourceCheckDate:check.sourceCheckDate,followupPrice:check.price};
        if(check.targetAssortmentCheckDate>(item.targetAssortmentCheckDate||'') && check.targetAssortmentCheckDate<=asOf){
          x.targetAssortmentSource=check.targetAssortmentSource;
          x.targetAssortmentCheckDate=check.targetAssortmentCheckDate;
        }
      }
      if(eligible(x))offers.set(x.id,x);
    }
    const groups={
      'HC-62122088108a':['HC-4a7f59637e15'],
      'HC-950653462e06':['HC-c52d67f8346a','HC-f273f7955026'],
      'HC-8cac8435eecf':['HC-2fe9094fd8d8']
    };
    const order=['HC-62122088108a','HC-4a976acb7677','HC-65874e15e72e','HC-a59e52333872','HC-2821a8a22aec','HC-bc758b68e149'];
    const live=profiles.filter(([id])=>offers.has(id) && (groups[id]||[]).every(other=>offers.has(other)));
    const features=order.map(key=>live.find(([id])=>id===key)).filter(Boolean);
    const packs=live.filter(([id])=>!order.includes(id));

    const added=ITEMS.filter(x=>newItemIds.has(x.id) && model.added(x));
    const launches=ITEMS.filter(x=>model.launch(x));
    const latestMarket=weeklyUpdates.opportunityReviews?.[0]?.signals||[];
    const ext=(url,label)=>/^https:\/\//.test(url)
      ? `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(label)}</a>` : esc(label);
    const target=(ref,name)=>ext('https://www.target.com/p/-/A-'+ref,name);
    const icon=path=>`<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    const bell=icon('M5 10a7 7 0 0 1 14 0c0 6 2 6 2 7H3c0-1 2-1 2-7M10 20q2 3 4 0');
    const arrow=icon('M4 12h16m-6-6 6 6-6 6');
    const desk=document.createElement('div');
    desk.id='hc-week';
    const tabs=[['daily','Daily white space'],['features','Features to test'],['packs','Pack & price'],['patterns','Retailer patterns']];
    const intent=new URLSearchParams(location.search);
    desk.innerHTML=`
      <div class="hw-hero">
        <div class="hw-k">Home care &nbsp; / &nbsp; ${esc(date(asOf))}</div>
        <h1 id="hc-start-title">Home Care white space</h1>
        <p>See what launched, what Target already offers and which guest needs are worth testing.</p>
        <div class="hw-stats">
          <button data-go="added"><b>${added.length}</b> catalog additions this week</button>
          ${latestMarket.length?'<button data-go="market"><b>'+latestMarket.length+'</b> market updates to review ↓</button>':launches.length?'<button data-go="launch"><b>'+launches.length+'</b> verified catalog launches</button>':'<button data-go="market">Latest white space review ↓</button>'}
          <button data-go="dates" aria-expanded="false" aria-controls="hw-dates">How dates work</button>
        </div>
      </div>
      <div id="hw-dates" hidden>
        <p><b>First seen</b> means we added the listing to this catalog. It may have been on sale for years. This week runs from ${esc(date(weeklyUpdates.since))} through ${esc(date(asOf))}, Shenzhen time. An import date cannot tell us when we first saw a product.</p>
        <p><b>First listed</b> needs a retailer source. <b>Launch</b> needs a dated source for the exact product. The launch count covers U.S. catalog records only. Market research below includes independent launches and announcements. <b>Checked</b> dates a source review. It does not confirm local stock.</p>
      </div>
      <section class="hw-merchant-search" aria-label="Quick merchant search">
        <form id="hw-quick-search" role="search">
          <label for="hw-search-term">Find a product or feature</label>
          <div><input id="hw-search-term" type="search" placeholder="Try spray bottle, refill, microfiber or dish brush" autocomplete="off"><button type="submit">Search catalog</button></div>
        </form>
        <div class="hw-quick-actions" aria-label="Quick actions">
          <button type="button" data-go="added">New this week</button>
          <button type="button" data-go="price-evidence">With recorded price</button>
          <button type="button" data-go="sales-evidence">With sales evidence</button>
          <a href="/home-care/?edit=daily&amp;history=1#hw-feed">White space history</a>
        </div>
      </section>
      <div class="hw-tools">
        <div class="hw-tabs" role="group" aria-label="Explore the assortment">${tabs.map(([key,label])=>`<button data-edit="${key}" aria-controls="hw-feed">${esc(label)}</button>`).join('')}</div>
        <div class="hw-links"><button data-go="watch">${bell}<span>Watch categories</span></button>
        <button data-go="all">Browse all products ${arrow}</button></div>
      </div>
      <div id="hw-feedback" role="status" hidden></div>
      <div id="hw-feed"></div>
      <div class="hw-end">
        <div><h2>Keep up with your categories</h2>
        <p>Watch a category to see new catalog additions on your next visit in this browser. Mark an item seen to clear its alert.</p></div>
        <div class="hw-links"><button data-go="unseen">Unseen products</button><button data-go="watch">${bell}<span>Watch categories</span></button></div>
      </div>
      <p class="hw-note">Confirmed Target and Target Plus matches are excluded. Checks are ongoing, so visible items may still overlap. Prices reflect the saved offer. Check the retailer for availability.</p>
      <div id="hw-tray" hidden><strong aria-live="polite"></strong><button data-go="compare">Compare selected</button><button data-go="export">Excel with photos / CSV</button></div>`;
    hero.replaceWith(desk);
    const feed=$('hw-feed'),tray=$('hw-tray');
    const price=x=>priceEvidence(x)?.kind==='Observed price'?priceEvidence(x).label+' · observed '+date(x.priceObservedDate):x.followupPrice?x.followupPrice+' · follow-up '+date(x.sourceCheckDate):x.displayPrice || x.price || 'Price unverified';
    function dates(x) {
      const launch=model.launch(x);
      return `<div class="hw-dates">
        <span>Catalog addition <b>${esc(date(model.added(x)))}</b></span>
        <span>Retailer first listed <b>${x.retailerListedDate && x.retailerDateSource?ext(x.retailerDateSource,date(x.retailerListedDate)):'Unknown'}</b></span>
        <span>Launch <b>${launch?ext(launch.source,date(launch.date)):'Unknown'}</b></span>
        <span>Listing checked <b>${esc(date(x.sourceCheckDate))}</b></span></div>`;
    }
    function evidence(x){
      return `<div class="hw-evidence"><b>${esc(x.retailer)} · ${esc(price(x))}</b>
        <div>${ext(x.url,x.name)}</div>${dates(x)}
        ${x.targetAssortmentSource?`<div class="hw-overlap">${ext(x.targetAssortmentSource,'Target check')} · ${esc(date(x.targetAssortmentCheckDate))} · Coverage partial</div>`:''}
        </div>`;
    }
    const controls=x=>`<div class="hw-controls" data-item="${esc(x.id)}"><button data-go="select"></button><button data-go="seen"></button><button data-go="follow"></button></div>`;
    function card([key,title,kind,pack,ref,benchmark,finding,next]){
      const product=offers.get(key);
      const examples=[key,...(groups[key]||[])].map(id=>offers.get(id));
      const retailers=[...new Set(examples.map(x=>x.retailer))].join(' + ');
      const multiple=examples.length>1;
      const captions={
        'HC-62122088108a':['Great Value · 32 oz','HDX · 32 oz'],
        'HC-950653462e06':['115 pacs','87 pacs','66 pacs'],
        'HC-8cac8435eecf':['2 × 81 fl oz','1 × 81 fl oz']
      };
      const ids=examples.map(x=>x.id).join(',');
      const bleach=key==='HC-8cac8435eecf' && product.price==='$7.96' && examples[1].price==='$4.75'
        && examples.every(x=>x.sourceCheckDate==='2026-12-23');
      if(bleach)finding='HDX listed two 81 fl oz bottles for $7.96 and one for $4.75 on Dec 23, 2026. The two-pack saved 77¢ per bottle. Compare formulas before comparing with up&up.';
      return `<article class="hw-card">
        <div class="hw-pictures">${examples.map((x,i)=>`<a class="hw-photo" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.name)}"><img src="${esc(x.image)}" alt="${esc(x.name)}">${multiple?`<span>${esc(captions[key][i])}</span>`:''}</a>`).join('')}</div>
        <div class="hw-body">
          <div class="hw-k">${esc(retailers)}</div>
          <h2>${esc(title)}</h2>
          <p>${esc(finding)}</p>
          <details><summary>Target comparison &amp; sources</summary>
            <div class="hw-proof"><div>${target(ref,benchmark)}${key==='HC-d8ca18dbdf0d'?' and '+target('79727134','up&up paper towels, 2 triple rolls')+'. Roll sizes differ.':''}</div>
            <p><b>What to test</b> &nbsp;${esc(next)}</p>
            <small>${esc(pack)} · Check local stock</small>
            ${examples.map(x=>evidence(x)+(multiple?controls(x):'')).join('')}
            ${key==='HC-d8ca18dbdf0d'?ext('https://www.walmart.com/ip/2299739407','Paper towels · $4.14')+' + '+ext('https://www.walmart.com/ip/2738621981','Toilet paper · $13.28'):''}
            </div>
          </details>
          <div class="hw-controls" data-item="${esc(key)}" data-group="${ids}"><button data-go="select"></button><button data-go="seen"></button><button data-go="follow"></button></div>
        </div>
      </article>`;
    }
    const questions={
      'Bathroom':'A holder is common to these offers. Compare how the caddy drains, whether it opens hands-free and how easily it can be cleaned.',
      'Dishwasher packs':'Separate pack size from formula tier. First compare the same formula at two counts, then evaluate cost per clean load across tiers.',
      'Dusting':'Compare the reach of the extended handle, how securely it locks and whether replacement heads are available.',
      'Refill bottles':'Compare fill marks and room to label the contents. Check how easy it is to fill each bottle without spilling.',
      'Kitchen bags':'Large counts are already common in this sample. Compare the cost per bag and how easily one bag pulls free.',
      'Food storage':'A stand-up base is familiar. Does a clearly marked date field make portions easier to identify?',
      'Dishwashing':'Compare how easily users can swap a sponge for a brush and find replacement heads.',
      'Microfiber':'Would a compact roll save space without making a damp cloth harder to tear off?',
      'Laundry':'Compare the price per ounce and the space needed to store two bottles of the same formula.',
      'Surface care':'Check the stated yield and dosing instructions before comparing the cost of a refill.'
    };
    function pattern(g){
      const n=g.reps.length;
      const thisWeek=g.added;
      return `<details class="hw-pattern"><summary>
        <span>${esc(g.label)}</span><b>${esc(g.description)}</b>
        <span>${n} retailer${n===1?'':'s'} · ${thisWeek} added this week</span>
        </summary><p>${esc(questions[g.label]||'')}</p>
        <div class="hw-examples">${g.reps.map(x=>`<div>${x.image?`<img loading="lazy" src="${esc(x.image)}" alt="">`:''}${evidence(x)}${controls(x)}</div>`).join('')}</div>
        <button data-go="${g.key}">See all ${g.members.size} matching listings ${arrow}</button>
        </details>`;
    }
    function sync(){
      tray.hidden=!picks.size;
      tray.firstElementChild.textContent=picks.size===1?'1 selected · Add another to compare or export this item':picks.size+' selected';
      for(const row of desk.querySelectorAll('[data-item]')){
        const x=byId.get(row.dataset.item);
        const ids=(row.dataset.group||x.id).split(',');
        const allSelected=ids.every(id=>picks.has(id)),allSeen=ids.every(id=>model.seen.has(id));
        const watch=model.watches.has(x.category);
        const amount=ids.length===1?'':ids.length===2?' both':' all '+ids.length;
        for(const [action,on,label] of [
          ['select',allSelected,(allSelected?'Deselect':'Select')+amount],
          ['seen',allSeen,'Mark'+amount+(allSeen?' unseen':' seen')],
          ['follow',watch,(watch?'Watching':'Watch')+' '+x.category]]){
          const button=row.querySelector('[data-go="'+action+'"]');
          button.setAttribute('aria-pressed',String(on));
          if(action==='follow'){
            button.innerHTML=bell;
            button.setAttribute('aria-label',label);
            button.title=watch?'Stop watching '+x.category:'Watch '+x.category+' for alerts here';
          }else button.textContent=label;
        }
      }
      for(const b of desk.querySelectorAll('[data-go="watch"] span'))b.textContent=model.watches.size?'Watching '+model.watches.size+' · Manage':'Watch categories';
    }
    const reviews=weeklyUpdates.opportunityReviews||[];
    const dayHref=r=>'/home-care/?edit=daily&issue='+r.date+'#hw-feed';
    const historyHref='/home-care/?edit=daily&history=1#hw-feed';
    function showHistory(){
      const newsByDay=new Map();
      for(const n of (window.ATLAS_DAILY_NEWS||[])){
        if(!/^\d{4}-\d\d-\d\d$/.test(n.date)||n.date>asOf)continue;
        if(!newsByDay.has(n.date))newsByDay.set(n.date,[]);
        newsByDay.get(n.date).push(n);
      }
      const news=[...newsByDay].sort(([a],[b])=>b.localeCompare(a));
      const newsHTML=news.map(([d,list])=>`<details class="hw-past-day"><summary>${esc(date(d))} · ${list.length} update${list.length===1?'':'s'}<small>${esc(list.map(n=>n.type).filter((v,i,a)=>a.indexOf(v)===i).join(' · '))}</small></summary>${list.map(n=>`<article><h4>${esc(n.title)}</h4><p>${esc(n.summary)}</p><small>${n.checked?'Checked '+esc(date(n.checked))+' · ':''}${(n.sources||[]).filter(s=>/^https:\/\//.test(s.url)).map(s=>ext(s.url,s.label||'Source')).join(' · ')}</small></article>`).join('')}</details>`).join('');
      feed.innerHTML=`<section class="hw-archive" aria-labelledby="hw-history-title">
        <div class="hw-record-nav"><h2 id="hw-history-title">White space history</h2>
        <a href="/home-care/?edit=daily#hw-feed">Latest review</a></div>
        <p>Open a date to revisit launches, decisions and sources. Search by date, brand or guest need. Prices reflect the review date. Current exclusions still apply.</p>
        <label>Find a review <input id="hw-find" type="search" placeholder="Topic, retailer or date" autocomplete="off"></label>
        <p role="status" id="hw-found"></p>
        <h3 id="hw-decisions">White space decisions</h3><ol>${reviews.map(r=>`<li>
          <a href="${dayHref(r)}"><time datetime="${r.date}">${esc(date(r.date))}</time>
          <b>${esc(r.scope)}</b><span>View evidence →</span></a>
          <p>${r.status==='no-change'?'No confirmed assortment gap':r.ideas.map(i=>esc(i.title)).join(' · ')}
          ${r.signals?.length?' · '+r.signals.length+' market update'+(r.signals.length===1?'':'s'):''}
          ${r.withheld?' · '+r.withheld+' withheld by current checks':''}</p>
          <div class="hw-recap">${[...(r.signals||[]),...r.ideas].map(x=>{
            const item=x.image?x:byId.get(x.references[0].id);
            return item?.image?`<a href="${dayHref(r)}"><img alt="${esc(item.name)}" src="${esc(item.image)}" loading="lazy"><span>${esc(x.name||x.title)}<small>${esc(x.decision)}</small></span></a>`:'';
          }).join('')}</div>
        </li>`).join('')}</ol>
        <div id="hw-market-log"><h3>Market updates by date</h3><p>These source notes record news, offer changes and coverage checks. Dates may refer to the original event. Only the reviews above record white space decisions.</p>${newsHTML}</div></section>`;
      const rows=[...feed.querySelectorAll('.hw-archive li')];
      const log=[...feed.querySelectorAll('.hw-past-day')];
      const logTerms=log.map((x,i)=>(news[i][0]+' '+x.textContent).toLowerCase());
      const terms=reviews.map((r,i)=>[rows[i].textContent,r.date,...(r.signals||[]).flatMap(x=>[x.title,x.brand,x.event,x.stage,x.signal,x.difference,x.rationale,x.test,...x.benchmarks.map(y=>y.label)]),...(r.rejected||[]).flatMap(x=>[x.title,x.reason,x.signal]),...r.ideas.flatMap(x=>[x.signal,x.difference,...x.references.map(y=>byId.get(y.id)?.retailer),...x.references.map(y=>y.label),...x.benchmarks.map(y=>y.label)]),...r.checks.flatMap(y=>[y.label,y.observation])].join(' ').toLowerCase());
      function find(){
        const words=$('hw-find').value.trim().toLowerCase().split(/\s+/);
        rows.forEach((row,i)=>row.hidden=!words.every(w=>terms[i].includes(w)));
        const total=rows.filter(row=>!row.hidden).length;
        log.forEach((el,i)=>el.hidden=!words.every(w=>logTerms[i].includes(w)));
        const days=log.filter(el=>!el.hidden).length;
        $('hw-decisions').hidden=!total;
        $('hw-market-log').hidden=!days;
        $('hw-found').textContent=total||days?total+' decision review'+(total===1?'':'s')+' · '+days+' market update date'+(days===1?'':'s'):'No matching reviews. Try another search.';
      }
      $('hw-find').oninput=find;find();
    }
    function showDaily(requested){
      if(new URLSearchParams(location.search).get('history')==='1')return showHistory();
      const issue=reviews.find(r=>r.date===requested)||reviews[0];
      if(!issue){
        feed.innerHTML='<p class="hw-note">No dated opportunity review is available. Browse features or pack comparisons above.</p>';
        return;
      }
      const history=reviews.length>1?`<label>Review date <select id="hw-review-day">${reviews.map(r=>`<option value="${esc(r.date)}" ${r===issue?'selected':''}>${esc(date(r.date))}</option>`).join('')}</select></label>`:'';
      const sources=rows=>rows.map(s=>`<li>${ext(s.url,s.label)} <small>Checked ${esc(date(s.checkedAt))}</small>${s.observation?'<div>'+esc(s.observation)+'</div>':''}</li>`).join('');
      const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
      const tag=issue!==reviews[0]?'Past review':issue.date<today?'Last published review':'Reviewed';
      const cards=issue.ideas.map(idea=>{
        const rows=idea.references.map(ref=>byId.get(ref.id));
        if(!rows.every((x,i)=>x && x.url===idea.references[i].listing && !x.globalReference &&
            window.HCTargetExclusions.isEligible(x)))return '';
        const ids=rows.map(x=>x.id);
        const pictures=rows.map((x,i)=>`<a class="hw-photo" href="${esc(idea.references[i].url)}" target="_blank" rel="noopener noreferrer"><img src="${esc(x.image)}" alt="${esc(x.name)}"><span>${esc(idea.references[i].label)}</span></a>`).join('');
        const controlsRow=`<div class="hw-controls" data-item="${esc(ids[0])}" data-group="${esc(ids.join(','))}"><button data-go="select"></button><button data-go="seen"></button><button data-go="follow"></button></div>`;
        return `<article class="hw-card">
          <div class="hw-pictures">${pictures}</div>
          <div class="hw-body"><div class="hw-k">${esc(idea.decision)}</div>
            <h2>${esc(idea.title)}</h2>
            <p>${esc(idea.signal)}</p>
            <div class="hw-proposal"><b>White space</b> ${esc(idea.difference)}</div>
             <div class="hw-next-test"><b>What to test next</b> ${esc(idea.test)}</div>
            <details ${requested===issue.date?'open':''}><summary>Retailer evidence &amp; Target comparisons</summary><div class="hw-proof">
              
              <p>${esc(idea.context)}</p><p>${esc(idea.limitation)}</p>
              <b>Retailer evidence</b><ul>${sources(idea.references)}</ul>
              <b>Target comparisons</b><ul>${sources(idea.benchmarks)}</ul>
              ${rows.map(x=>`<div class="hw-evidence"><b>${esc(x.retailer)} · ${esc(x.name)}</b>${dates(x)}</div>${rows.length>1?controls(x):''}`).join('')}
            </div></details>
            ${controlsRow}
          </div></article>`;
      }).join('');
      const dayIndex=reviews.indexOf(issue),previous=reviews[dayIndex+1],next=reviews[dayIndex-1];
      const market=(issue.signals||[]).map(x=>`<article class="hw-market-item">
        <div class="hw-market-photo"><a href="${esc(x.image)}" target="_blank" rel="noopener noreferrer" aria-label="Enlarge photo of ${esc(x.name)}"><img src="${esc(x.image)}" alt="${esc(x.name)}"></a></div>
        <div class="hw-market-info"><div class="hw-stage"><b class="${x.stage==='Launched'?'hw-tested':''}">${esc(x.decision)}</b><span>${esc(x.event)}</span></div>
          <h3>${esc(x.title)}</h3>
          <p><strong>${esc(x.name)}</strong> · ${esc(x.signal)}</p>
          <p><b>White space</b> ${esc(x.difference)}</p>
          <p><b>Why it matters</b> ${esc(x.rationale)}</p>
          <div class="hw-next-test"><b>What to test next</b>${esc(x.test)}</div>
          <details><summary>Evidence &amp; Target comparisons</summary><div class="hw-proof"><p>${esc(x.limitation)}</p><b>Market sources</b><ul>${sources(x.sources)}</ul><b>Target comparisons</b><ul>${sources(x.benchmarks)}</ul>${ext(x.photoSource,'Original photo · '+x.brand)}</div></details>
        </div></article>`).join('');
      const fallback=issue.status==='no-change'
        ?`<div class="hw-no-qualified"><h3>No confirmed assortment gap in this review</h3>${issue.rejected?.length?issue.rejected.map(x=>`<p><b>${esc(x.title)}</b> — ${esc(x.reason)}</p>`).join(''):'<p>Check the guest need and compare with current Target offers before pursuing a new item.</p>'}<details ${requested===issue.date?'open':''}><summary>Evidence reviewed (${issue.checks.length} sources)</summary><ul>${sources(issue.checks)}</ul></details></div>`
        :'<p>No reference set from this review passes the current product checks. See the other views above.</p>';
      feed.innerHTML=`<section aria-labelledby="hw-daily-heading">
        <div class="hw-daily-head"><div><h2 id="hw-daily-heading">Daily white space</h2>
          <p>${esc(tag)} ${esc(date(issue.date))} &nbsp;·&nbsp; ${esc(issue.scope)}</p></div>${history}
          <span>Target and Target Plus checks are partial.</span>
        </div>
        <nav class="hw-record-nav" aria-label="White space reviews">
          <a class="hw-history-link" href="${historyHref}">White space history</a>
          ${previous?'<a href="'+dayHref(previous)+'">← Earlier review</a>':''}
          <a href="${dayHref(issue)}">Link to this review</a>
          ${next?'<a href="'+dayHref(next)+'">Newer review →</a>':''}
          ${issue===reviews[0]?'':'<a href="/home-care/?edit=daily#hw-feed">Latest review</a>'}
        </nav>
        ${requested && requested!==issue.date?'<p>That date has no published review. Showing the latest.</p>':''}
        ${issue.withheld?'<p>'+issue.withheld+' findings withheld by current product checks.</p>':''}
        ${cards?`<div class="hw-grid hw-daily">${cards}</div>`:''}
        ${market?`<div class="hw-market-heading"><h3>New in the market</h3><p>Launches and announcements to investigate. Demand and assortment gaps still need validation.</p></div><div class="hw-market-grid">${market}</div>`:''}
        ${!cards?fallback:''}
        ${cards && issue.rejected?.length?`<details class="hw-rejected"><summary>${issue.rejected.length} ideas ruled out</summary><ul>${issue.rejected.map(x=>`<li><b>${esc(x.title)}</b> — ${esc(x.reason)}</li>`).join('')}</ul></details>`:''}
        <p class="hw-note">Select catalog items to compare or export. Market updates are research only. Target links are benchmarks. The review date records when we assessed the idea. Each source keeps its own date.</p>
        </section>`;
    }
    feed.addEventListener('change',event=>{
      if(event.target.id!=='hw-review-day')return;
      const url=new URL(location.href);
      url.searchParams.set('edit','daily');
      url.searchParams.set('issue',event.target.value);
      history.pushState(history.state,'',url);
      showDaily(event.target.value);sync();$('hw-review-day')?.focus({preventScroll:true});
    });

    function display(edit){
      for(const b of desk.querySelectorAll('[data-edit]'))b.setAttribute('aria-pressed',String(b.dataset.edit===edit));
      if(edit==='daily'){
        showDaily(new URLSearchParams(location.search).get('issue'));
      }else if(edit==='patterns'){
        feed.innerHTML=`<section id="hw-patterns"><p>Themes with this week’s additions appear first. Open a row for one example per retailer or browse all matching listings. Counts reflect catalog coverage. Sales growth and launch timing remain unknown.</p>${patterns.map(pattern).join('')}</section>`;
      }else{
        const isPack=edit==='packs',list=isPack?packs:features;
        feed.innerHTML=`<div class="hw-grid">${list.map(card).join('')}</div>
          <div class="hw-foot"><span>${list.length?'Examples checked within 28 days of the catalog date.':'No featured offers meet the recent source checks.'} ${isPack?'Prices and pack sizes can change.':'These ideas still need testing.'}</span>
          <button data-go="${edit}">${isPack?'See all pack comparisons':'See all features to investigate'} ${arrow}</button></div>`;
      }
      sync();
    }

    const validEdit=value=>tabs.some(([key])=>key===value)?value:'daily';
    const statuses=['unseen','seen','alerts'];
    const actions=['all','watch',...statuses,...Array.from(focus.options,o=>o.value)];
    function applyReview(action,params){
      const chosen=action==='watch'||statuses.includes(action)?'all':action;
      focus.value=actions.includes(chosen)?chosen:'all';
      const selected=statuses.includes(action)?action:params?.get('status');
      status.value=statuses.includes(selected)?selected:'all';
      watchList.hidden=action!=='watch' && params?.get('watch')!=='1';
      watchButton.setAttribute('aria-expanded',String(!watchList.hidden));
    }
    function browse(action,initial=false,searchTerm=''){
      const nav=window.HCHomecareUpgradeController;
      if(!nav){location.href='/home-care/?view=catalog&review='+encodeURIComponent(action)+'#category-directory';return;}
      if(!initial)nav.navigate('catalog',{history:'push',scroll:false});
      clear();reset('all','all');setFreshSort();
      applyReview(action,initial?intent:null);
       if(searchTerm)$('search').value=searchTerm;
      refresh();
      requestAnimationFrame(()=>{
        const dest=searchTerm?$('search'):action==='all'?directory:panel;
        dest.scrollIntoView({block:'start'});
        (searchTerm?$('search'):action==='watch'?watchButton:statuses.includes(action)?status:focus).focus({preventScroll:true});
      });
    }
    // Let native navigation finish before reading the destination and restoring its filters.
    window.addEventListener('popstate',()=>queueMicrotask(()=>{
      const params=new URLSearchParams(location.search);
      if(!params.has('view') && params.get('edit')==='daily')display('daily');
      if(params.get('view')==='catalog'){
        const action=params.get('review');
        applyReview(action,params);
        if(actions.includes(action)){reset('all','all');setFreshSort();}
        page=1; recentPage=[]; focusNote(); draw();
      }
    }));
    document.addEventListener('homecare:viewchange',({detail})=>{
      if(detail.view!=='home')return;
      queueMicrotask(()=>{
        const params=new URLSearchParams(location.search);
        const edit=validEdit(params.get('edit'));
        if(edit==='daily'||desk.querySelector('[data-edit][aria-pressed=true]')?.dataset.edit!==edit)display(edit);
      });
    });
    $('hw-quick-search').addEventListener('submit',e=>{e.preventDefault();browse('all',false,$('hw-search-term').value.trim());});
    desk.addEventListener('click',e=>{
      const btn=e.target.closest('button');if(!btn)return;
      if(btn.dataset.edit){
        const url=new URL(location.href);
        url.searchParams.set('edit',btn.dataset.edit);url.searchParams.delete('issue');url.searchParams.delete('history');
        history.replaceState(history.state,'',url);
        display(btn.dataset.edit);return;
      }
      const action=btn.dataset.go;
      if(action==='market'){
        const address=new URL(location.href);
        address.searchParams.set('edit','daily');
        address.searchParams.delete('history');
        address.searchParams.delete('issue');
        address.hash='hw-feed';
        history.pushState(history.state,'',address);
        display('daily');
        feed.scrollIntoView({block:'start'});
        return;
      }
      if(action==='dates'){
        const info=$('hw-dates');
        info.hidden=!info.hidden;btn.setAttribute('aria-expanded',String(!info.hidden));return;
      }
      if(action==='compare'){$('compare-selected').click();return;}
      if(action==='export'){$('export').click();return;}
      if(!btn.closest('[data-item]')&&actions.includes(action)){browse(action);return;}
      const row=btn.closest('[data-item]');
      if(!row)return;
      const ids=(row.dataset.group||row.dataset.item).split(',');
      if(!ids.every(id=>byId.has(id)))return;
      if(action==='select'){
        const remove=ids.every(id=>picks.has(id));
        for(const id of ids)remove?picks.delete(id):picks.add(id);
        try{localStorage.setItem('hc-merchant-picks',JSON.stringify([...picks]));}catch{}
        draw();document.dispatchEvent(new CustomEvent('hc-selection-change',{detail:{selectedCount:picks.size}}));
      }else{
        if(action==='seen'){
          const undo=ids.every(id=>model.seen.has(id));
          for(const id of ids)undo?model.seen.delete(id):model.seen.add(id);
          recentPage=[];
        }
        if(action==='follow'){
          const cat=byId.get(ids[0]).category;
          model.follow(cat,!model.watches.has(cat));
          const feedback=$('hw-feedback');
          feedback.hidden=false;
          feedback.textContent=model.watches.has(cat)?'Watching '+cat+'. Look here on your next visit in this browser for new additions.':'Stopped watching '+cat+'.';
          clearTimeout(feedback.timer);
          feedback.timer=setTimeout(()=>feedback.hidden=true,4200);
        }
        save();showWatches();focusNote();draw();
        if(!$('hc-unsaved').hidden){
          const feedback=$('hw-feedback');
          clearTimeout(feedback.timer);
          feedback.hidden=false;
          feedback.textContent=$('hc-unsaved').textContent;
        }
      }
    });
    document.addEventListener('hc-selection-change',sync);
    document.addEventListener('homecare:viewchange',sync);
    display(validEdit(intent.get('edit')));
    if(location.hash==='#hw-feed')requestAnimationFrame(()=>feed.scrollIntoView({block:'start'}));
    if(intent.get('view')==='catalog' && actions.includes(intent.get('review'))){
      const open=()=>queueMicrotask(()=>browse(intent.get('review'),true));
      if(window.HCHomecareUpgradeController)open();
      else document.addEventListener('homecare:viewchange',open,{once:true});
    }
    return sync;
  }

  window.HCReview = {accepts, render, launch: model.launch};
  showWatches();
  focusNote();
  setFreshSort();
  draw();
  for(const id of ['reset','empty-reset'])$(id)?.addEventListener('click',()=>queueMicrotask(()=>{setFreshSort();draw();}));
  syncWeekly=weeklyDesk();
})();
