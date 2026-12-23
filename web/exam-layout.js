/* Visual-only helpers for the Review Pass / compact exam tiles. */
const ARCExamLayout=(()=>{
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pct=value=>Number.isFinite(value)?Math.min(100,Math.max(0,Math.round(value))):null;
 const ring=(value,empty='›')=>{
  const p=pct(value);
  return p===null?`<span class="arc-exam-ring-empty" aria-hidden="true">${escape(empty)}</span>`:`<span class="arc-exam-ring${p===100?' arc-exam-ring-done':''}" style="--arc-exam-progress:${p}%" role="img" aria-label="${p}% answered"><span>${p===100?'✓':p+'%'}</span></span>`;
 };
 const pass=(value,label='Open',detail='',locked=false)=>`<span class="arc-review-pass-stub"${locked?' aria-label="Area locked" role="img"':''}>${detail?`<span class="arc-pass-detail">${escape(detail)}</span>`:locked?'<span class="arc-pass-lock" aria-hidden="true">🔒</span>':ring(value)}<span class="arc-pass-action">${escape(label)}</span></span>`;
 const tile=(label,items,value,status,locked=false,showItems=false)=>`<span class="arc-exam-tile-copy"><strong>${escape(label)}</strong>${showItems?'<small>'+escape(items)+'</small>':''}</span><span class="arc-exam-tile-status">${locked?'<span class="arc-pass-lock" aria-hidden="true">🔒</span>':ring(value)}<small>${escape(status)}</small></span>`;
 const progress=(a,total,done=false)=>done?100:total>0&&a?.ids?.length?Math.min(100,Math.round(a.ids.filter(id=>Number.isInteger(a.answers?.[id])).length/total*100)):0;
 const enabled=()=>typeof ARCAccess!=='undefined'&&ARCAccess.examLayoutPreview?.()===true;
 // Shared learner styling, including locked membership browsing and the
 // owner's read-only reviewee mirror. Authentication/admin remain unchanged.
 const mutedSurfaces=()=>typeof ARCAccess!=='undefined'&&(ARCAccess.allowed?.()===true||ARCAccess.membershipBrowse?.()===true)&&!(typeof location!=='undefined'&&/^#(?:admin|signin|register|verify-email|forgot-password|reset-password|setup-admin|home-edit)(?:\/|$)/.test(location.hash));
 const questionIndex=(id,buttons)=>{
  const grid=`<div class="qnums">${buttons}</div>`;
  if(!enabled())return '<h3>Questions</h3>'+grid;
  const previous=typeof document==='undefined'?null:document.querySelector('.arc-question-index');
  const open=previous?.dataset.attempt===String(id)&&previous.open;
  return `<details class="arc-question-index" data-attempt="${escape(id)}"${open?' open':''}><summary>Questions</summary>${grid}</details>`;
 };
 return {ring,pass,tile,progress,enabled,mutedSurfaces,questionIndex};
})();
