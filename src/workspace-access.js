import {salt, digest} from './workspace-key.js?v=login-20261229b';

// This shared login controls the visible UI. Public GitHub files remain public.
const idle = 30 * 60 * 1000;
const scope = 'mc-access:' + new URL('.', location.href).pathname;
const session = scope + ':session';
let reader='';
window.__mcReadAccess=()=>opened?reader:'';
const revoke = scope + ':lock';
const encoder = new TextEncoder();
const view = document.querySelector('#workspace-content');
const screen = document.querySelector('#workspace-login');
screen.innerHTML = `
  <div class="identity">
    <div class="brand">
      <svg width="36" height="36" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#d1f3cd"/><path d="M6 24V12l10-6 10 6v12M11 24V14l5 4 5-4v10" fill="none" stroke="#123e34" stroke-width="2.3" stroke-linejoin="round"/></svg>
      Mission Companion
    </div>
    <svg class="blueprint" viewBox="0 0 400 335" fill="none" stroke="currentColor" stroke-linejoin="round" aria-hidden="true">
      <defs>
        <pattern id="windows" width="22" height="32" patternUnits="userSpaceOnUse">
          <path d="M0 28H22M4 6H18V21H4ZM11 6V21"/>
        </pattern>
        <pattern id="floor" width="48" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 0L48 24M0 24L48 0" stroke-opacity=".22"/>
        </pattern>
      </defs>
      <path d="M0 60H400V303H0Z" fill="url(#floor)" stroke="none"/>
      <g opacity=".5" stroke-dasharray="4 5"><path d="M68 30V252M200 0V330M332 10V247M-10 237L390 37M-10 37L410 247M-10 99L410 309M20 294L410 99"/></g>
      <g stroke-width="1.25" fill="#13483d">
        <path d="M26 212L201 125L374 212L199 300Z" fill="#205949"/>
        <path d="M68 108L200 42L332 108L200 174Z" fill="#2d6b56"/>
        <path d="M68 108L200 174V271L68 205Z" fill="#195143"/>
        <path d="M332 108L200 174V271L332 205Z" fill="#113e35"/>
        <path d="M68 115L200 181L332 115M82 108L200 49L318 108L200 167Z"/>
        <g transform="matrix(1 .5 0 1 68 115)"><path d="M0 0H132V89H0Z" fill="url(#windows)" stroke="none"/></g>
        <g transform="matrix(-1 .5 0 1 332 115)"><path d="M0 0H132V89H0Z" fill="url(#windows)" stroke="none"/></g>
        <path d="M142 89L202 59L261 89L201 119Z" fill="#477f64"/>
        <path d="M142 89L201 119V140L142 110ZM261 89L201 119V140L261 110Z"/>
        <path d="M155 96V116M166 101V121M177 107V127M188 113V133M216 112V132M227 106V126M238 101V121M249 95V115"/>
        <path d="M90 187L131 166L186 194L145 215Z" fill="#bce6ba"/>
        <path d="M90 187V194L145 222V215ZM145 215L186 194V201L145 222Z"/>
        <path d="M94 196V234M141 220V258M133 211V237L158 249V222M145 217V242"/>
      </g>
      <g stroke="#cdf4b6" stroke-width="1.4"><path d="M31 101V204M26 101H36M26 204H36M25 269H39M32 262V276M341 299H355M348 292V306M347 50H361M354 43V57M52 44H66M59 37V51"/></g>
    </svg>
  </div>
  <div class="entry">
    <div class="kicker"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8"><rect x="3.5" y="8" width="13" height="10" rx="2"/><path d="M6 8V6a4 4 0 018 0v2M10 12v3"/></svg> Project access</div>
    <h1>Workspace login</h1>
    <p>Enter the shared workspace password to continue.</p>
    <form method="post">
      <label for="workspace-password">Password</label>
      <div class="password-row">
        <input id="workspace-password" type="password" required maxlength="256" autocomplete="current-password" autocapitalize="none" spellcheck="false" aria-describedby="login-error">
        <button type="button" data-reveal aria-label="Show password" aria-pressed="false">
          <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3L21 21"/></svg>
        </button>
      </div>
      <div id="login-error" role="alert"></div>
      <button type="submit">Log in <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M3 10H17M11 4L17 10L11 16"/></svg></button>
    </form>
    <small>Locks after 30 minutes of inactivity.</small>
  </div>
`;
const form = screen.querySelector('form');
const field = form.querySelector('input');
const message = form.querySelector('[role=alert]');
const reveal = form.querySelector('[data-reveal]');
const submit = form.querySelector('[type=submit]');
let last = 0, timer, opened = false, generation;

