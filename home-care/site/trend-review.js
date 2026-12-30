(function(){
 const d=window.HCTrendReview;
 const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const reviewDate=(()=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d.reviewedAt||''));if(!m)return 'Not verified';return new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});})();
 function links(ids){return ids.map(id=>{const s=d.sources[id];return '<a href="'+e(s.url)+'" target="_blank" rel="noopener noreferrer">'+e(s.label)+' ↗</a>';}).join(' · ');}
 function followUp(a){
  const update=a.updates?.at(-1);
  if(!update || update.checkedAt<=d.reviewedAt)return '';
  const sources=update.sources.map(s=>'<a href="'+e(s.url)+'" target="_blank" rel="noopener noreferrer">'+e(s.label)+' ↗</a>').join(' · ');
  return '<p><strong>Follow-up · '+e(update.checkedAt)+'</strong> '+e(update.finding)+'</p><p>'+sources+'</p>';
 }
 d.areaHTML=function(id){const a=d.areas.find(a=>a.id===id);return a?'<div class="opp-review"><h4>Fresh review · '+e(reviewDate)+'</h4><strong>'+e(a.decision)+'</strong><p>'+e(a.finding)+'</p><p>'+links(a.sources)+'</p><p class="exec-note">Sources checked '+e(reviewDate)+'. Original event dates retained.</p>'+followUp(a)+'</div>':'';};
 d.panelHTML=function(){return '<section class="ma-card hc-trend-review"><p><a href="/home-care/?edit=daily"><strong>Daily white space opportunities →</strong></a> Compare white space ideas, evidence and next steps.</p><h2>Fresh trend review · '+e(reviewDate)+'</h2><p>'+e(d.summary)+'</p><p><strong>What changed:</strong> '+e(d.whatChanged||'No material change was established in the completed review.')+'</p><details><summary>Seven areas: findings, sources and next checks</summary>'+d.areas.map(a=>'<article><h3>'+e(a.title)+' · '+e(a.priority)+' research priority</h3><p>'+e(a.finding)+'</p><p><strong>Proposal:</strong> '+e(a.concept)+'</p><p><strong>Validate next:</strong> '+e(a.next)+'</p><p>'+links(a.sources)+'</p>'+followUp(a)+'</article>').join('')+'</details><p class="exec-note">'+e(d.scope)+' '+e(d.limitations)+'</p></section>';};
})();
