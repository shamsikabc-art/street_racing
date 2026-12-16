const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const codes=/^[A-Z0-9_-]{3,32}$/;
const amounts={cash:250000,gold:250,vip:50,fuel:100,rep:10000};
const senders=new Set(['viki','system','update','reward']);
function reward(v,allowTrophy=false,native=false){
 const r={};
 for(const [key,limit] of Object.entries(native?{...amounts,cash:3000000,gold:3000,vip:3000}:amounts)){
  if(Number.isSafeInteger(v?.[key])&&v[key]>0&&v[key]<=limit)r[key]=v[key];
 }
 if(typeof v?.carId==='string'&&/^[a-z0-9_]{2,48}$/.test(v.carId))r.carId=v.carId;
 if(native&&typeof v?.rimId==='string'&&/^[a-z0-9_]{2,50}$/.test(v.rimId))r.rimId=v.rimId;
 const t=v?.tournamentTrophy;
 if(allowTrophy&&typeof t?.tournamentId==='string'&&t.tournamentId.startsWith('tourn_online_')&&
    uuid.test(t.tournamentId.slice('tourn_online_'.length))&&typeof t.title==='string'&&Array.from(t.title).length<=100&&
    typeof t.art==='string'&&/^[A-Za-z0-9_-]{0,72}$/.test(t.art)&&Number.isSafeInteger(t.place)&&t.place>=1&&t.place<=10)
  r.tournamentTrophy={tournamentId:t.tournamentId,title:t.title,art:t.art,place:t.place};
 return r;
}
export function makeMailPromosBridge(rpc,{
 actor,isOwner,mailRender,promoRender,credit,prepare,checkTournamentPrizes,cupClaim,ordinaryClaim,storage=localStorage,nonce=()=>crypto.randomUUID()
}){
 let who=null,list=[],codesList=[],fresh=null,claiming=new Set(),sendInFlight=false,adminPending=null;
 function signed(){
  const key=actor();
  if(key!==who){who=key;list=[];codesList=[];fresh=null;claiming=new Set();adminPending=null;}
  return key;
 }
 const keyFor=(user,id)=>'7vik-hybrid-reward:'+user+':'+id;
 function mailRow(row){
  const date=new Date(row?.date);
  if(!uuid.test(row?.id)||!senders.has(row.source)||typeof row.subject!=='string'||typeof row.body!=='string'
   ||!Number.isFinite(date.valueOf())||typeof row.read!=='boolean'||typeof row.claimed!=='boolean')return null;
  return {id:row.id,sender:row.source,title:row.subject,text:row.body,date:date.toLocaleString('ru-RU'),
   read:row.read,claimed:row.claimed,native:row.native===true,rewards:reward(row.reward,true,row.native===true||row.bank===true)};
 }
 async function refresh(){
  const key=signed();if(!key)return false;
  if(fresh)return fresh;
  const job=(async()=>{
   try{
    try{await checkTournamentPrizes?.();}catch{}
    if(actor()!==key)return false;
    const value=await rpc('r7vik_hybrid_mail_read');
    if(actor()!==key||!Array.isArray(value))return false;
    list=value.slice(0,100).map(mailRow).filter(Boolean);
    // Resume only claims that this browser started and durably recorded.
    for(const row of list){
     let proof;try{proof=storage.getItem(keyFor(key,row.id));}catch{}
     if(row.claimed&&uuid.test(proof??''))await consume(row.id,proof,key);
    }
    if(actor()===key)mailRender();return true;
   }catch{return false;}
  })();
  fresh=job;try{return await job;}finally{if(fresh===job)fresh=null;}
 }
 async function consume(id,proof,key){
  const native=list.find(r=>r.id===id&&r.native);
  if(native){
   if(!await ordinaryClaim?.(id,proof,native.rewards,true)||actor()!==key)return false;
   try{storage.removeItem(keyFor(key,id));}catch{}
   return true;
  }
  const result=await rpc('r7vik_hybrid_mail_act',{p_id:id,p_action:'claim',p_attempt:proof});
  if(actor()!==key)return false;
  if(result?.result==='candidate_required'){
   const row=list.find(r=>r.id===id);
   if(!row||!await cupClaim?.(id,proof,row.rewards))return false;
  }else if(result?.result==='ordinary_required'){
   const row=list.find(r=>r.id===id);
   if(!row||!await ordinaryClaim?.(id,proof,row.rewards))return false;
  }else if(result?.result==='claimed'){
   if(!await credit(key,id,reward(result.reward,true)))return false;
  }else if(result?.result!=='already_claimed')return false;
  try{storage.removeItem(keyFor(key,id));}catch{}
  return true;
 }
 async function act(id,action){
  const key=signed();if(!key||!uuid.test(id)||claiming.has(id))return false;
  claiming.add(id);
  try{
   if(action==='claim'){
    const k=keyFor(key,id);
    let proof=storage.getItem(k);
    if(!uuid.test(proof??'')){proof=nonce();storage.setItem(k,proof);if(storage.getItem(k)!==proof)return false;}
    if(!await consume(id,proof,key))return false;
   }else{
    const native=list.some(r=>r.id===id&&r.native);
    const r=await rpc(native?'r7vik_player_mail_act':'r7vik_hybrid_mail_act',{p_id:id,p_action:action});
    if(actor()!==key||!['read','archived'].includes(r?.result))return false;
   }
   await refresh();return true;
  }catch{return false;}
  finally{claiming.delete(id);}
 }
 async function send(draft){
  const key=signed();if(!key||!isOwner()||sendInFlight||!senders.has(draft.source))return false;
  if(draft.target!==null&&!uuid.test(draft.target??''))return false;
  const payload={p_target:draft.target,p_source:draft.source,p_subject:draft.title,p_body:draft.body,p_reward:reward(draft.reward)};
  if(JSON.stringify(draft.reward)!==JSON.stringify(payload.p_reward))return false;
  const shape=JSON.stringify(payload);
  if(adminPending?.shape!==shape)adminPending={shape,key:nonce()};
  sendInFlight=true;
  try{
   const r=await rpc('r7vik_hybrid_mail_send',{...payload,p_key:adminPending.key});
   if(actor()!==key||!['sent','already_sent'].includes(r?.result))return false;
   adminPending=null;return true;
  }catch{return false;}
  finally{sendInFlight=false;}
 }
 async function promos(){
  const key=signed();if(!key||!isOwner())return false;
  try{
   const r=await rpc('r7vik_hybrid_promo_admin',{p_action:'list'});
   if(actor()!==key||!isOwner()||!Array.isArray(r))return false;
   codesList=r.filter(x=>codes.test(x?.code)).map(x=>{
    const [field,value]=Object.entries(reward(x.reward))[0]??['',''];
    return {code:x.code,type:field==='carId'?'car':field,value,used:Number(x.used)||0,maxUses:Number(x.limit)||0};
   });
   promoRender();return true;
  }catch{return false;}
 }
 async function promoEdit(action,code,type,value,limit){
  const key=signed();if(!key||!isOwner()||!codes.test(code))return false;
  const p={p_action:action,p_code:code};
  if(action==='create'){
   if(!Number.isSafeInteger(limit)||limit<0||limit>100000)return false;
   const m=reward(type==='car'?{carId:value}:{[type]:Number(value)});
   if(Object.keys(m).length!==1)return false;
   p.p_reward=m;p.p_limit=limit;
  }
  try{
   const r=await rpc('r7vik_hybrid_promo_admin',p);
   if(actor()!==key||!['created','removed'].includes(r?.result))return false;
   await promos();return true;
  }catch{return false;}
 }
 async function redeem(code){
  const key=signed();if(!key||!codes.test(code))return 'missing';
  try{
   if(!await prepare()||actor()!==key)return 'unavailable';
   const r=await rpc('r7vik_hybrid_promo_redeem',{p_code:code});
   if(actor()!==key)return 'unavailable';
   if(r?.result==='redeemed')await refresh();
   return r?.result??'unavailable';
  }catch{return 'unavailable';}
 }
 return {signed,list:()=>(signed(),list.slice()),promocodes:()=>(signed(),codesList.slice()),refresh,act,send,promos,promoEdit,redeem};
}
