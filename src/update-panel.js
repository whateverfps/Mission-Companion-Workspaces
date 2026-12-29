import {call,identify,signed,versionData} from './update-data.js?v=shared1';
import {sources,parseUpdate,compare} from './update-source.js?v=shared1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=s=>s?new Date(s).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'}):'';
const fmt=s=>typeof s==='object'?JSON.stringify(s):String(s??'');
const action=(id,label,primary=false,v='')=>`<button type="button" data-act="${id}" data-value="${esc(v)}" class="${primary?'primary':''}">${esc(label)}</button>`;
const title=(a,b)=>`<h3>${esc(a)}</h3><p>${esc(b)}</p>`;
const item=(a,b,c='')=>`<div class="u-entry"><div><b>${esc(a)}</b><small>${esc(b)}</small></div>${c}</div>`;
const note=(msg,warning=false)=>`<p class="u-note ${warning?'warning':''}">${esc(msg)}</p>`;
const now=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
const details=x=>[x.normalized?.title||x.title||x.name,x.status,x.start,x.finish].filter(Boolean).join(' · ');
function changes(d){
 const a=d.after||d.before;
 const row=d.id.replace(/^bedford:(?:submittal|rfi):/,'');
 return `<details><summary><strong class="u-${d.type}">${d.type}</strong> ${esc(row)} · ${esc(details(a))}</summary>${(d.fields||Object.keys(a)).filter(k=>fmt(d.after?.[k])||fmt(d.before?.[k])).map(k=>`<div class="u-field"><b>${esc(k.replace(/([A-Z])/g,' $1'))}</b><span>${esc(fmt(d.before?.[k])||'—')}</span><span>${esc(fmt(d.after?.[k])||'—')}</span></div>`).join('')}</details>`;
}
const help={rfi:'Full Procore RFI log · CSV',submittal:'Full Procore submittal register · CSV',p6:'Full Bedford Primavera P6 project · XER',plan:'CSV columns — Building, Activity, Start, Finish. Use YYYY-MM-DD.'};
export function openUpdates({local,release}){
 if(document.querySelector('dialog.mc-updates'))return;
 const dialog=document.createElement('dialog');
 dialog.className='mc-updates';dialog.setAttribute('aria-label','Project updates');
 dialog.innerHTML=`<div class="u-head"><div><small>MISSION COMPANION</small><h2>Project updates</h2></div>${action('close','Close')}</div><div class="u-body"><div data-tabs></div><div role="alert"></div><div data-content>Connecting…</div></div>`;
 document.body.append(dialog);
 dialog.showModal();
 dialog.onclose=()=>dialog.remove();
 const $=s=>dialog.querySelector(s),body=$('[data-content]'),tabs=$('[data-tabs]'),error=$('[role=alert]');
 let state,tab='home',review,secret,working=false;
 const admin=()=>state?.user.role==='admin';
 const editor=()=>admin()||state?.user.role==='contributor';
 const ready=()=>state?.version===release.version;
 const label=r=>sources[r.kind]+' · '+r.name;
 const author=r=>r.by+' · '+when(r.submitted)+' · Source dated '+r.date;
 const back=()=>action('home','Back to updates');
 const counts=()=>state.requests?.filter(r=>r.status==='pending').length||0;
 function render(next='home',msg=''){
  tab=next;review=null;error.textContent='';
  $('.u-body').scrollTop=0;
  const entries={home:'Overview',...(editor()?{new:'Submit',queue:'Review ('+counts()+')',history:'History'}:{}),...(admin()?{users:'People'}:{})};
  tabs.innerHTML=`<nav>${Object.entries(entries).map(([k,v])=>action(k,v,tab===k)).join('')}</nav>`;
  let h=msg?note(msg):'';
  if(!ready())h+=note('This tab is behind the published project. Reload before making changes.',true)+action('reload','Reload project',true);
  if(tab==='home'){
   h+=item('Bedford · Version '+state.version,state.last?'Published '+when(state.last):'Using original project files',action('refresh','Check for updates'));
   h+=Object.keys(sources).map(k=>{
     const row=state.requests?.find(r=>r.id===state.heads[k]);
     return item(sources[k],row?row.name+' · '+row.date:state.heads[k]?'Shared update':'Bundled source');
   }).join('');
   h+=title(state.user.name+' · '+state.user.role,'Only administrators can publish. Contributors can submit files for review.');
   if(admin())h+=action('check','Check shared storage')+' ';
   if(signed())h+=action('leave','Return to shared viewer');
   else h+=`<form data-access><label>Personal access key<input type="password" placeholder="Paste your administrator or contributor key" required autocomplete="off"></label><button class="primary">Use key</button></form>`;
   h+=`<div class="u-entry"><div><b>Local import</b><small>Only this browser. Shared releases take priority for updated sources.</small></div>${action('local','Import locally')}</div>`;
  }
  if(tab==='new')h+=title('Submit a full export','One source per update. The other sources stay unchanged. Review the comparison before anything is sent.')+
   `<form data-source><label>Update<select name="kind">${Object.entries(sources).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
   <label data-date>Source date<input name="date" type="date" required value="${now()}"></label><p data-help>${help.rfi}</p>
   <input aria-label="Source file" name="file" required type="file" accept=".csv">
   <p>Use only files cleared for the project team. No restricted material. Private CSV rows are excluded. The submitted content is stored with the update. Include only data approved for everyone with the shared password.</p>
   <button class="primary">Preview changes</button></form>`;
  if(tab==='queue'){
   h+=title('Pending review','Compare each proposal against the published version.');
   h+=state.requests.filter(r=>r.status==='pending').map(r=>item(label(r),author(r),action('review','Review',true,r.id))).join('')||note('No updates awaiting review.');
  }
  if(tab==='history'){
   h+=title('Release history','Restore creates a new version. The existing history stays available.');
   for(const v of [...state.history,{version:0}]){
    const src=state.requests.find(r=>r.id===v.source);
    const detail=src?label(src)+' · submitted by '+src.by:v.version?'Restored version '+v.restored:'Original project files';
    h+=item('Version '+v.version+(v.version===state.version?' · Live':''),[detail,v.actor,when(v.at)].filter(Boolean).join(' · '),admin()&&v.version<state.version?action('restore','Restore',false,v.version):'');
   }
   h+=title('Review log','Files, decisions and reviewers');
   h+=state.requests.map(r=>item(label(r)+' · '+r.status,[author(r),r.reviewer,when(r.reviewed),r.reason].filter(Boolean).join(' · '))).join('')||note('No submissions yet.');
  }
  if(tab==='users'){
   h+=title('People and permissions','Issue one personal key per person. Share it securely. Revoke a key to remove that person’s privileges.');
   if(secret)h+=`<div class="u-note"><b>Copy this key now. It appears only once.</b><input aria-label="Generated key" type="text" readonly value="${esc(secret)}">${action('copy','Copy key')}</div>`;
   secret=null;
   h+=`<form data-people><label>Name<input name="name" required maxlength="60" autocomplete="off"></label><label>Role<select name="role"><option value="contributor">Contributor</option><option value="viewer">Viewer</option><option value="admin">Administrator</option></select></label><button class="primary">Create key</button></form>`;
   h+=item('Paul · Owner','Administrator · Mac Keychain');
   h+=state.users.map(u=>item(u.name+' · '+u.role,u.disabled?'Revoked '+when(u.disabled):'Active',!u.disabled&&u.id!==state.user.id?action('revoke','Revoke',false,u.id):'')).join('');
   h+=note('The shared login still provides viewer access. Keep the owner key on the administrator’s Mac.');
  }
  body.innerHTML=h;
  if(tab==='new'){
   const form=$('[data-source]');
   form.elements.kind.onchange=()=>{
    const kind=form.elements.kind.value;
    $('[data-help]').textContent=help[kind];
    $('[data-date]').hidden=kind==='p6';
    form.elements.date.disabled=kind==='p6';
    form.elements.file.value='';form.elements.file.accept=kind==='p6'?'.xer':'.csv';
   };
  }
 }
 async function refresh(dest='home',message=''){state=await call('status');render(dest,message)}
 async function preview(source,row){
  if(!ready())throw Error('Reload the project before review.');
  const base=await versionData(source.kind,state.heads);
  const parsed=parseUpdate(source);
  const diff=compare(source.kind,base,parsed.data);
  review={source,row};
  const n=t=>diff.changes.filter(c=>c.type===t).length;
  const stale=row&&row.base!==state.version&&row.prior!==(state.heads[row.kind]||null);
  let h=title(label(source),source.date+' · '+diff.previous+' current rows · '+diff.incoming+' incoming rows');
  if(row)h+=note(author(row));
  if(stale)h+=note('A newer release exists. Reject and resubmit against the current version.',true);
  const baseDate=base.stagedAt||base.documentDate||base.summary?.projectDataDate?.slice(0,10);
  if(source.date<baseDate)h+=note('The incoming source predates the current file ('+baseDate+'). Verify the dates.',true);
  if(parsed.excluded||row?.excluded)h+=note((parsed.excluded||row.excluded)+' rows marked private were removed before upload.',true);
  if(parsed.untitled)h+=note(parsed.untitled+' records have a number but no title.',true);
  if(parsed.withheld.length)h+=note('Withheld from the register due to missing or duplicate IDs: '+parsed.withheld.map(x=>'row '+x.row+' '+x.number).join(', '),true);
  if(source.kind==='p6')h+=note(parsed.data.relationships.length+' P6 relationships · '+parsed.data.calendars.length+' calendars. Review schedule logic and calendars separately.');
  h+=`<div class="u-metrics">${['Added','Changed','Removed'].map(t=>`<div><b>${n(t)}</b>${t}</div>`).join('')}</div>`;
  if(n('Removed'))h+=note('Publishing replaces this entire source. Removed rows will disappear from the shared view. Check for a filtered export.',true);
  h+='<p>Expand a row to compare the current value (left) with the incoming value (right).</p><div data-list></div>';
  const canAct=!row||admin()&&!stale;
  if(canAct)h+=`<label class="u-check"><input type="checkbox" data-confirm> I reviewed this full export, including removals, and it is cleared for the project team.</label>`;
  h+='<div class="u-actions">'+back()+(row&&admin()?action('reject','Reject'):'')+(canAct?action(row?'approve':'submit',row?'Publish to everyone':'Submit for approval',true):'')+'</div>';
  body.innerHTML=h;
  $('.u-body').scrollTop=0;
  let shown=0;
  function more(){
   const target=$('[data-list]');target.querySelector('button')?.remove();
   target.insertAdjacentHTML('beforeend',diff.changes.slice(shown,shown+60).map(changes).join('')||note('No record field changes detected.'));
   shown+=60;
   if(shown<diff.changes.length){target.insertAdjacentHTML('beforeend','<button type="button">Show more changes</button>');target.querySelector('button').onclick=more}
  }
  more();
 }
 async function run(fn){
  if(working)return;
  working=true;error.textContent='';dialog.setAttribute('aria-busy','true');
  try{await fn()}catch(e){
   error.textContent=e.message||'Unable to complete this update.';
   if(!state)body.innerHTML=note('Shared updates are unavailable. No shared changes were made.',true)+action('refresh','Retry')+action('local','Import locally');
   $('.u-body').scrollTop=0;
  }finally{working=false;dialog.removeAttribute('aria-busy')}
 }
 dialog.onsubmit=e=>{
  e.preventDefault();const f=e.target;
  run(async()=>{
   if(f.hasAttribute('data-access')){
    state=await identify(f.querySelector('input').value.trim());render('home','Signed in as '+state.user.name);return;
   }
   if(f.hasAttribute('data-people')){
    const role=f.elements.role.value;
    if(role==='admin'&&!confirm('Give this person publishing and user management permissions?'))return;
    const res=await call('invite',{name:f.elements.name.value.trim(),role});
    state.users.push(res.user);secret=res.key;render('users');return;
   }
   const file=f.elements.file.files[0],kind=f.elements.kind.value;
   if(!file||file.size>15000000||!(kind==='p6'?/\.xer$/i:/\.csv$/i).test(file.name))throw Error('Select a '+(kind==='p6'?'P6 XER':'CSV')+' under 15 MB.');
   const text=new TextDecoder(kind==='p6'?'windows-1252':'utf-8').decode(await file.arrayBuffer());
   await preview({kind,name:file.name,date:f.elements.date.value,text});
  });
 };
 dialog.onclick=e=>{
  const btn=e.target.closest('[data-act]');if(!btn)return;
  const {act,value}=btn.dataset;
  if(act==='close'){dialog.close();return}
  run(async()=>{
   if(act==='local'){dialog.close();local();return}
   if(act==='reload'){location.reload();return}
   if(act==='refresh')return refresh();
   if(act==='check'){await call('check');render('home','Shared storage passed its read, write and version checks.');return;}
   if(act==='leave'){state=await identify('');render();return}
   if(act==='copy'){await navigator.clipboard.writeText($('[aria-label="Generated key"]').value);btn.textContent='Copied';return}
   const base=state.version;
   if(act==='revoke'){
    if(confirm('Revoke this key?')){await call('revoke',{id:value});await refresh('users','Access revoked.')}return;
   }
   if(act==='review'){
    const row=state.requests.find(r=>r.id===value);
    try{await preview(await call('read',{id:value}),row)}
    catch(err){review={row};body.innerHTML=note(err.message,true)+back()+(admin()?action('reject','Reject'):'')}
    return;
   }
   if(act==='reject'){
    const reason=prompt('Reason for rejecting this update');if(reason===null)return;
    await call('reject',{id:review.row.id,reason,base});await refresh('queue','Proposal rejected.');return;
   }
   if(act==='submit'||act==='approve'){
    if(!$('[data-confirm]')?.checked)throw Error('Confirm the review before continuing.');
    if(act==='submit'){
     await call('submit',{...review.source,base});await refresh('queue','Submitted. The shared version stays unchanged until approval.');return;
    }
    const {id,fingerprint}=review.row;
    await call('approve',{base,id,fingerprint});location.reload();return;
   }
   if(act==='restore'){
    if(confirm('Restore all sources to version '+value+' for everyone? The release history will be retained.')){
     await call('restore',{version:Number(value),base});location.reload();
    }return;
   }
   if(['queue','history','users','home','new'].includes(act))await refresh(act);
  });
 };
 run(()=>refresh());
}
