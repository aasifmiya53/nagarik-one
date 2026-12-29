// Only an admin with the right role may view this page
document.documentElement.style.visibility='hidden';
(async role=>{
  try{
    const db=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
    const {data:{session}}=await db.auth.getSession();
    if(!session)return location.replace('admin.html');
    const {data,error}=await db.from('admins').select('role').eq('email',session.user.email);
    if(error||!data.some(x=>x.role===role))return location.replace('admin.html');
    document.documentElement.style.visibility='';
    document.addEventListener('click',async e=>{
      if(!e.target.closest('.logout-btn'))return;
      e.preventDefault();await db.auth.signOut();location.href='admin.html';
    });
  }catch(err){location.replace('admin.html')}
})(document.currentScript.dataset.role);
