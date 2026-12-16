const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const keys=['cash','gold','vip','fuel','rep','autoGearbox'];
function pick(raw){
 const result={};
 for(const key of keys){
  const v=raw?.[key];
  if(key==='autoGearbox'?typeof v==='boolean':Number.isSafeInteger(v)&&v>=0&&v<=(key==='fuel'?1000:key==='rep'?10000000:1000000000))result[key]=v;
 }
 return result;
}
export function makeHybridPlayerBridge(rpc,{
 who,isOwner,local,apply,canApply,onList=()=>{},notify=()=>{},poll=15000,random=()=>globalThis.crypto.randomUUID()
}){
 let pending=null,directory=new Map(),outstanding=new Map();
 const keyOf=id=>'remote:'+id;
 function get(key){return directory.get(key)?.view??null;}
 function list(){return [...directory.keys()];}
 async function own(){
  const actor=who();if(!actor||!canApply()||pending)return false;
  const profile=local();if(!profile)return false;
  const run=(async()=>{
   try{
    const v=await rpc('r7vik_hybrid_player_own',{p_nickname:profile.nick,p_seen:profile.revision,p_observed:pick(profile.values)});
    if(who()!==actor||!canApply()||!Number.isSafeInteger(v?.revision)||!Array.isArray(v.edits))return false;
    let seq=profile.revision, override={};
    for(const edit of v.edits){
     if(edit?.revision!==seq+1)return false;
     seq++;Object.assign(override,pick(edit.settings));
    }
    if(seq>profile.revision)return await apply(actor,seq,override);
    return true;
   }catch{return false;}
  })();
  pending=run;try{return await run;}finally{if(pending===run)pending=null;}
 }
 async function adminList(){
  const owner=who();if(!owner||!isOwner())return false;
  try{
   const rows=await rpc('r7vik_hybrid_player_admin_list');
   if(who()!==owner||!isOwner()||!Array.isArray(rows)||rows.length>500)return false;
   const copy=new Map();
   for(const r of rows){
    if(!uuid.test(r?.id)||typeof r.nickname!=='string'||/[<'"`>\\]/.test(r.nickname)||!Number.isSafeInteger(r.revision))continue;
    const alias=keyOf(r.id);const before=pick(r.values);
    copy.set(alias,{id:r.id,revision:r.revision,before,view:{username:r.nickname,...before,unlockedFeatures:{autoGearbox:before.autoGearbox===true},maxFuel:1000}});
   }
   directory=copy;onList();return true;
  }catch{return false;}
 }
 async function save(key){
  if(!key?.startsWith('remote:'))return true;
  const owner=who(), row=directory.get(key);
  if(!owner||!isOwner()||!row)return false;
  const next=pick({...row.view,autoGearbox:row.view.unlockedFeatures?.autoGearbox===true});
  const settings=Object.fromEntries(Object.entries(next).filter(([k,v])=>v!==row.before[k]&&Object.hasOwn(row.before,k)));
  if(!Object.keys(settings).length)return true;
  const old=outstanding.get(key),sig=JSON.stringify(settings);
  const request=old?.sig===sig&&old?.rev===row.revision?old.request:random();
  outstanding.set(key,{request,sig,rev:row.revision});
  try{
   const data=await rpc('r7vik_hybrid_player_admin_set',{p_actor:row.id,p_revision:row.revision,p_request:request,p_settings:settings});
   if(who()!==owner||!isOwner())return false;
   if(data?.result!=='saved'||!Number.isSafeInteger(data.revision)){
    if(data?.result==='conflict')notify('Профиль уже изменился. Открой админку заново.');
    return false;
   }
   row.revision=data.revision;row.before={...row.before,...settings};outstanding.delete(key);return true;
  }catch{return false;}
 }
 function clear(){directory.clear();outstanding.clear();}
 const timer=poll>0?setInterval(()=>{if(!globalThis.document?.hidden)void own();},poll):null;
 return {get,list,own,adminList,save,clear,dispose:()=>{if(timer)clearInterval(timer);}};
}
