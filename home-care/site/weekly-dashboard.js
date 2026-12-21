/* Home Care weekly navigation helper. Current factual review content is rendered from directory-news.json. */
(()=>{
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const section=document.getElementById('weekly-updates');
if(!section)return;

/* The dated news feed owns this section. Remove the retired legacy weekly dashboard,
   merchant-review tables and white-space shortcut so stale panels cannot reappear. */
section.innerHTML='';

const directory=document.createElement('section');
directory.id='category-directory';
directory.setAttribute('aria-label','Browse categories');
const cats=[...new Set(ITEMS.filter(d=>d.merchantScope==='Home Care').map(d=>d.categoryLabel))].sort();
const adjacent=new Set(ITEMS.filter(d=>d.merchantScope!=='Home Care'&&!cats.includes(d.categoryLabel)).map(d=>d.categoryLabel).sort());
directory.innerHTML='<h2>Browse categories</h2><p>Choose a category, then narrow the results by retailer or product focus.</p><div class="category-links">'+[...new Set(['All Home Care',...cats,...adjacent])].map(c=>`<button type="button" data-category-jump="${esc(c)}" aria-pressed="false">${esc(c)}${adjacent.has(c)?' · Home / adjacent':''}</button>`).join('')+'</div>';
section.after(directory);

const historicalCoverage=document.getElementById('coverage');
if(historicalCoverage)historicalCoverage.hidden=true;

directory.addEventListener('click',event=>{
  const b=event.target.closest('[data-category-jump]');
  if(!b)return;
  const cat=b.dataset.categoryJump;
  reset($('retailer').value,adjacent.has(cat)?'Home / adjacent references':'Home Care');
  if(cat!=='All Home Care'){
    $('category').value=cat;
    draw();
  }
  sync();
});

function sync(){
  const selected=$('category').value==='all'?'All Home Care':$('category').value;
  for(const b of directory.querySelectorAll('[data-category-jump]')){
    b.setAttribute('aria-pressed',String(b.dataset.categoryJump===selected&&($('scope').value==='Home Care'||($('scope').value==='Home / adjacent references'&&adjacent.has(b.dataset.categoryJump)))));
  }
}

new MutationObserver(sync).observe($('status'),{childList:true});
sync();
})();