function currentLock(){
  try { return localStorage.getItem(revoke) || ''; } catch { return ''; }
}
function readSession(){
  try {
    const record = JSON.parse(sessionStorage.getItem(session));
    if(record?.reader && record?.version===salt && record.generation===currentLock() &&
       record.at<=Date.now() && Date.now()-record.at<idle){reader=record.reader;return record.at;}
  } catch { /* Require login when storage is unavailable. */ }
  return 0;
}
function lock(all=false){
  if(!opened) return;
  opened=false;reader='';
  document.documentElement.style.visibility='hidden';
  clearTimeout(timer);
  try { sessionStorage.removeItem(session); } catch {}
  if(all) {
    try { localStorage.setItem(revoke, String(Date.now())); } catch {}
  }
  location.reload();
}
function check(){
  if(!opened) return;
  const remaining = last + idle - Date.now();
  if(remaining<=0 || remaining>idle || currentLock()!==generation) return lock();
  clearTimeout(timer);
  timer = setTimeout(check,remaining);
}
function recordActivity(at=Date.now()){
  last=at;
  try { sessionStorage.setItem(session,JSON.stringify({version:salt,at,generation,reader})); } catch {}
  check();
}
function openWorkspace(at){
  if(opened) return;
  generation=currentLock();
  opened=true;
  recordActivity(at);
  if(!opened) return;
  for(const event of ['pointerdown','keydown','wheel','touchstart','pointermove']){
    addEventListener(event, e=>{
      if(!e.isTrusted || !opened || Date.now()-last<5000) return;
      check();
      if(opened) recordActivity();
    },{capture:true,passive:true});
  }
  addEventListener('storage', e=>{if(e.key===revoke || e.key===null) check();});
  addEventListener('focus',check);
  document.addEventListener('visibilitychange',check);
  addEventListener('pagehide',()=>{document.documentElement.style.visibility='hidden';});
  addEventListener('pageshow',e=>{
    if(e.persisted && !readSession()) return lock();
    check();
    if(opened) document.documentElement.style.visibility='';
  });
  document.addEventListener('click',e=>{
    if(e.target.closest?.('[data-lock-workspace]')) lock(true);
  },true);
  document.title = view.dataset.title;
  const contents=view.content;
  const scripts=[...contents.querySelectorAll('script')];
  for(const script of scripts) script.remove();
  screen.remove();
  document.querySelector('#login-styles').remove();
  document.body.replaceChildren(contents);
  for(const original of scripts){
    const script=document.createElement('script');
    for(const attr of original.attributes) script.setAttribute(attr.name,attr.value);
    script.textContent=original.textContent;
    document.body.append(script);
  }
}
async function matches(password){
  const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),
    iterations:600000,hash:'SHA-256'},key,512);
  const derived=Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,'0')).join('');
  if(derived.slice(0,64)!==digest)return false;
  reader=derived.slice(64);return true;
}
reveal.addEventListener('click',()=>{
  const show=field.type==='password';
  field.type=show?'text':'password';
  reveal.setAttribute('aria-label',show?'Hide password':'Show password');
  reveal.setAttribute('aria-pressed',String(show));
  field.focus();
});
field.addEventListener('input',()=>{ message.textContent=''; field.removeAttribute('aria-invalid'); });
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(submit.disabled || opened) return;
  submit.disabled=true;
  message.textContent='Checking password…';
  field.readOnly=true;
  try {
    if(await matches(field.value)){
      field.value='';
      openWorkspace(Date.now());
      return;
    }
    field.setAttribute('aria-invalid','true');
    message.textContent='Incorrect password. Please try again.';
    field.value='';
  } catch {
    message.textContent='Login requires a compatible browser on HTTPS or localhost.';
  } finally {
    submit.disabled=false;
    field.readOnly=false;
    if(!opened) field.focus();
  }
});
const saved=readSession();
if(saved) openWorkspace(saved);
else {
  screen.hidden=false;
  document.querySelector('#login-loading').remove();
  if(matchMedia('(pointer:fine)').matches) field.focus();
}
