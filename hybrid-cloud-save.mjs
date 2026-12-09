export const fields=['cash','gold','vip','fuel','maxFuel','rep','lastFuelRegenAt','selectedCarId','ownedCars','ownedColors','ownedRims','upgrades','carPersonalStyle','carGearModes','unlockedFeatures','questStage','activeQuests','redeemedPromos','tournWins','claimedTournamentPrizes','dakarWins','arenaWins','arenaLosses','joinedTournaments','dailyTasks','playerMail','tournamentTrophies','lang','vikiIntroDone','ecoLedger','auctionHpSort','hybridEditRevision'];
const numbers=new Set(['cash','gold','vip','fuel','maxFuel','rep','lastFuelRegenAt','questStage','arenaWins','arenaLosses','hybridEditRevision']);
const stable=(raw)=>{
 if(Array.isArray(raw))return raw.map(stable);
 if(raw&&typeof raw==='object')return Object.fromEntries(Object.keys(raw).sort().filter(k=>!['__proto__','constructor','prototype','password','access_token','refresh_token'].includes(k)).map(k=>[k,stable(raw[k])]));
 return raw;
};
export function progress(raw){
 if(!raw)return null;
 return stable(Object.fromEntries(fields.filter(k=>numbers.has(k)||Object.hasOwn(raw,k)).map(k=>{
  const v=k==='lastFuelRegenAt'&&raw.fuel>=raw.maxFuel?0:raw[k];return [k,numbers.has(k)?Number.isSafeInteger(v)&&v>=0?v:0:v];
 })));
}
function serialize(data){return JSON.stringify(stable(data));}
export function makeCloudSave(rpc,{identity,current,read,accept,mark,notify}){
 let run=null,pending=null,busy=false,timer=null;
 const valid=(r)=>Number.isSafeInteger(r?.revision)&&r.revision>=0&&(r.revision===0?r.data===null:r.data&&typeof r.data==='object');
 const readRemote=async()=>{try{const r=await rpc('r7vik_hybrid_cloud_get',{});return valid(r)?r:null;}catch{return null;}};
 function reset(){clearTimeout(timer);run=null;pending=null;}
 async function prepare(key){
  reset();
  if(identity()!==key)return false;
  const epoch={key,rev:null,last:null,uncertain:null,conflict:false};
  run=epoch;
  const remote=await readRemote();
  if(run!==epoch||identity()!==key)return false;
  if(!remote){notify('Облачное сохранение пока недоступно. Локальный прогресс сохранён.');return true;}
  const loc=read(key),cloudSignature=remote.revision>0?serialize(remote.data):null;
  if(remote.revision>0&&loc?.data){
   const sig=serialize(loc.data);
   // A second device cannot overwrite existing progress with a different
   // unsynced or pre-migration save. Do not rank saves by wallet or clock.
   if(sig!==cloudSignature&&sig!==loc.saved&&loc.revision!==remote.revision){
    epoch.conflict=true;
    notify('На этом телефоне и в облаке разные сохранения. Оба сохранены без перезаписи.');
    return true;
   }
   if(loc.revision===remote.revision&&sig!==loc.saved&&sig!==cloudSignature){
    epoch.rev=remote.revision;epoch.last=cloudSignature;return true;
   }
  }
  if(remote.revision>0)accept(key,remote.revision,remote.data,cloudSignature);
  epoch.rev=remote.revision;epoch.last=cloudSignature;
  return true;
 }
 function queue(key,data){
  if(!run||run.key!==key||identity()!==key||current()!==key||!data||run.conflict)return;
  pending={key,data,sig:serialize(data)};
  clearTimeout(timer);
  timer=setTimeout(()=>void flush(),550);
 }
 async function flush(){
  const cfg=run;
  if(!cfg||busy||!pending||cfg.conflict||identity()!==cfg.key||current()!==cfg.key)return false;
  busy=true;
  const item=pending;
  const active=()=>run===cfg&&identity()===cfg.key&&current()===cfg.key;
  const conflict=()=>{
   cfg.conflict=true;
   notify('Прогресс изменился на другом устройстве. Оба сохранения оставлены без перезаписи.');
   return false;
  };
  try{
   if(cfg.rev===null){
    const cloud=await readRemote();
    if(!active()||!cloud)return false;
    const remoteSig=cloud.revision?serialize(cloud.data):null;
    const loc=read(cfg.key);
    if(cloud.revision>0&&remoteSig!==item.sig&&loc?.revision!==cloud.revision){
     cfg.conflict=true;notify('Есть другое облачное сохранение. Прогресс на этом телефоне не перезаписан.');return false;
    }
    cfg.rev=cloud.revision;cfg.last=remoteSig;
   }
   const write=async(snapshot)=>{
    cfg.uncertain=snapshot;
    const out=await rpc('r7vik_hybrid_cloud_save',{p_revision:cfg.rev,p_data:snapshot.data});
    if(!active())return false;
    if(out?.result==='conflict')return conflict();
    if(out?.result!=='saved'||!Number.isSafeInteger(out.revision)||out.revision<1)return false;
    cfg.uncertain=null;
    cfg.rev=out.revision;cfg.last=snapshot.sig;
    mark(cfg.key,cfg.rev,cfg.last);
    return true;
   };
   // After losing a response, retry the exact snapshot first. The server
   // acknowledges identical data without rewriting it or advancing its revision.
   // Sending a newer local edit first with the old revision would falsely
   // report an edit from another device and leave the new progress offline.
   if(cfg.uncertain&&!await write(cfg.uncertain))return false;
   if(!active())return false;
   if(item.sig!==cfg.last&&!await write(item))return false;
   if(cfg.rev>0)mark(cfg.key,cfg.rev,item.sig);
   if(pending===item)pending=null;
   return true;
  }catch{return false;}
  finally{
   busy=false;
   if(pending&&pending!==item&&run&&!run.conflict){clearTimeout(timer);timer=setTimeout(()=>void flush(),200);}
  }
 }
 globalThis.addEventListener?.('online',()=>void flush());
 globalThis.document?.addEventListener('visibilitychange',()=>{if(globalThis.document.hidden)void flush();});
 const retry=()=>{if(!globalThis.document?.hidden)void flush();};
 const timerId=setInterval(retry,12000);
 timerId.unref?.();
 return {prepare,queue,flush,reset,dispose:()=>clearInterval(timerId)};
}
