const key='7vik.guest.native-email.v1';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fields=['cash','gold','vip','fuel','maxFuel','rep','lastFuelRegenAt','selectedCarId','ownedCars','ownedColors',
 'ownedRims','upgrades','carPersonalStyle','carGearModes','questStage','unlockedFeatures','activeQuests',
 'dailyTasks','dakarWins','redeemedPromos','vikiIntroDone','lang','auctionHpSort'];
const checked=(x,id,season)=>x?.stamp?.proof&&x?.stamp?.id===id&&x.stamp.season===season;
const normalized=s=>typeof s==='string'?s.trim().toLowerCase():'';
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(v!==null&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
 return v;
}
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function makeNativeEmailGuestBridge({storage,guestClient,guestRace,accountClient,activeGuest,progress,now=Date.now}){
 if(!guestClient?.auth?.getUser||!guestClient?.rpc||!guestRace?.ticket||!accountClient?.rpc||
  !storage||typeof activeGuest!=='function'||typeof progress!=='function')throw TypeError('Expected existing guest and account transports');
 const get=()=>{try{return JSON.parse(storage.getItem(key));}catch{return null;}};
 const put=v=>storage.setItem(key,JSON.stringify(v));
 const call=async(c,n,p={})=>{const {data,error}=await c.rpc(n,p);if(error)throw error;return data;};
 return Object.freeze({
  async prepare(email,intent){
   if(!normalized(email)||!uuid.test(intent))return false;
   const source=await activeGuest(),stamp=source?.stamp;
   if(!stamp?.proof||!uuid.test(stamp.id)||!Number.isSafeInteger(stamp.season)||stamp.season<1)return false;
   const {data,error}=await guestClient.auth.getUser();
   if(error||data?.user?.id!==stamp.id||data.user.is_anonymous!==true)return false;
   const ticket=await guestRace.ticket(source,'password');
   if(!uuid.test(ticket))return false;
   const latest=await activeGuest();
   if(!checked(latest,stamp.id,stamp.season)||latest.key!==source.key)return false;
   const profile=progress(latest.profile);
   if(!profile?.selectedCarId||!Array.isArray(profile.ownedCars))return false;
   const view=Object.fromEntries(fields.filter(k=>Object.hasOwn(profile,k)).map(k=>[k,profile[k]]));
   view.ecoLedger=profile.ecoLedger?.weekly?{weekly:profile.ecoLedger.weekly}:{};
   const next={email:normalized(email),intent,ticket,view,guest:stamp.id,season:stamp.season,local:latest.key,until:now()+28*60000};
   put(next);
   const attached=await call(guestClient,'r7vik_native_email_attach_guest',{p_intent:intent});
   return attached?.result==='attached';
  },
  async transfer(user,ticket){
   const q=get();
   if(!q||q.until<=now()||!uuid.test(ticket)||ticket!==q.ticket||!uuid.test(user?.id)||
      user.is_anonymous!==false||!user.email_confirmed_at||normalized(user.email)!==q.email||
      !user.identities?.some(x=>x.provider==='email')||(q.actor&&q.actor!==user.id))return false;
   // Re-check the active guest before first apply. After verified import, allow
   // same-account login to finish after a failed garage render or reload.
   if(!q.confirmed){
    const src=await activeGuest();
    if(!checked(src,q.guest,q.season)||src.key!==q.local)return false;
    const result=await call(accountClient,'r7vik_guest_apply',{p_ticket:ticket,p_view:q.view});
    if(!['imported','already_imported'].includes(result))return false;
   }
   const remote=await call(accountClient,'r7vik_hybrid_cloud_get');
   const confirmed=remote?.data&&progress(remote.data), submitted=progress(q.view);
   if(!confirmed||!Number.isSafeInteger(remote.revision)||remote.revision<1||
      !Object.keys(q.view).every(k=>equal(confirmed[k],submitted?.[k])))return false;
   put({...q,actor:user.id,confirmed:true});
   return true;
  },
  finish(user){
   const q=get();
   if(q?.confirmed&&q.actor===user?.id)storage.removeItem(key);
  }
 });
}
