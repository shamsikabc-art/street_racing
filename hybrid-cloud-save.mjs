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
export function makeCloudSave(rpc,{identity,current,read,accept,mark,notify,applyEconomy,applyArena}){
 let run=null,pending=null,busy=false,timer=null,authorizing=false;
 const ecoKeys=['cash','gold','vip','fuel','lastFuelRegenAt','rep'];
 const strip=d=>Object.fromEntries(Object.entries(d||{}).filter(([k])=>!ecoKeys.includes(k)));
 const wallet=d=>Object.fromEntries(ecoKeys.map(k=>[k,d?.[k]??0]));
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
  if(!cfg||busy||authorizing||cfg.receipt||!pending||cfg.conflict||identity()!==cfg.key||current()!==cfg.key)return false;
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
 async function authority(kind,quote,invoke,accepted,expected){
  const cfg=run, active=()=>cfg&&run===cfg&&identity()===cfg.key&&current()===cfg.key;
  if(!active()||cfg.conflict||authorizing||busy)return {result:'pending'};
  const signature=serialize([kind,quote]);
  if(cfg.receipt&&cfg.receipt.signature!==signature)return {result:'pending'};
  if(!cfg.receipt&&pending&&!await flush())return {result:'pending'};
  if(!active()||cfg.conflict||authorizing||busy||!cfg.rev||!cfg.last||(!cfg.receipt&&pending))return {result:'pending'};
  const prior=JSON.parse(cfg.last);
  const local=read(cfg.key);
  if(!local||serialize(wallet(local.data))!==serialize(wallet(prior)))return {result:'wallet_mismatch'};
  authorizing=true;
  const receipt=cfg.receipt??={signature,nonce:crypto.randomUUID()};
  try{
   const out=await invoke(cfg.rev,receipt.nonce);
   if(!active())return {result:'pending'};
   if(!accepted.includes(out?.result)){
    // After an uncertain attempt, a denial may follow an already committed debit.
    if(!receipt.uncertain)cfg.receipt=null;
    return out||{result:'pending'};
   }
   receipt.uncertain=true;
   expected=typeof expected==='function'?expected(out,prior,cfg.rev):expected;
   if(kind==='ordinary-mail'&&expected?.knownOrdinaryReceipt===true&&Number.isSafeInteger(out.saveRevision)&&out.saveRevision<=cfg.rev){
    cfg.receipt=null;return {...out,nonce:receipt.nonce};
   }
   if(!expected)return {result:'pending'};
   const remote=await readRemote();
   const garage=expected.garage?.(prior);
   if(expected.garage&&!garage)return {result:'pending'};
   const taskPatch=expected.verifiedStreetTasks;
   const taskKeys=['activeQuests','dailyTasks','ecoLedger'];
   if(taskPatch&&(!['street-finish','weekly-award'].includes(kind)||!taskKeys.every(k=>serialize(local.data[k])===serialize(prior[k]))
    ||!Object.keys(taskPatch).every(k=>taskKeys.includes(k)&&taskPatch[k]&&typeof taskPatch[k]==='object'&&!Array.isArray(taskPatch[k]))))return {result:'pending'};
   const questPatch=expected.verifiedQuestAction;
   const questKeys=['activeQuests','dailyTasks','unlockedFeatures','ownedRims'];
   if(questPatch&&(!['quest-action','part-buy','garage-action','refuel'].includes(kind)||!Object.keys(questPatch).every(k=>questKeys.includes(k)&&
     serialize(local.data[k])===serialize(prior[k]))))return {result:'pending'};
   const priorAfter={...prior,...(garage||{}),...(taskPatch||{}),...(questPatch||{})};
   if(!active()||!remote||remote.revision!==cfg.rev+expected.revision
    ||(out.saveRevision!==undefined&&out.saveRevision!==remote.revision)
    ||serialize(strip(remote.data))!==serialize(strip(priorAfter))
    ||Object.entries(expected.delta).some(([k,n])=>wallet(remote.data)[k]!==wallet(prior)[k]+n)
    ||ecoKeys.filter(k=>k!=='lastFuelRegenAt'&&!Object.hasOwn(expected.delta,k)).some(k=>wallet(remote.data)[k]!==wallet(prior)[k])
    ||serialize(wallet(read(cfg.key)?.data))!==serialize(wallet(prior))
    ||!(expected.apply||applyEconomy)?.(cfg.key,wallet(prior),wallet(remote.data),garage?{
     before:Object.fromEntries(Object.keys(garage).map(k=>[k,prior[k]])),after:garage,target:expected.target
    }:null))return {result:'pending'};
   if(taskPatch&&!globalThis.r7vikApplyVerifiedStreetTasks?.(cfg.key,taskPatch))throw Error('Missing Street task hook');
   if(questPatch&&!globalThis.r7vikApplyVerifiedQuestAction?.(cfg.key,questPatch))throw Error('Missing quest action hook');
   cfg.rev=remote.revision;cfg.last=serialize(remote.data);
   mark(cfg.key,cfg.rev,cfg.last);
   // Unsaved quest/design/etc. changes were never replaced. Rebase envelope
   // only through live state, not through an older queued balance.
   pending=null;cfg.receipt=null;
   return {...out,nonce:receipt.nonce};
  }catch{receipt.uncertain=true;return {result:'pending'};}
  finally{authorizing=false;}
 }
 async function arenaReady(){
  const cfg=run;
  if(!cfg||authorizing||busy||cfg.conflict||!cfg.rev||!cfg.last||identity()!==cfg.key||current()!==cfg.key)return false;
  if(pending&&pending.sig!==cfg.last)await flush();
  return run===cfg&&!cfg.conflict&&!busy&&!authorizing&&serialize(read(cfg.key)?.data)===cfg.last;
 }
 async function refreshArena(receipt){
  const cfg=run,target=receipt.finishRevision??receipt.admissionRevision;
  const active=()=>cfg&&run===cfg&&identity()===cfg.key&&current()===cfg.key;
  if(!active()||busy||authorizing||cfg.receipt||cfg.conflict||!cfg.last||
    ![receipt.beforeRevision,receipt.admissionRevision,target].every(Number.isSafeInteger))return false;
  if(cfg.rev>=target)return true;
  if(cfg.rev!==receipt.beforeRevision&&cfg.rev!==receipt.admissionRevision)return false;
  authorizing=true;
  try{
   const remote=await readRemote();
   if(!active()||remote?.revision!==target||serialize(read(cfg.key)?.data)!==cfg.last)return false;
   const prior=JSON.parse(cfg.last),fields=['fuel','lastFuelRegenAt','gold','vip','arenaWins','arenaLosses','activeQuests','dailyTasks','ecoLedger'];
   const omit=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!fields.includes(k)));
   if(serialize(omit(prior))!==serialize(omit(remote.data)))return false;
   const patch=Object.fromEntries(fields.filter(k=>Object.hasOwn(remote.data,k)).map(k=>[k,remote.data[k]]));
   if(!applyArena?.(cfg.key,patch))return false;
   cfg.rev=target;cfg.last=serialize(remote.data);pending=null;cfg.uncertain=null;
   mark(cfg.key,target,cfg.last);return true;
  }finally{authorizing=false;}
 }
 return {prepare,queue,flush,reset,authority,arenaReady,refreshArena,dispose:()=>clearInterval(timerId)};
}
