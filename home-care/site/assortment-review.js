// This script runs after the native catalog and uses its screened products and selection.
(() => {
  const directory = $('category-directory');
  const grid = $('product-grid');
  if (!directory || !grid) return;
  const storageKey = 'hc-product-review-v1';
  const themes = [
    {
      id: 'pouches', name: 'Labelled storage pouches', feature: true,
      ids: ['HC-a59e52333872', 'HC-b07c375fc9c8', 'HC-fe1201fc3272'],
      finding: 'Home Depot lists a three-size set of stand-up pouches with labels. Lowe’s lists one small size. Would a size mix and write-on labels make portions easier to find in a freezer?',
      sources: [['up&up 355-count variety pack', '84051678'], ['Target Plus foil pouches', '1001788192']]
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
  const categoryNames = [...new Set(ITEMS.flatMap(d => [d.category, ...(d.secondaryCategories || [])]))].filter(Boolean).sort();
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}
  let model = productReviewModel(ITEMS, weeklyUpdates.checkedAt, saved || {}, weeklyUpdates.recordedToday);
  const panel = document.createElement('section');
  panel.className = 'hc-review';
  panel.setAttribute('aria-label', 'Review products');
  panel.innerHTML = `
    <div class="hc-review-fields">
      <label>Product focus
        <select id="hc-focus">
          <option value="all">All products</option>
          <option value="features">Features to investigate</option>
          <option value="packs">Bulk and multipacks</option>
          <option value="added">Added to catalog this week</option>
          <option value="launch">Verified product launches</option>
          <optgroup label="Reviewed themes">${options.map(t => '<option value="'+t.id+'">'+esc(t.name)+'</option>').join('')}</optgroup>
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
  bar.innerHTML = '<span id="hc-selection-count" aria-live="polite"></span><button id="hc-shortlist" type="button">Compare selected</button><button id="hc-download" type="button">Export Excel with photos or CSV</button><button type="button" id="hc-page-seen">Mark page seen</button>';
  grid.before(bar);
  const count = $('hc-selection-count');
  let currentPage = [];
  let recentPage = [];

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
    window.HCHomecareUpgradeController?.show('catalog');
    reset('all', 'all');
    focus.value = 'all';
    status.value = 'alerts';
    refresh();
    directory.scrollIntoView({block: 'start'});
  }
  homeNotice.onclick = $('hc-alerts').onclick = showAlerts;
  watchButton.onclick = () => {
    watchList.hidden = !watchList.hidden;
    watchButton.setAttribute('aria-expanded', String(!watchList.hidden));
  };
  watchList.addEventListener('change', event => {
    model.follow(event.target.value, event.target.checked);
    save();
    showWatches();
    refresh();
  });
  const text = {
    all: 'Choose Features to investigate for a shortlist grouped by customer task. Use Bulk and multipacks to compare pack sizes separately.',
    features: 'These examples suggest questions to test against existing Target offers. They do not establish assortment gaps or sales growth.',
    packs: 'Includes explicit multipacks and offers with multiple rolls, boxes or bottles, plus bag listings labelled 100 count or more. Verify the pack on the listing.',
    added: 'Catalog additions are dated when we record them. Older products can appear here.',
    launch: 'Only product-specific launches with a date and a source qualify. Family announcements and new listings are tracked separately.'
  };
  function focusNote() {
    const active = options.filter(t => t.id === focus.value || (focus.value === 'features' && t.feature));
    const note = $('hc-focus-note');
    note.innerHTML = (text[focus.value] ? '<p>'+esc(text[focus.value])+'</p>' : '') + active.map(t =>
      '<div class="hc-theme"><strong>'+esc(t.name)+'</strong><p>'+esc(t.finding)+'</p>'+
      t.sources.map(([name, id]) => link('https://www.target.com/p/-/A-'+id, name)).join(' · ')+'</div>').join('');
    if (active.length) note.innerHTML += '<small>Examples checked 15 December 2026. Target coverage is partial.</small>';
    if (status.value === 'alerts') {
      note.innerHTML += '<p>'+(model.watches.size ? 'Showing unseen additions for '+esc([...model.watches.keys()].join(', '))+'.' : 'Choose Watch categories to start receiving alerts here.')+'</p>';
    }
  }
  function refresh() {
    page = 1;
    recentPage = [];
    focusNote();
    draw();
  }
  focus.onchange = status.onchange = refresh;
  function clear() {
    focus.value = status.value = 'all';
    recentPage = [];
    focusNote();
  }
  for (const id of ['reset', 'empty-reset', 'saved']) $(id).addEventListener('click', clear, true);
  function accepts(product) {
    if (status.value === 'seen' && !model.seen.has(product.id)) return false;
    if (status.value === 'unseen' && model.seen.has(product.id)) return false;
    if (status.value === 'alerts' && !model.isAlert(product)) return false;
    const group = themeById.get(product.id);
    switch (focus.value) {
      case 'all': return true;
      case 'features': return Boolean(group?.feature);
      case 'packs': return model.packExample(product);
      case 'added': return newItemIds.has(product.id);
      case 'launch': return Boolean(model.launch(product));
      default: return group?.id === focus.value;
    }
  }
  let syncWeekly;
  function render(shown) {
    syncWeekly?.();
    currentPage = shown.filter(d => !d.globalReference);
    count.textContent = picks.size ? picks.size.toLocaleString() + ' selected' : 'Select items to compare or export';
    $('hc-shortlist').hidden = $('hc-download').hidden = !picks.size;
    bar.classList.toggle('has-picks', picks.size > 0);
    const pageButton = $('hc-page-seen');
    pageButton.textContent = recentPage.length ? 'Undo mark page seen' : 'Mark page seen';
    pageButton.disabled = !recentPage.length && currentPage.every(d => model.seen.has(d.id));
    for (const product of currentPage) {
      const card = cached.get(product.id);
      if (!card) continue;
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
        if (info) info.insertAdjacentHTML('beforeend', '<p>Added to catalogue: '+esc(product.datePosted || 'Unknown')+' · Product launch: '+(launch ? link(launch.source, humanDate(launch.date)) : 'Unknown')+'</p>');
      }
      if(!card.querySelector('.hw-check')){
        const meta=document.createElement('p');
        meta.className='hw-check';
        const launched=model.launch(product);
        meta.textContent='Added '+(product.datePosted||'date unknown')+' · '+(launched?'Launched '+launched.date:'Launch date unknown')+' · '+(/out of stock|sold out|unavailable|waitlist/i.test([product.availability,product.availabilityStatus].join(' '))?'Check availability':'Confirm local stock');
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
    const asOf=weeklyUpdates.checkedAt;
    const age=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?(Date.parse(asOf)-Date.parse(d))/86400000:Infinity;
    const date=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'Unknown';
    const profiles=[
      ["HC-62122088108a", "Can shoppers read the fill line?", "Refill design", "32 oz trigger bottle with dilution scale", "90377851", "up&up spray bottle, 32 oz", "Target already has a refillable bottle. Walmart describes a dilution scale on Great Value. Home Depot lists a scale and a contents grid on HDX.", "Compare the three bottles with water. Measure fill errors, spills and whether users can still read the markings after repeated handling."],
      ["HC-950653462e06", "Same price, different pac counts", "Pack value", "Original, 115 Fresh Scent dishwasher pacs", "92932795", "Cascade Platinum, Fresh, 59 count", "Walmart listed Original 115, Premium 87 and Premium Plus 66 at $13.94 each on Dec 29. That works out to 12.1¢, 16.0¢ and 21.1¢ per pac.", "Compare residue and repeat washes under the same conditions before judging cost per clean load."],

      ["HC-5b26bf2c4c71", "What does the second pack save?", "Pack value", "2 × 12 double rolls, 2,640 sheets total", "89685856", "up&up Make-A-Size, 12 triple rolls", "On Dec 28, Walmart listed two packs for $19.57. Two comparable 1,320-sheet packs bought separately cost $21.84. The $2.27 saving compares Walmart offers only.", "Can a denser roll reduce storage space? Measure sheet area, absorbency and package volume before comparing cost per use."],
      ["HC-8e44beb3cbc5", "A bigger box of sandwich bags", "Pack value", "300 double-zipper sandwich bags", "14730777", "up&up sandwich bags, 280 count", "Walmart listed 300 bags for $5.88 on Dec 27, 2026. Three 100-count boxes cost $6.84. Target already offers a similar large box. The $0.96 difference compares Walmart packs only.", "Would a compact dispenser fit more kitchen drawers? Compare box dimensions, closure durability and upfront cost with the 280-count option."],
      ["HC-d8ca18dbdf0d", "One order for kitchen and bath", "Pack format", "2 double rolls of paper towels and 12 mega rolls of toilet paper", "1007821193", "up&up Soft & Strong, 12 mega rolls", "Walmart’s $17.42 bundle cost the same as the two packs separately on Dec 25, 2026. The benefit to test is one-click restocking.", "Would households run out of both at the same time? Test a customizable pair of packs against a fixed bundle."],
      ["HC-ed22fdb6b765", "Six boxes of dryer sheets", "Pack value", "6 boxes × 180 sheets", "77678337", "up&up Fresh Linen, 250 sheets", "On Dec 26, Walmart listed one 180-sheet box at $5.94 and six at $29.59. Buying six together saves $6.05. On Dec 24, Target listed 250 sheets in a different scent for $7.99.", "Would households have space for six boxes? Test a smaller bundle against a single box for storage and upfront cost."],
      ['HC-65874e15e72e','Tear-off microfiber','Format','50 washable cloths on a roll','90377949','up&up microfiber cloths, 3-pack','A roll lets guests pull a clean cloth at the point of use. Would a smaller roll fit a kitchen drawer?','Test whether a damp cloth tears cleanly and holds up after washing.'],
      ['HC-8cac8435eecf','Two-bottle bleach pack','Pack value','Two 81 fl oz bottles','76536622','up&up regular bleach, 81 fl oz','A two-pack can reduce the price per bottle for households with room to store it.','Compare the formulas and shelf space before requesting a quote.'],
      ['HC-4a976acb7677','Sponge with a scraper','Tool design','Dual-sided silicone sponge','84284930','Scrub Daddy dishwand with scraper','The scraper sits on a handheld sponge. Target’s reference puts it on a wand. Which grip works better inside a small pan?','Compare reach, grip and cleaning time with a dishwand.'],
      ['HC-bc758b68e149','Step-on dustpan','Ease of use','15 in angle broom and dustpan','90377931','up&up clip-on dustpan','Guests can hold the pan down with one foot while sweeping. The Target reference clips to a broom for storage.','Test whether the lip stays flat on tile and wood.'],
      ['HC-44a1d2a167eb','Five pairs of gloves','Pack value','Reusable latex gloves, L/XL','94272194','up&up heavy-duty latex gloves, large','A multipack could let guests keep a separate pair in each room. Fit and lining can affect value.','Check whether guests prefer a mixed-size pack or five identical pairs.']
    ];
    const eligible=x=>x && !x.globalReference && x.merchantScope==='Home Care' && /^https:\/\//.test(x.url)
      && x.image && x.evidenceLevel==='Individual item link' && age(x.sourceCheckDate)>=0 && age(x.sourceCheckDate)<=28
      && age(x.targetAssortmentCheckDate)>=0 && age(x.targetAssortmentCheckDate)<=28
      && !/out of stock|unavailable|sold out|discontinued|waitlist|broken link/i.test([x.availability,x.availabilityStatus,x.verificationStatus].join(' '))
      && (!window.HCTargetExclusions||window.HCTargetExclusions.isEligible(x));
    const candidates=ITEMS.filter(eligible);
    const byName=(pattern,category)=>candidates.filter(x=>pattern.test(x.name)&&(!category||category.test(x.name))).sort((a,b)=>String(b.datePosted||'').localeCompare(a.datePosted||''))[0];
    // A refreshed matching offer can replace the same use case, never an unrelated item.
    const recurring=[
      [/microfiber/i,/tear[ -]?(?:away|off)|cloth roll/i,'Microfiber by the roll','Format','90377949','up&up microfiber cloths, 3-pack','Dispensing cloths from a roll could save space at the sink.','Test how easily one sheet tears away.'],
      [/13\s*[- ]?gal/i,/\b[1-9]\d{2,}\s*[- ]?(?:ct|count|bags)\b/i,'Kitchen bag multipacks','Pack value','94769217','up&up 13-gallon bags, 160-count','Target already has a large pack. Does this offer save space or lower the cost per bag?','Compare the closure and film thickness at the same capacity.'],
      [/dish|kitchen/i,/scrap(?:er|ing)/i,'Integrated scraper','Tool design','84284930','Scrub Daddy dishwand with scraper','A built-in scraper could reduce tool changes at the sink.','Compare the grip and reach against the Target wand.'],
      [/step[ -]?on/i,/dust ?pan/i,'Step-on dustpan','Ease of use','90377931','up&up clip-on dustpan','Holding a pan with one foot may make it easier to sweep without bending.','Check floor contact and storage space.'],
      [/latex/i,/reusable/i,'Reusable gloves','Fit and value','94272194','up&up heavy-duty latex gloves, large','Size, cuff length and the number of pairs can change the value to a household.','Compare lining and fit before comparing cost per pair.'],
      [/pouch|food storage|freezer bag/i,/stand[- ]?up|write[- ]?on/i,'Freezer organization','Storage','84051678','up&up variety pack, 355-count','A label or a stand-up format could help guests find leftovers.','Check label legibility after freezing.']
    ];
    const list=profiles.filter(p=>eligible(byId.get(p[0])) && candidates.some(d=>d.id===p[0]));
    for(const [test,feature,title,kind,ref,compare,benefit,next] of recurring){
      const x=byName(test,feature);
      if(!x||!x.datePosted||age(x.datePosted)<0||age(x.datePosted)>6||list.some(p=>p[0]===x.id))continue;
      list.push([x.id,title,kind,x.pack||x.name,ref,compare,benefit,next]);
    }
    const featured=list.sort((a,b)=>Number(age(byId.get(b[0]).datePosted)<=6)-Number(age(byId.get(a[0]).datePosted)<=6)).slice(0,5);
    const desk=document.createElement('div');desk.id='hc-week';
    const patterns=hcPatternReview(ITEMS,asOf);
    const ext=(url,label)=>/^https:\/\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a>':esc(label);
    const recent=featured.filter(p=>age(byId.get(p[0]).datePosted)<=6).length;
    desk.innerHTML=`
      <div class="hw-head"><div><p class="hw-k">HOME CARE &nbsp; / &nbsp; ${esc(date(asOf))}</p><h1 id="hc-start-title">This week’s opportunities</h1></div>
      <a class="hc-start-primary" data-homecare-view="catalog" href="/home-care/?view=catalog#category-directory">Browse all products ↗</a></div>
      <div class="hw-tools"><span>${recent} of ${featured.length} picks added in the last 7 days</span><button data-go="patterns">Compare retailer patterns</button><button data-go="watch">Watch categories</button><button data-go="unseen">Unseen products</button></div>
      <div class="hw-work"><div class="hw-list" aria-label="Weekly picks">${featured.map(([id,title,kind],i)=>{
        const x=byId.get(id);
        return '<button data-week="'+i+'" aria-pressed="false"><img src="'+esc(x.image)+'" alt=""><span><small>'+esc(kind)+'</small><b>'+esc(title)+'</b><small>'+esc(x.retailer)+'<span class="hw-mark"></span></small></span></button>';
      }).join('')}</div><div id="hw-detail" aria-live="polite"></div></div>
      <div id="hw-tray" hidden><strong></strong><button data-go="compare">Compare selected</button><button data-go="export">Export Excel with photos or CSV</button></div>
      <p class="hw-note">We screen for Target matches. These ideas still need review. A catalogue addition records when we found a listing. Only a dated launch source confirms a new product.</p>
      <section id="hw-patterns" aria-labelledby="hw-pattern-title" tabindex="-1"><h2 id="hw-pattern-title">What are retailers offering in common?</h2>
      <p>Each row groups similar listings by feature. Open it to see one example per retailer. A shared offer alone cannot tell us whether demand or distribution is growing.</p>
      ${patterns.map(g=>'<details><summary><b>'+esc(g.label)+'</b><span>'+esc(g.description)+'</span><strong>'+(g.reps.length===1?'One retailer':g.reps.length+' retailers')+'</strong></summary><div class="hw-examples">'+g.reps.map(x=>'<div><b>'+esc(x.retailer)+'</b>'+ext(x.url,x.name)+'<small>Added '+esc(date(x.datePosted))+' · Launch '+esc(model.launch(x)?date(model.launch(x).date):'unknown')+' · '+esc(x.displayPrice||x.price||'Price unverified')+'</small></div>').join('')+'</div></details>').join('')}
      <div class="hw-tools"><button data-go="packs">Browse bulk packs</button><button data-go="launch">Confirmed launches</button><button data-go="added">Recent additions</button><a href="/home-care/help.html">Quick guide ↗</a></div></section>`;
    hero.replaceWith(desk);
    let active=0;
    const detail=$('hw-detail'),tray=$('hw-tray');
    function sync(){
      tray.hidden=!picks.size;
      tray.firstElementChild.textContent=picks.size+' selected';
      const id=featured[active]?.[0];
      for(const btn of desk.querySelectorAll('[data-week]')){
        const index=Number(btn.dataset.week),key=featured[index][0];
        btn.setAttribute('aria-pressed',String(index===active));
        btn.querySelector('.hw-mark').textContent=(model.seen.has(key)?' · Seen':'')+(picks.has(key)?' · Selected':'');
      }
      if(!id)return;
      for(const [name,on,label,off] of [['select',picks.has(id),'Remove selection','Select item'],['seen',model.seen.has(id),'Mark unseen','Mark seen'],['follow',model.watches.has(byId.get(id).category),'Unfollow category','Follow category']]){
        const b=desk.querySelector('[data-go="'+name+'"]');
        if(b){b.textContent=on?label:off;b.setAttribute('aria-pressed',String(on));}
      }
      const w=desk.querySelector('[data-go="watch"]');
      w.textContent=model.watches.size?'Watching '+model.watches.size+' · Manage':'Watch categories';
    }
    function display(){
      if(!featured.length){
        desk.querySelector('.hw-list').hidden=true;
        detail.innerHTML='<h2>Awaiting fresh evidence</h2><p>No recent offers meet the shortlist checks. Browse the catalogue or check the retailer patterns below.</p>';
        sync();return;
      }
      const [id,title,kind,pack,ref,benchmark,benefit,next]=featured[active];
      const x=byId.get(id),launch=model.launch(x);
      const single=byId.get('HC-2fe9094fd8d8');
      const bleach=id==='HC-8cac8435eecf' && eligible(single) && single.price==='$4.75' && x.price==='$7.96' && x.sourceCheckDate==='2026-12-23' && single.sourceCheckDate===x.sourceCheckDate;
      const cost=bleach?'$7.96 for two · $3.98 each':id==='HC-44a1d2a167eb'&&x.price==='$8.48'?'$8.48 for five · $1.70 per pair':x.displayPrice||x.price||'Price unverified';
      detail.innerHTML=`<div class="hw-photo"><img src="${esc(x.image)}" alt="${esc(x.name)}"></div>
        <div class="hw-copy"><p class="hw-k">${esc(x.retailer)} &nbsp; / &nbsp; ${esc(x.category)}</p>
        <h2>${esc(title)}</h2><p>${ext(x.url,x.name)}</p>
        <p class="hw-value">${esc(cost)}</p>
        ${bleach?'<p><b>16% less per bottle</b> than the '+ext(single.url,'$4.75 HDX single')+'. Both are 81 fl oz per bottle. One retailer’s pack options.</p>':''}
        ${id==='HC-d8ca18dbdf0d'?'<p>'+ext('https://www.walmart.com/ip/Great-Value-Ultra-Strong-Paper-Towels-White-2-Double-Rolls/2299739407','Paper towels · $4.14')+' + '+ext('https://www.walmart.com/ip/Great-Value-Ultra-Strong-Toilet-Paper-12-Mega-Rolls/2738621981','Toilet paper · $13.28')+'</p>':''}
        <p><b>Target comparison</b> &nbsp;${ext('https://www.target.com/p/-/A-'+ref,benchmark)}${id==='HC-d8ca18dbdf0d'?' and '+ext('https://www.target.com/p/-/A-79727134','up&up paper towels, 2 triple rolls')+'. Roll sizes differ.':''}${bleach?' ($4.99 on Dec 23, 2026). Compare pack sizes only. Formulas differ.':''}</p>
        <p>${esc(benefit)}</p><p><b>Next check</b> &nbsp;${esc(next)}</p>
        <div class="hw-buttons"><button data-go="select"></button><button data-go="seen"></button><button data-go="follow"></button></div>
        <div class="hw-info">Added ${esc(date(x.datePosted))} · ${launch?ext(launch.source,'Launched '+date(launch.date)):'Launch date unknown'}<br>Listing checked ${esc(date(x.sourceCheckDate))} · ${/in stock/i.test(x.availabilityStatus||'')?'Check stock for your location':'Local stock unverified'}
        <br>${ext(x.targetAssortmentSource||'','Check Target overlap')} · ${esc(date(x.targetAssortmentCheckDate))}</div></div>`;
      sync();
    }
    function browse(action){
      const nav=window.HCHomecareUpgradeController;
      if(!nav){location.href='/home-care/?view=catalog&review='+action+'#category-directory';return;}
      nav.navigate('catalog',{history:'push',scroll:false});
      reset('all','all');clear();
      if(action==='watch'){watchList.hidden=false;watchButton.setAttribute('aria-expanded','true');}
      else if(action==='unseen')status.value='unseen';
      else focus.value=action;
      refresh();
      requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
    }
    desk.addEventListener('click',e=>{
      const btn=e.target.closest('button');if(!btn)return;
      if(btn.hasAttribute('data-week')){
        active=Number(btn.dataset.week);display();
        if(matchMedia('(max-width:760px)').matches)detail.scrollIntoView({block:'nearest'});
        return;
      }
      const action=btn.dataset.go,id=featured[active]?.[0];
      if(action==='patterns'){$('hw-patterns').focus();$('hw-patterns').scrollIntoView();return;}
      if(action==='compare'){$('compare-selected')?.click();return;}
      if(action==='export'){$('export')?.click();return;}
      if(['watch','unseen','added','launch','packs'].includes(action)){browse(action);return;}
      if(!id)return;
      if(action==='select'){
        picks.has(id)?picks.delete(id):picks.add(id);
        try{localStorage.setItem('hc-merchant-picks',JSON.stringify([...picks]));}catch{}
        draw();document.dispatchEvent(new CustomEvent('hc-selection-change',{detail:{selectedCount:picks.size}}));
      }else{
        if(action==='seen'){model.seen.has(id)?model.seen.delete(id):model.seen.add(id);recentPage=[];}
        if(action==='follow'){const cat=byId.get(id).category;model.follow(cat,!model.watches.has(cat));}
        save();showWatches();focusNote();draw();
      }
      sync();
    });
    document.addEventListener('hc-selection-change',sync);
    document.addEventListener('homecare:viewchange',sync);
    display();
    const intent=new URLSearchParams(location.search).get('review');
    if(['watch','unseen','added','launch','packs'].includes(intent))
      window.addEventListener('load',()=>{if(window.HCHomecareUpgradeController)browse(intent);},{once:true});
    return sync;
  }

  window.HCReview = {accepts, render, launch: model.launch};
  showWatches();
  focusNote();
  draw();
  syncWeekly=weeklyDesk();
})();
