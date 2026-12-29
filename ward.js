// Public Voice: ward-based views, four section tabs and admin delete
(()=>{
const admin=location.pathname.includes('admin-'),KEY=admin?'pvAdminWard':'pvWard';
const get=()=>{try{return localStorage.getItem(KEY)||''}catch(e){return''}};
const set=v=>{try{localStorage.setItem(KEY,v)}catch(e){}};
const num=v=>(String(v||'').match(/\d+/)||[''])[0];
const W=get(),mine=x=>(admin&&!W)||W==='all'?true:!!W&&num(x&&x.ward)===W;
const T=(en,ne)=>document.documentElement.lang==='ne'?ne:en;
// show only this ward's records
for(const n of ['getAllComplaints','getAllMunicipalProjects','getAllSuggestions']){
  const f=window[n];if(f)window[n]=async(...a)=>(await f(...a)).filter(mine);
}
const votes=window.getAllPriorityPollVotes,projects=window.getAllMunicipalProjects;
window.getAllPriorityPollVotes=async()=>{const ids=(await projects()).map(p=>String(p.id));return (await votes()).filter(v=>ids.includes(String(v.projectId)))};
// stamp new records with the chosen ward
if(!admin)for(const n of ['saveComplaint','addSuggestion']){const f=window[n];if(f)window[n]=x=>f({...x,ward:W==='all'?x.ward:W})}
window.addDelete=(card,type,item,index)=>{
  const b=document.createElement('button');b.type='button';b.className='pv-del';
  b.textContent=type==='poll'?'Delete poll votes':'Delete';
  b.onclick=async()=>{
    if(!await siteConfirm('Delete this item? This cannot be undone.'))return;
    try{
      if(type==='complaint')await pvDelete(item.id);
      if(type==='suggestion')await deleteSuggestion(item.id);
      if(type==='project'||type==='poll'){
        for(const v of await votes())if(String(v.projectId)===String(item.id))await pvDelete(v.id);
        if(type==='project')await deleteMunicipalProject(item.id);
      }
      if(type==='report'){item.contentReports.splice(index,1);await updateComplaint(item)}
      location.reload();
    }catch(e){alert('Could not delete.')}
  };
  card.append(b);
};
const wards=Array.from({length:32},(_,i)=>String(i+1));
const css=document.createElement('style');
css.textContent=`main button,.complaint-card button,.admin-project-card button,.admin-suggestion-card button{border-radius:8px;border:0;padding:10px 18px;margin:6px 6px 0 0;cursor:pointer}
main .pv-del{background:#c8102e!important;color:#fff}
.pv-bar{max-width:900px;margin:16px auto;padding:0 16px}.pv-bar select{width:100%;padding:12px;border-radius:8px;font:inherit}
.pv-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#e6ebf5;padding:6px;border-radius:14px;margin-top:10px}
@media(min-width:700px){.pv-tabs{grid-template-columns:repeat(4,1fr)}}
.pv-tabs button,.pv-wards button{font:600 .9rem inherit;border:0;border-radius:10px;padding:13px 6px;background:#fff;color:#0b2a5b;cursor:pointer}
.pv-tabs button[aria-pressed=true]{background:#0b2a5b;color:#fff}
.pv-wards{display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;margin-top:12px}.pv-wards button{border:1px solid #b9c3d6}
#publicVoiceMenu{display:none!important}.pv-pick{margin-top:12px}
.pv-pick .pv-toggle{width:100%;text-align:left;font:600 1.15rem inherit;padding:18px;border-radius:12px;border:2px solid #0b2a5b;background:#fff;color:#0b2a5b}
.pv-panel{margin-top:8px;padding:12px;background:#fff;border:1px solid #b9c3d6;border-radius:12px;box-shadow:0 8px 24px rgba(11,42,91,.14)}
.pv-panel[hidden]{display:none}
.pv-panel input{width:100%;box-sizing:border-box;font:inherit;font-size:1.15rem;padding:14px;border:1px solid #b9c3d6;border-radius:10px}
.pv-list{max-height:320px;overflow-y:auto;margin-top:8px}
.pv-list button{display:block;width:100%;text-align:left;font:600 1.05rem inherit;padding:15px;margin:0!important;border-radius:0!important;border-bottom:1px solid #e3e8f3!important;background:#fff;color:#0b2a5b}`;
document.head.append(css);
function el(tag,cls,parent,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;parent.append(e);return e}
function adminUI(){
  const bar=el('div','pv-bar',document.body),s=el('select','',bar);document.getElementById('bar')?.after(bar);
  s.add(new Option(T('All wards','सबै वडा'),''));wards.forEach(w=>s.add(new Option(T('Ward ','वडा ')+w,w)));
  s.value=W;s.onchange=()=>{set(s.value);location.reload()};
}
async function publicUI(){
  const sections=[...document.querySelectorAll('.content-section')];
  const bar=document.createElement('div');bar.className='pv-bar';sections[0].before(bar);
  let db,user;
  try{db=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);user=(await db.auth.getSession()).data.session?.user}catch(e){}
  let staff=false;
  if(user)staff=!!(await db.from('admins').select('role').eq('email',user.email)).data?.length;
  if(W==='all'&&!staff){set('');return location.reload()}
  const locked=user&&!staff?num((await db.from('pv_member').select('ward').maybeSingle()).data?.ward):'';
  if(locked&&locked!==W){set(locked);return location.reload()}
  const hide=()=>sections.forEach(s=>s.style.display='none');
  function chooser(){
    hide();bar.textContent='';
    el('h2','',bar,T('Choose your ward','आफ्नो वडा छान्नुहोस्'));
    if(user&&!staff)el('p','',bar,T('Your account stays linked to this ward.','तपाईंको खाता यही वडासँग जोडिन्छ।'));
    const box=el('div','pv-pick',bar);
    const toggle=el('button','pv-toggle',box,T('Select ward','वडा छान्नुहोस्')+'  ▾');toggle.type='button';
    const panel=el('div','pv-panel',box);panel.hidden=true;
    const q=el('input','',panel);q.inputMode='numeric';q.placeholder=T('Type ward number','वडा नम्बर लेख्नुहोस्');
    const list=el('div','pv-list',panel);
    const choose=async w=>{
      if(user&&!staff){
        if(!await siteConfirm(T('Link your account to Ward ','तपाईंको खाता वडा ')+w+T('? You cannot change it later.',' सँग जोड्ने? पछि बदल्न मिल्दैन।')))return;
        const r=await db.from('pv_member').insert({ward:w});if(r.error)return alert(r.error.message);
      }
      set(w);location.reload();
    };
    const draw=()=>{
      list.textContent='';
      const n=q.value.replace(/[०-९]/g,d=>'०१२३४५६७८९'.indexOf(d)).trim();
      const found=wards.filter(w=>w.startsWith(n));
      found.forEach(w=>{const b=el('button','',list,T('Ward ','वडा ')+w);b.type='button';b.onclick=()=>choose(w)});
      if(staff&&!n){const a=document.createElement('button');a.type='button';a.textContent=T('All wards','सबै वडा');a.onclick=()=>choose('all');list.prepend(a)}
      if(!found.length)el('p','',list,T('No such ward. Choose 1 to 32.','त्यस्तो वडा छैन। १ देखि ३२ छान्नुहोस्।'));
    };
    toggle.onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden){draw();q.focus()}};
    q.oninput=draw;
  }
  if(!W||(user&&!staff&&!locked))return chooser();
  el('h2','',bar,W==='all'?T('All wards','सबै वडा'):T('Ward ','वडा ')+W);
  if(!locked){const c=el('button','pv-del',bar,T('Change ward','वडा बदल्नुहोस्'));c.type='button';c.onclick=chooser}
  const tabs=el('div','pv-tabs',bar),names=[['complaints','Complaints & Reports','गुनासो र रिपोर्ट'],['work-progress','Work Progress & Public Review','कार्य प्रगति र जनसमीक्षा'],['priority-poll','Citizen Priority Poll','नागरिक प्राथमिकता मतदान'],['suggestions','Suggestions & Ideas','सुझाव र विचार']];
  const open=id=>{sections.forEach(s=>s.style.display=s.id===id?'block':'none');[...tabs.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id))};
  names.forEach(([id,en,ne])=>{const b=el('button','',tabs,T(en,ne));b.type='button';b.dataset.id=id;b.onclick=()=>open(id)});
  open(location.hash.slice(1)&&document.getElementById(location.hash.slice(1))?location.hash.slice(1):'complaints');
  // the ward is already chosen, so fill and hide the form's ward box
  document.querySelectorAll('.content-section select').forEach(s=>{
    const o=[...s.options].find(o=>num(o.textContent)===W);if(!o||s.options.length<30)return;
    const fill=()=>{s.value=o.value};fill();s.style.display='none';
    if(s.id)document.querySelector(`label[for="${s.id}"]`)?.style.setProperty('display','none');
    if(s.previousElementSibling?.tagName==='LABEL')s.previousElementSibling.style.display='none';
    s.form?.addEventListener('reset',()=>setTimeout(fill));
  });
}
addEventListener('DOMContentLoaded',admin?adminUI:publicUI);
})();
