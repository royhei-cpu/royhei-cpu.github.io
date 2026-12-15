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
  bar.innerHTML = '<span id="hc-selection-count" aria-live="polite"></span><button id="hc-shortlist" type="button">Compare selected</button><button id="hc-download" type="button">Export Excel or CSV</button><button type="button" id="hc-page-seen">Mark page seen</button>';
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
  function render(shown) {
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
        if (info) info.insertAdjacentHTML('beforeend', '<p>Product launch: '+(launch ? link(launch.source, humanDate(launch.date)) : 'Not verified')+'</p>');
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
  window.HCReview = {accepts, render, launch: model.launch};
  showWatches();
  focusNote();
  draw();
})();
