const scopes=['daily','story','weekly'];
export function makeQuestSync(client,{canWrite,key,ready,canApply,apply,notify,poll=12000}){
 const versions={daily:0,story:0,weekly:0};
 const staged=new Map(),busy=new Set();
 let loading,initial=false;
 const rpc=async(name,args={})=>{
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),7000);
  try{
   const call=client.rpc(name,args);
   const {data,error}=await(call.abortSignal?call.abortSignal(ac.signal):call);
   if(error)throw Error(error.message);
   return data;
  }finally{clearTimeout(timer);}
 };
 function valid(row){return row&&Number.isSafeInteger(row.revision)&&row.revision>0&&Array.isArray(row.data);}
 function applyStaged(){
  if(!canApply())return;
  for(const [scope,row] of staged){
   if(row.revision>versions[scope]){apply(scope,row.data);versions[scope]=row.revision;}
   staged.delete(scope);
  }
 }
 async function refresh(){
  if(loading)return loading;
  const job=(async()=>{try{
   await ready();
   const data=await rpc('r7vik_hybrid_quest_read');
   if(!data||typeof data!=='object'||Array.isArray(data)||!Object.entries(data).every(([scope,row])=>scopes.includes(scope)&&valid(row)))return false;
   for(const [scope,row] of Object.entries(data))if(row.revision>Math.max(versions[scope],staged.get(scope)?.revision||0))staged.set(scope,row);
   initial=true;applyStaged();return true;
  }catch{return false;}})();
  loading=job;try{return await job;}finally{if(loading===job)loading=null;}
 }
 async function save(scope,data,week=null){
  const who=key();
  if(!scopes.includes(scope)||!canWrite()||!who||busy.has(scope))return false;
  busy.add(scope);
  try{
   if(!initial&&!await refresh()){notify('Сервер заданий пока недоступен.');return false;}
   if(key()!==who||!canWrite())return false;
   if(staged.has(scope)){notify('Список заданий изменился. Закрой и открой админку.');return false;}
   const out=await rpc('r7vik_hybrid_quest_write',{p_scope:scope,p_revision:versions[scope],p_data:data,p_week:week});
   if(key()!==who||!canWrite())return false;
   if(out?.result==='saved'&&valid(out)){
    if(out.revision>=versions[scope]){apply(scope,out.data);versions[scope]=out.revision;}
    if((staged.get(scope)?.revision||0)<=out.revision)staged.delete(scope);
    return true;
   }
   if(out?.result==='conflict'){void refresh();notify('Список заданий изменился. Закрой и открой админку.');}
   else if(out?.result==='week')notify('Наступила новая неделя. Открой задания заново.');
   else notify('Сервер не подтвердил сохранение заданий.');
   return false;
  }catch{notify('Не удалось сохранить задания. Проверь название, цель и награду.');return false;}
  finally{busy.delete(scope);}
 }
 const fg=()=>{if(!globalThis.document?.hidden){applyStaged();void refresh();}};
 const t=globalThis.setInterval(fg,poll);
 globalThis.addEventListener?.('online',fg);
 globalThis.document?.addEventListener('visibilitychange',fg);
 return {refresh,save,applyStaged,dispose(){clearInterval(t);globalThis.removeEventListener?.('online',fg);globalThis.document?.removeEventListener('visibilitychange',fg);}};
}
