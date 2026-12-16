export const scopes=['economySettings','raceSpeedConfig','cars','auctionCars','rims','colors','locations','streetTrackBgPool','dakarStages','arenaConfig','fuelStore','bankConfig','uiAssets','dailyTasksConfig','storyStages','weeklyQuestSettings'];

export function makeSharedControls(client,{
 readLocal,apply,canApply,canWrite,isAdminOpen,images=[],notify=()=>{},poll=15000
}){
 const privateKeys=new Set(['password','privateKey','secretKey','anonKey','accessToken','service_role','profiles','paymentsLog','yookassaLink','paymentLink','__proto__','constructor']);
 const source=new Map(images.map((x,i)=>[x,i]));
 function map(value,mode){
  if(typeof value==='string'){
   if(mode==='pack'&&source.has(value))return '@7vik-image:'+source.get(value);
   if(mode==='unpack'&&/^@7vik-image:\d+$/.test(value)){
    const key=Number(value.slice(12));if(typeof images[key]!=='string')throw Error('Недоступный файл сборки');return images[key];
   }
   return value;
  }
  if(Array.isArray(value))return value.map(x=>map(x,mode));
  if(value&&typeof value==='object'){
   return Object.fromEntries(Object.keys(value).sort().filter(k=>!privateKeys.has(k)).map(k=>[k,map(value[k],mode)]));
  }
  return value;
 }
 const pack=o=>Object.fromEntries(scopes.filter(k=>o?.[k]!==undefined).map(k=>[k,map(o[k],'pack')]));
 const digest=o=>JSON.stringify(o);
 let revision=null, staged=null, pending=null, writing=false, baseline=null, ownerEpoch=0;
 const request=async(name,args)=>{
  const ac=new AbortController(), timer=setTimeout(()=>ac.abort(),8000);
  try{
   const q=client.rpc(name,args),{data,error}=await (q.abortSignal?q.abortSignal(ac.signal):q);
   if(error)throw Error(error.message||'Не удалось связаться с сервером.');
   return data;
  }finally{clearTimeout(timer);}
 };
 function applyStaged(force=false){
  if(staged&&canApply()&&(force||!isAdminOpen())){
   const next=staged;
   apply(Object.fromEntries(scopes.filter(k=>Object.hasOwn(next,k)).map(k=>[k,map(next[k],'unpack')])));
   if(staged===next)staged=null;
  }
 }
 async function refresh(){
  if(writing)return false;
  if(pending)return pending;
  const run=(async()=>{
    try{
      const v=await request('r7vik_hybrid_control_read',{p_revision:revision});
      if(!v||!Number.isSafeInteger(v.revision)||v.revision<0)throw Error('Invalid settings');
      if(v.groups&&typeof v.groups==='object'&&!Array.isArray(v.groups))staged=v.groups;
      revision=v.revision;applyStaged();return true;
    }catch{return false;}
  })();
  pending=run;try{return await run;}finally{if(pending===run)pending=null;}
 }
 async function open(){
  const serial=++ownerEpoch;baseline=null;
  if(!canWrite())return false;
  // Capture the exact editor state immediately; if an earlier update has
  // not arrived, fail closed instead of baselining a stale opened editor.
  const entryRevision=revision, value=pack(readLocal());
  if(!await refresh()||serial!==ownerEpoch||!canWrite())return false;
  if(entryRevision===null||entryRevision!==revision||staged){
   notify('Общие настройки обновились. Закрой и открой админку, затем внеси правки.');
   return false;
  }
  baseline={revision,value};return true;
 }
 async function save(only=null){
  if(!canWrite()||!baseline||writing)return false;
  const edit=pack(readLocal()),groups={};
  for(const k of scopes)if((!only||only.includes(k))&&Object.hasOwn(edit,k)&&digest(edit[k])!==digest(baseline.value[k]))groups[k]=edit[k];
  if(!Object.keys(groups).length)return true;
  writing=true;
  try{
   const result=await request('r7vik_hybrid_control_write',{p_revision:baseline.revision,p_groups:groups});
   if(!canWrite()||result?.result!=='saved'||!Number.isSafeInteger(result.revision)){
    notify(result?.result==='conflict'?'Настройки изменились в другом окне. Открой админку заново.':'Сервер не подтвердил сохранение.');
    return false;
   }
   revision=result.revision;baseline={revision,value:{...baseline.value,...groups}};return true;
  }catch{notify('Общие настройки не сохранены на сервере.');return false;}
  finally{writing=false;}
 }
 function close(){++ownerEpoch;baseline=null;applyStaged();void refresh();}
 const timer=poll>0?setInterval(()=>{if(!globalThis.document?.hidden)void refresh();},poll):null;
 return {open,save,refresh,close,dispose:()=>{if(timer)clearInterval(timer);}};
}
