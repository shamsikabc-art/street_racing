const fields = new Set(['selectedCarId','ownedColors','ownedRims','upgrades','livery','carGearModes',
 'unlockedFeatures','questStage','activeQuests','dailyTasks','dakarWins','tournWins','joinedTournaments',
 'claimedTournamentPrizes','arenaWins','arenaLosses','tournamentTrophies','mailFlags','lang',
 'vikiIntroDone','auctionHpSort','fuel','maxFuel','lastFuelRegenAt','soloLedger']);
const banned = new Set(['__proto__','prototype','constructor']);
const encoded = new TextEncoder();
const equal = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const keyFor = account => '7vik:checkpoint:v1:'+account;
function clean(value,depth=0){
 if(depth>8)return undefined;
 if(value===null||typeof value==='boolean')return value;
 if(typeof value==='number')return Number.isFinite(value)&&Math.abs(value)<=1e13?value:undefined;
 if(typeof value==='string')return value.length<=3000?value.replace(/[<>&"'\x00-\x1f]/g,c=>c==='\n'?'\n':''):undefined;
 if(Array.isArray(value))return value.slice(0,200).map(x=>clean(x,depth+1)).filter(x=>x!==undefined);
 if(!value||typeof value!=='object')return undefined;
 return Object.fromEntries(Object.keys(value).sort().slice(0,250).filter(k=>!banned.has(k)&&/^[A-Za-z0-9_:.\-]{1,120}$/.test(k))
   .map(k=>[k,clean(value[k],depth+1)]).filter(x=>x[1]!==undefined));
}
export function normalizeCheckpoint(data){
 const pairs = [];
 for(const k of fields){
  if(!Object.hasOwn(data||{},k))continue;
  const value=clean(data[k]);
  if(value!==undefined)pairs.push([k,value]);
 }
 return Object.fromEntries(pairs);
}
export function mergeCheckpoints(base,local,remote){
 const result={...remote},conflict={};
 for(const k of fields){
  const before=base[k],here=local[k],there=remote[k];
  if(equal(here,before)||equal(here,there)||!Object.hasOwn(local,k))continue;
  if(equal(there,before)||!Object.hasOwn(remote,k))result[k]=here;
  else conflict[k]=here;
 }
 return {data:normalizeCheckpoint(result),conflict};
}
export function makeCheckpointSync(client,store,{warning=()=>{},delay=400}={}){
 let active=null,recovery=null;
 function rpc(name,args={}){
  const request=client.rpc(name,args);
  if(typeof request?.abortSignal!=='function')return request;
  const controller=new AbortController();
  const t=setTimeout(()=>controller.abort(),5000);
  return Promise.resolve(request.abortSignal(controller.signal)).finally(()=>clearTimeout(t));
 }
 const valid=(account)=>/^online_[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(account);
 function disk(account){
  try{const row=JSON.parse(store.getItem(keyFor(account))||'null');return row?.account===account?row:null;}catch{return null;}
 }
 function cache(x){
  try{
   store.setItem(keyFor(x.account),JSON.stringify({account:x.account,epoch:x.epoch,base:x.base,revision:x.revision,pending:x.pending,conflict:x.conflict,staged:x.staged}));
  }catch{}
 }
 function setWarning(type){try{warning(type);}catch{}}
 function recordConflict(x,conflict){
  if(!Object.keys(conflict).length)return;
  x.conflict={...x.conflict,...conflict};
  for(const key of Object.keys(conflict))x.blocked.add(key);
  setWarning('conflict');
 }
 function enqueue(x){
  if(!x||!x.loaded||active!==x)return;
  clearTimeout(x.timer);
  x.timer=setTimeout(()=>{void flush(x.account);},delay);
 }
 async function start(account,fallback={}, {deferSave=false}={}){
  if(!valid(account))throw new Error('Invalid account');
  if(active)clearTimeout(active.timer);
  const local=disk(account);
  const draft=normalizeCheckpoint(local?.pending??fallback);
  // Only previously staged activity may resume automatically; a login fallback
  // is never implicitly granted permission to upload.
  const legacyStaged=local?.staged===undefined&&Number(local?.revision)>0;
  const durableStaged=Boolean((local?.staged===true||legacyStaged)&&!equal(draft,normalizeCheckpoint(local?.base)));
  const x={account,epoch:Number.isSafeInteger(local?.epoch)?local.epoch:0,fenced:false,rejectedDraft:false,base:normalizeCheckpoint(local?.base),revision:Number(local?.revision)||0,pending:draft,
     observed:draft,conflict:normalizeCheckpoint(local?.conflict),blocked:new Set(),loaded:false,deferSave:deferSave&&!durableStaged,staged:durableStaged,touched:false,timer:null,inflight:null};
  active=x;
  try{
   const {data,error}=await rpc('r7vik_checkpoint_get_v2');
   if(error?.code==='42501'){
    if(active===x){fence(x);setWarning('reset-sign-in');}
    return {};
   }
   if(error||!Number.isSafeInteger(data?.epoch)||data.epoch<0||!Number.isSafeInteger(data?.revision)||data.revision<0)throw new Error('Checkpoint not available');
   if(active!==x)return draft;
   const remote=normalizeCheckpoint(data.data);
   if(x.epoch!==data.epoch){
    x.epoch=data.epoch;x.revision=data.revision;x.base=remote;x.pending=remote;x.observed=remote;
    x.conflict={};x.blocked.clear();x.loaded=true;x.touched=false;x.staged=false;
    x.deferSave=true;x.rejectedDraft=true;
    cache(x);return remote;
   }
   const changedDuringRead=!equal(x.pending,draft);
   const merged=data.revision===0?{data:x.pending,conflict:{}}:
    (changedDuringRead||(local&&!equal(local.pending,local.base))?mergeCheckpoints(x.base,x.pending,remote):{data:remote,conflict:{}});
   x.base=remote;x.revision=data.revision;x.pending=merged.data;x.loaded=true;
   x.staged=x.staged&&!equal(x.pending,x.base);
   recordConflict(x,merged.conflict);
   if(!x.touched)x.observed=x.pending;cache(x);if(!x.deferSave)enqueue(x);return x.pending;
  }catch{
   if(active===x){cache(x);setWarning('offline');}
   return draft;
  }
 }
 function fence(x){
  clearTimeout(x.timer);
  x.fenced=true;x.loaded=false;x.staged=false;x.pending={};x.observed={};x.base={};
  x.conflict={};x.blocked.clear();
  try{store.removeItem(keyFor(x.account));}catch{}
 }
 function stage(account,data){
  const x=active;
  if(!x||x.account!==account||x.fenced)return;
  const snapshot=normalizeCheckpoint(data);
  const delta={...x.pending};
  for(const k of fields){
   if(x.blocked.has(k)||!Object.hasOwn(snapshot,k)||equal(snapshot[k],x.observed[k]))continue;
   delta[k]=snapshot[k];
  }
  x.observed=snapshot;
  const merged=normalizeCheckpoint(delta);
  if(equal(x.pending,merged))return;
  x.pending=merged;x.touched=true;x.staged=true;x.deferSave=false;cache(x);enqueue(x);
 }
 async function flush(account){
  const x=active;
  if(!x||x.account!==account||!x.loaded||x.deferSave)return false;
  clearTimeout(x.timer);
  if(x.inflight)return x.inflight;
  if(equal(x.pending,x.base))return true;
  const outgoing=x.pending;
  if(encoded.encode(JSON.stringify(outgoing)).length>60000){setWarning('size');return false;}
  x.inflight=(async()=>{
   try{
    const {data,error}=await rpc('r7vik_checkpoint_save_v2',{p_epoch:x.epoch,p_revision:x.revision,p_data:outgoing});
    if(active!==x)return false;
    if(error?.code==='42501'||data?.stale_epoch===true||(Number.isSafeInteger(data?.epoch)&&data.epoch!==x.epoch)){
     fence(x);setWarning('reset-sign-in');return false;
    }
    if(error||!Number.isSafeInteger(data?.revision)||data.revision<1||typeof data.saved!=='boolean')throw new Error('Checkpoint save failed');
    const remote=normalizeCheckpoint(data.data);
    if(active!==x)return false;
    if(!data.saved){
     const merged=mergeCheckpoints(x.base,x.pending,remote);
     recordConflict(x,merged.conflict);
     x.pending=merged.data;
    }
    x.revision=data.revision;x.base=remote;x.staged=!equal(x.pending,x.base);cache(x);enqueue(x);
    return data.saved;
   }catch{
    if(active===x){cache(x);setWarning('offline');}
    return false;
   }finally{x.inflight=null;}
  })();
  return x.inflight;
 }
 function reconnect(account){
  if(!active||active.account!==account||active.fenced)return Promise.resolve();
  if(recovery?.account===account)return recovery.promise;
  const token={account,promise:null};recovery=token;
  token.promise=(async()=>{
   try{
    if(!active.loaded){
     const old=active.pending,observed=active.observed;
     const loading=start(account,old,{deferSave:active.deferSave});
     const session=active;
     const loaded=await loading;
     // Keep a newly staged observation made while fetching.
     if(active===session){
      if(!session.touched&&!session.rejectedDraft&&!session.fenced)session.observed=observed;
      await flush(account);
     }
     return loaded;
    }
    await flush(account);
   }finally{if(recovery===token)recovery=null;}
  })();
  return token.promise;
 }
 function observe(account,data){if(active?.account===account)active.observed=normalizeCheckpoint(data);}
 const getEpoch=account=>active?.account===account&&active.loaded&&!active.fenced?active.epoch:null;
 return {start,stage,flush,reconnect,observe,getEpoch};
}
