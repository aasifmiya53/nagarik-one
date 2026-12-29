// Public Voice data, stored in Supabase so every device sees it
const STORE_NAME="complaint",PROJECT_STORE="project",POLL_VOTE_STORE="vote",SETTINGS_STORE="setting",SUGGESTION_STORE="suggestion";
const pvdb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY),pvBlobs=new Map();
const pvCheck=r=>{if(r.error)throw new Error(r.error.message);return r.data};
const now=()=>new Date().toISOString();
async function pvList(kind){
  const rows=pvCheck(await pvdb.from('pv').select().eq('kind',kind).order('id'));
  return Promise.all(rows.map(async r=>{
    const item={...r.data,id:r.id};
    if(item.mediaPath){
      if(!pvBlobs.has(item.mediaPath)){const url=pvdb.storage.from('pv').getPublicUrl(item.mediaPath).data.publicUrl;pvBlobs.set(item.mediaPath,fetch(url).then(x=>x.ok?x.blob():null).catch(()=>null))}
      item.mediaBlob=await pvBlobs.get(item.mediaPath);
    }
    return item;
  }));
}
async function pvAdd(kind,data){return pvCheck(await pvdb.from('pv').insert({kind,data}).select('id').single()).id}
async function pvUpdate(id,changes){
  const row=pvCheck(await pvdb.from('pv').select('data').eq('id',id).single());
  const data={...row.data,...changes};delete data.id;delete data.mediaBlob;
  if(!pvCheck(await pvdb.from('pv').update({data}).eq('id',id).select('id')).length)throw new Error('Not allowed.');
  return true;
}
async function pvDelete(id){
  const rows=pvCheck(await pvdb.from('pv').delete().eq('id',id).select('data'));
  if(!rows.length)throw new Error('Not allowed.');
  if(rows[0].data.mediaPath)await pvdb.storage.from('pv').remove([rows[0].data.mediaPath]);
  return true;
}
async function saveComplaint(c){
  const {mediaBlob,id,...data}=c;
  if(mediaBlob){
    const user=pvCheck(await pvdb.auth.getSession()).session?.user;if(!user)throw new Error('Please log in.');
    data.mediaPath=user.id+'/'+Date.now()+'.'+(mediaBlob.name||'file').split('.').pop();
    pvCheck(await pvdb.storage.from('pv').upload(data.mediaPath,mediaBlob,{contentType:mediaBlob.type}));
  }
  return pvAdd('complaint',data);
}
var getAllComplaints=()=>pvList('complaint');
var getComplaintById=async id=>(await pvList('complaint')).find(c=>c.id===Number(id))||null;
async function updateComplaint(c){const {mediaPath,mediaType,...rest}=c;return pvUpdate(c.id,rest)}
const pvAppend=async(id,field,item)=>{pvCheck(await pvdb.rpc('pv_append',{p_id:id,p_field:field,p_item:item}));return true};
async function saveCitizenFeedback(f){return pvAppend(f.complaintId,'citizenFeedback',{response:f.response,comment:f.comment||'',submittedAt:now()})}
async function saveContentReport(r){return pvAppend(r.complaintId,'contentReports',{reason:r.reason,details:r.details||'',submittedAt:now(),status:'pending'})}
async function updateContentReportStatus(complaintId,index,status){
  const c=await getComplaintById(complaintId),reports=c&&c.contentReports||[];
  if(!['Reviewed','Dismissed'].includes(status)||!reports[index])throw new Error('Invalid report.');
  reports[index]={...reports[index],status,reviewedAt:now()};
  return pvUpdate(complaintId,{contentReports:reports});
}
async function addMunicipalProject(p){return pvAdd('project',{...p,createdAt:now(),updatedAt:now()})}
var getAllMunicipalProjects=()=>pvList('project');
async function updateMunicipalProject(p){const {createdAt,...rest}=p;return pvUpdate(Number(p.id),{...rest,updatedAt:now()})}
const deleteMunicipalProject=id=>pvDelete(Number(id));
async function addPriorityPollVotes(votes){
  const rows=votes.map(v=>({kind:'vote',data:{projectId:String(v.projectId),projectTitle:v.projectTitle||'',projectWard:v.projectWard||'',rating:Number(v.rating),submittedAt:v.submittedAt||now()}}));
  pvCheck(await pvdb.from('pv').insert(rows));return true;
}
var getAllPriorityPollVotes=()=>pvList('vote');
async function getPriorityPollStatus(){return (await pvList('setting'))[0]||{key:'priorityPoll',isOpen:true}}
async function setPriorityPollStatus(isOpen){
  const data={key:'priorityPoll',isOpen:Boolean(isOpen),updatedAt:now()},old=(await pvList('setting'))[0];
  if(old)return pvUpdate(old.id,data);await pvAdd('setting',data);return true;
}
async function addSuggestion(s){return pvAdd('suggestion',{...s,status:'pending',adminRemarks:'',submittedAt:now(),updatedAt:now()})}
var getAllSuggestions=()=>pvList('suggestion');
async function updateSuggestion(s){return pvUpdate(Number(s.id),{...s,updatedAt:now()})}
const deleteSuggestion=id=>pvDelete(Number(id));
