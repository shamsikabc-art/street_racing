const idPattern=/^(eco_(beginner|street|gold|vip)_[0-9]{1,6}|tourn_[0-9]{13})$/;
export function makeCupVisibility(rpc,{canWrite,changed,poll=12000}){
 const seen=new Map();
 let reading=null;
 const valid=r=>idPattern.test(r?.id)&&typeof r.hidden==='boolean'&&Number.isSafeInteger(r.revision)&&r.revision>0;
 function ingest(rows){
  let dirty=false;
  for(const r of rows){
   if(!valid(r)||(seen.get(r.id)?.revision??0)>=r.revision)continue;
   seen.set(r.id,{hidden:r.hidden,revision:r.revision});dirty=true;
  }
  if(dirty)changed();
 }
 async function refresh(){
  if(reading)return reading;
  const task=(async()=>{try{
   const data=await rpc('r7vik_hybrid_cup_visibility_read',{});
   if(!Array.isArray(data)||!data.every(valid))return false;
   ingest(data);return true;
  }catch{return false;}})();
  reading=task;try{return await task;}finally{if(reading===task)reading=null;}
 }
 async function set(id,hidden,ends){
  if(!canWrite()||!idPattern.test(id)||typeof hidden!=='boolean'||!Number.isFinite(ends))return 'unavailable';
  try{
   const data=await rpc('r7vik_hybrid_cup_visibility_set',{p_id:id,p_hidden:hidden,p_end:new Date(ends).toISOString(),p_revision:seen.get(id)?.revision||0});
   if(data?.result==='saved'&&valid(data)&&data.id===id&&data.hidden===hidden){ingest([data]);return 'saved';}
   if(data?.result==='conflict'){await refresh();return 'conflict';}
   return data?.result==='ended'?'ended':'unavailable';
  }catch{return 'unavailable';}
 }
 const foreground=()=>{if(!globalThis.document?.hidden)void refresh();};
 const timer=poll>0?setInterval(foreground,poll):null;
 if(timer){globalThis.document?.addEventListener('visibilitychange',foreground);globalThis.addEventListener?.('online',foreground);}
 return {get:id=>seen.get(id)?.hidden,refresh,set,dispose(){if(timer){clearInterval(timer);globalThis.document?.removeEventListener('visibilitychange',foreground);globalThis.removeEventListener?.('online',foreground);}}};
}
