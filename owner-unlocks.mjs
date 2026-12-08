const keys=Object.freeze(['tuning','fuel','style','nitro','gold','autoGearbox','part:engine','part:turbo','part:transmission','part:weight','part:tires','part:nitro']);
const allowed=new Set(keys);
export function attachOwnUnlocks(client,w=window,d=document){
 let who=null,overrides={},rev=null,pending=null;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 function reset(){
  const current=account();
  if(current!==who){who=current;rev=null;overrides={};pending=null;}
  return current;
 }
 async function refresh(){
  const actor=reset();
  if(!actor)return false;
  if(pending)return pending;
  const controller=new AbortController(),timeout=w.setTimeout(()=>controller.abort(),7500);
  const started=rev,job=(async()=>{
   try{
    const {data,error}=await client.rpc('r7vik_player_unlock_overrides').abortSignal(controller.signal);
    if(error||reset()!==actor||!Number.isSafeInteger(data?.revision)||data.revision<0||(started!==null&&data.revision<started))return false;
    const entries=Object.entries(data.overrides??{});
    if(entries.some(([k,v])=>!allowed.has(k)||typeof v!=='boolean'))return false;
    const changed=entries.length!==Object.keys(overrides).length||entries.some(([k,v])=>overrides[k]!==v);
    overrides=Object.fromEntries(entries);rev=data.revision;
    if(changed)w.r7vikUnlockOverridesChanged?.(actor);
    return true;
   }catch{return false;}
   finally{w.clearTimeout(timeout);}
  })();
  pending=job;
  try{return await job;}finally{if(pending===job)pending=null;}
 }
 w.r7vikOwnUnlockOverrides=()=>reset()?overrides:{};
 w.r7vikRefreshUnlockOverrides=refresh;
 const foreground=()=>{if(d.visibilityState==='visible')void refresh();};
 for(const event of ['focus','online','r7vik-design-refresh','r7vik-tuning-view','r7vik-player-resources-updated'])w.addEventListener(event,foreground);
 d.addEventListener('visibilitychange',foreground);
 w.setInterval(foreground,15000);
 return {refresh};
}
