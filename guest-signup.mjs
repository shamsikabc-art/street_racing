const SOLO=['cash','gold','vip','fuel','maxFuel','rep','lastFuelRegenAt','selectedCarId','ownedCars','ownedColors',
 'ownedRims','upgrades','carPersonalStyle','carGearModes','questStage','unlockedFeatures','activeQuests',
 'dailyTasks','dakarWins','redeemedPromos','vikiIntroDone','lang','auctionHpSort'];
const STASH='7vik.guest.signup.v2';
export function attachGuestSignup(w,{eligible,rpc,progress,guestRace}){
 const noop={async password(){},async google(){},async transfer(){},async restore(){}};
 if(!eligible)return noop;
 const doc=w.document;
 const get=()=>{try{return JSON.parse(w.sessionStorage.getItem(STASH));}catch{return null;}};
 const put=x=>w.sessionStorage.setItem(STASH,JSON.stringify(x));
 const clear=()=>w.sessionStorage.removeItem(STASH);
 const gate=()=>w.r7vikActiveGuestForSignup();
 let open=false;
 const show=()=>{
  w.closeSettingsModal();
  doc.getElementById('authScreen').classList.remove('hidden');
  w.switchAuthMode('register');
  open=true;
 };
 // An already loaded/installed game can go offline before the first race.
 // Cache the last *server-observed* epoch for new guests only; never restamp
 // an existing guest. The signup RPC still verifies the authoritative epoch.
 const epochKey='7vik.guest.server-epoch.v1';
 let measured=0, probing=null;
 function remembered(){
  try{const v=Number(w.localStorage.getItem(epochKey));return Number.isSafeInteger(v)&&v>0?v:0;}catch{return 0;}
 }
 async function refreshEpoch(){
  if(probing)return probing;
  const task=(async()=>{
   let timer;
   try{
    const v=await Promise.race([rpc('r7vik_guest_signup_epoch'),new Promise(r=>{timer=setTimeout(r,1500);})]);
    if(Number.isSafeInteger(v)&&v>0){
     measured=Math.max(measured,v,remembered());
     try{w.localStorage.setItem(epochKey,String(measured));}catch{}
    }
   }catch{}finally{clearTimeout(timer);}
   return Math.max(measured,remembered());
  })();
  probing=task;
  try{return await task;}finally{if(probing===task)probing=null;}
 }
 w.addEventListener('online',()=>void refreshEpoch());
 const legacyStamp=async()=>{
  const season=await refreshEpoch();return season>0?{id:crypto.randomUUID(),season}:null;
 };
 w.r7vikGuestStamp=()=>guestRace?guestRace.stamp(legacyStamp):legacyStamp();
 w.r7vikReturnToGuest=()=>{
  if(!open)return false;
  open=false;doc.getElementById('authScreen').classList.add('hidden');
  return true;
 };
 w.r7vikCancelGuestSignup=()=>{clear();open=false;};
 async function begin(mode,login=null){
  const intent=get();
  if(!open||!intent)return undefined;
  if(intent.ticket&&intent.mode===mode&&intent.login===login)return intent.ticket;
  if(intent.actor)throw Error('Заверши перенос через тот же аккаунт.');
  const src=await gate();
  if(!src||src.key!==intent.key||src.stamp?.id!==intent.guest||src.stamp.season!==intent.season)
   throw Error('Активное гостевое сохранение изменилось.');
  const proof=await guestRace?.ticket(src,mode);
  const latest=await gate();
  if(!latest||latest.key!==src.key||latest.stamp?.id!==src.stamp.id)throw Error('Активное гостевое сохранение изменилось.');
  const base=progress(latest.profile);
  const view=Object.fromEntries(SOLO.filter(k=>Object.hasOwn(base,k)).map(k=>[k,base[k]]));
  view.ecoLedger=base.ecoLedger?.weekly?{weekly:base.ecoLedger.weekly}:{};
  const ticket=proof??await rpc('r7vik_guest_register_begin',{p_guest:intent.guest,p_epoch:intent.season,p_mode:mode});
  if(typeof ticket!=='string')throw Error('Этот гостевой прогресс сохранён на устройстве. Сервер не разрешил перенос.');
  if(get()?.guest!==intent.guest)throw Error('Активное гостевое сохранение изменилось.');
  put({...intent,mode,login,ticket,view});
  return ticket;
 }
 w.r7vikOpenGuestSignup=async()=>{
  const active=await gate();
  if(!active?.stamp){w.showToast?.('Этот гостевой профиль сохранён на устройстве. Перенос в новый аккаунт сейчас недоступен.');return;}
  const prior=get();
  if(!(prior?.guest===active.stamp.id&&prior?.ticket))put({key:active.key,guest:active.stamp.id,season:active.stamp.season});
  show();
 };
 return {
  async restore(){
   void refreshEpoch();
   if(!get())return;
   const source=await gate(), intent=get();
   if(source?.stamp?.id===intent?.guest&&source.key===intent.key)show();
   else clear();
  },
  password(n){return begin('password',n);},
  google(){return begin('google');},
  async transfer(user,login){
   const intent=get();if(!intent)return;
   if(intent.actor&&intent.actor!==user.id)throw Error('Для переноса войди в аккаунт, созданный для этого гостя.');
   if((intent.mode==='password'&&(!login||login!==intent.login))||
      (intent.mode==='google'&&!user.identities?.some(x=>x.provider==='google'))||!intent.mode)return;
   const src=await gate();
   if(!src||src.key!==intent.key||src.stamp?.id!==intent.guest||src.stamp.season!==intent.season){
    clear();return;
   }
   const p_view=intent.view;
   if(!intent.ticket||!p_view)return;
   const result=await rpc('r7vik_guest_apply',{p_ticket:intent.ticket,p_view});
   if(['old_season','no_grant','already_has_save','used_guest','expired'].includes(result)){
    clear();show();
    throw Error('Прогресс не перенесён. Гостевое сохранение не изменено.');
   }
   put({...intent,actor:user.id});
   if(!['imported','already_imported'].includes(result))throw Error('Перенос не подтверждён. Гостевой прогресс сохранён на устройстве.');
   const remote=await rpc('r7vik_hybrid_cloud_get');
   const confirmed=remote?.data&&progress(remote.data), submitted=progress(p_view);
   if(!Number.isSafeInteger(remote?.revision)||remote.revision<1||!confirmed||
      !Object.keys(p_view).every(k=>JSON.stringify(confirmed[k])===JSON.stringify(submitted?.[k])))
     throw Error('Перенос пока не подтверждён. Гостевой прогресс сохранён на устройстве.');
   clear();open=false;
  }
 };
}
