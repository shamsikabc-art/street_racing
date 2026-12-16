const idPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const prefix='tourn_online_';
const tiers={1:'p1',2:'p2_3',4:'p4_10',11:'p11_50',51:'p51_100'};
export function makeCupCatalog(rpc,{canWrite,changed,poll=12000}){
 const seen=new Map();
 let reading=null,draft=null;
 const valid=row=>idPattern.test(row?.id)&&Number.isSafeInteger(row.revision)&&row.revision>0&&typeof row.hidden==='boolean'&&
  (row.hidden&&!row.definition||Number.isFinite(Date.parse(row.startsAt))&&Date.parse(row.startsAt)<Date.parse(row.endsAt)&&
   typeof row.definition?.title==='string'&&Object.keys(tiers).every(tier=>row.definition.awards?.[tier]));
 function ingest(rows){
  let dirty=false;
  for(const row of rows){
   const old=seen.get(row.id);
   if(!valid(row)||old&&(old.revision>row.revision||old.revision===row.revision&&Boolean(old.definition)===Boolean(row.definition)))continue;
   seen.set(row.id,row);dirty=true;
  }
  if(dirty)changed();
 }
 async function refresh(){
  if(reading)return reading;
  const task=(async()=>{try{
   const rows=await rpc('r7vik_hybrid_cup_catalog_read',{});
   if(!Array.isArray(rows)||!rows.every(valid))return false;
   ingest(rows);return true;
  }catch{return false;}})();
  reading=task;try{return await task;}finally{if(reading===task)reading=null;}
 }
 async function handle(name,p){
  if(!canWrite())return 'unavailable';
  try{
   const out=await rpc(name,p);
   if(['saved','conflict'].includes(out?.result)&&valid(out.record))ingest([out.record]);
   return ['saved','conflict','locked','dates','limit'].includes(out?.result)?out.result:'unavailable';
  }catch(e){return e?.code==='22023'?'invalid':'unavailable';}
 }
 async function create(t){
  if(!canWrite())return 'unavailable';
  const start=Date.parse(t.startTime),end=Date.parse(t.endTime);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)return 'dates';
  const definition=Object.fromEntries(['title','brandFilter','minPower','maxPower','carClass','maxPrice','entryFeeCurrency','entryFeeAmount','prizeCarId','trophyArtId'].map(k=>[k,t[k]]));
  definition.awards=Object.fromEntries(Object.entries(tiers).map(([k,f])=>[k,Object.fromEntries(['cash','gold','vip'].map(c=>[c,t[f]?.[c]??0]))]));
  const args={p_start:new Date(start).toISOString(),p_end:new Date(end).toISOString(),p_definition:definition};
  const sig=JSON.stringify(args);
  if(draft?.sig!==sig)draft={sig,key:globalThis.crypto.randomUUID()};
  const request=draft;
  const result=await handle('r7vik_hybrid_cup_catalog_create',{p_request:request.key,...args});
  if(result==='saved'&&draft===request)draft=null;
  return result;
 }
 const list=()=>Array.from(seen.values()).flatMap(r=>{
  if(!r.definition||Date.parse(r.endsAt)<Date.now()-5*86400000)return [];
  const {awards,...def}=r.definition;
  const row=Object.fromEntries(Object.entries(tiers).map(([tier,field])=>[field,{...awards[tier]}]));
  return [{...def,...row,id:prefix+r.id,hybridCupCatalog:true,hybridCupRevision:r.revision,adminHidden:r.hidden,
   economyCup:'custom',startTime:r.startsAt,endTime:r.endsAt,leaderboard:[]}];
 });
 function update(id,revision,patch){
  const key=id?.startsWith(prefix)?id.slice(prefix.length):null;
  if(!idPattern.test(key)||!Number.isSafeInteger(revision)||revision<1)return Promise.resolve('unavailable');
  return handle('r7vik_hybrid_cup_catalog_update',{p_id:key,p_revision:revision,p_patch:patch});
 }
 const foreground=()=>{if(!globalThis.document?.hidden)void refresh();};
 const timer=poll>0?setInterval(foreground,poll):null;
 timer?.unref?.();
 if(timer){globalThis.document?.addEventListener('visibilitychange',foreground);globalThis.addEventListener?.('online',foreground);}
 return {list,create,update,refresh,dispose(){if(timer){clearInterval(timer);globalThis.document?.removeEventListener('visibilitychange',foreground);globalThis.removeEventListener?.('online',foreground);}}};
}
