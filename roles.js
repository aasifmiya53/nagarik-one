// admin.html: show only what this admin's role allows
(()=>{
  const panel=document.getElementById('panel');
  panel.querySelectorAll('a[href="admin-dashboard.html"]').forEach(a=>a.parentElement.remove());
  const box=document.createElement('div');panel.prepend(box);
  const tools=[...panel.children].filter(e=>e.id==='f'||e.id==='list'||e.tagName==='H2');
  async function apply(){
    tools.forEach(e=>e.style.display='none');box.textContent='';
    if(panel.hidden)return;
    const {data:{session}}=await db.auth.getSession();if(!session)return;
    const {data}=await db.from('admins').select('role').eq('email',session.user.email);
    const has=r=>(data||[]).some(x=>x.role===r);
    if(has('notices'))tools.forEach(e=>e.style.display='');
    if(has('publicvoice'))return location.replace('admin-dashboard.html');
    if(has('opportunity')&&!has('notices'))return location.replace('admin-opportunity.html');
    if(has('health')&&!has('notices'))return location.replace('admin-health.html');
    if(has('flood')&&!has('notices'))return location.replace('admin-flood.html');
    if((data||[]).length&&!has('notices'))box.textContent='The dashboard for your department is not built yet.';
    if(!(data||[]).length)box.textContent='This account has no admin access.';
  }
  new MutationObserver(apply).observe(panel,{attributes:true,attributeFilter:['hidden']});
  apply();
})();
