import {attachOriginalTracksDakar} from './original-tracks-dakar.mjs?v=local-layout-1-admin-v51-extended';
import {attachSystemSafety} from './system-safety.mjs?v=1-rules-apply-v62-qa-sim-v62';
import {attachOwnUnlocks} from './owner-unlocks.mjs?v=1';
import {attachV62RaceSpeed} from './race-speed.mjs?v=1-shared-save-1-admin-v51-extended';
import {attachV62Bodies} from './car-bodies.mjs?v=1-wheel-layout-2-add-cars-v62';
import {attachV62VisualOptions} from './visual-options.mjs?v=1-shared-save-1-parity-captions-1-controls-v62-admin-v51-extended';
import {attachV62Masks} from './car-masks.mjs?v=1-bodies-1-add-cars-v62';
import {attachV62Support} from './support.mjs?v=1-inbox-v62';
import {attachV62Mail} from './mail.mjs?v=2-bundle-rim-reward-mail-v62-cup-car-v62';
import {attachV62Accounts} from './v62-accounts.mjs?v=2-owner-shared-tank-unlocks-v62-car-grant-v62-contract-refresh-v62-reset-preview-v62-reset-contract-v1';
import {attachV62Diagnostics} from './diagnostics.mjs?v=1';
import {attachBankAdmin} from './bank-admin.mjs?v=owner-google-1-v62-admin-advanced-1-vip-case-1-exact-v62-1-original-profile-shell-1-original-sections-1-shared-save-1-admin-fidelity-1-v62-audio-1-custom-audio-v62-cup-editor-v62-original-bg-controls-v62-status-v62-spec-v62-inbox-v62-move-v62-admin-v51-extended-owner-panel-v1';
import {makeCheckpointSync} from './checkpoint.mjs?v=resume-1-reset-contract-v1';
import {createCloudQuestUI} from './quest-controls.mjs?v=1-v62-admin-shared-save-1';
import {accountKeys,bindGoogle,googleMarker,googleReturnState,liveAuthOptions,useClosedAuth,wantsResume} from './closed-auth.mjs?v=1';
import {mountResponsiveArena} from './arena-responsive.mjs?v=rules-v62';
import {mountOnlineArena} from './arena-client.mjs?v=arena-gold-2-district-1-dakar-1-meter-1-cup-1-arena-prize-1-v62-race-cup-wins-unlimited-v62-track-pool-v62';
import {attachV62CustomCups} from './custom-cups.mjs?v=1-cup-editor-v62-cup-visibility-v62-cup-dates-v62-cup-eligibility-v62-cup-car-v62-cup-create-options-v62-cup-cross-week-v62-admin-v51-extended-cup-delete-v1-cup-inline-confirm-v2-prizes-100-v1';
import {createCups} from './cups.mjs?v=1-custom-feed-1-cup-wins-unlimited-v62-reward-mail-v62-cup-cross-week-v62';
import {attachV62FuelAdmin} from './fuel-admin.mjs?v=1-original-sections-1-shared-save-1-admin-v51-extended';
import {makeFuelApi} from './fuel-api.mjs?v=1-pack-admin-admin-v51-extended';
import {makeSharedTank,makeMeteredStreet,fuelMessage} from './online-tank.mjs?v=1-pack-admin-garage-car-1-add-routes-v62-street-availability-v62';
import {createDakarTransport} from './dakar.mjs?v=1-add-routes-v62-stage-availability-v62';
import {makeOnlineApi} from './online-api.mjs?v=cup-car-v62';
import {attachArenaBoard} from './arena-board.mjs?v=1-arena-week-reset-v1';
import {attachStreetParts} from './street-parts.mjs?v=1-parity-parts-1-arena-garage-1-admin-v51-extended';
import {createBankExchange} from './bank-exchange.mjs?v=1';
import {attachVipCase} from './vip-case.mjs?v=1-original-sections-1-shared-save-1-bank-v62-original-original-bg-reward-mail-v62';
import {attachStoreEconomy} from './store-economy.mjs?v=1-bank-v62-original-original-bg-admin-v51-extended';
import {attachStyle} from './style-v62.mjs?v=1';
import {attachLiveQuests,attachLiveQuestAdmin} from './live-quests.mjs?v=live-quests-2-quest-reconcile-v62-contract-refresh-v62-admin-v51-extended';
import {attachDaily} from './daily-v62.mjs?v=daily-v62-1';
import {mountWeeklyQuests} from './weekly.mjs?v=weekly-1-quest-reconcile-v62-editor-v1';
import {attachSharedTuning} from './tuning.mjs?v=shared-tuning1-v62-admin-shared-save-1-admin-v51-extended';
import {attachOriginalTuningAdmin} from './tuning-original-admin.mjs?v=original-v62-1-admin-v51-extended';
import {attachCashPromo} from './promo.mjs?v=promo-1-v62-admin-reward-mail-v62-admin-v51-extended';
import {attachDesignControls} from './design.mjs?v=design-1-v62-admin-shared-save-1-v62-audio-1-original-bg-controls-v62-admin-v51-extended';
import {attachSharedCatalog} from './catalog.mjs?v=catalog-1-v62-admin-shared-save-1-filters-v62-add-cars-v62-status-v62-spec-v62-move-v62-car-retirement-v62-admin-v51-extended';
import {makeWorldChatApi} from './world-chat.mjs?v=world-chat-1';
import {mountRaceSettings} from './race-settings.mjs?v=shared-1-dakar-scene-1-v62-admin-shared-save-1-add-routes-v62-admin-v51-extended';
import {attachRecoveryUI} from './recovery-ui.mjs?v=code-1';
import {attachEconomy} from './economy.mjs?v=1';
import {attachStreetRules} from './street-rules.mjs?v=1-add-routes-v62-street-availability-v62-admin-v51-extended';
import {attachV62Audio} from './sounds.mjs?v=1-custom-audio-v62-effects-v62';
import {attachV62Wheels} from './car-wheels.mjs?v=1-add-cars-v62';
import {attachNewRoutes} from './new-routes.mjs?v=1-dakar-editor-v62';
import {attachNewCars} from './new-cars.mjs?v=1-spec-v62-move-v62';
import {attachCustomAudio} from './custom-audio.mjs?v=car-engine-v62';
import {attachCarAudio} from './car-audio.mjs?v=1';
import {attachTrackPool} from './track-pool.mjs?v=1';
import {attachDakarAvailability} from './dakar-availability.mjs?v=1-dakar-editor-v62';
const policy=Object.freeze({direct:false,password:window.R7VIK_RECOVERY_ACCOUNTS===true});
const returned=googleReturnState(location,sessionStorage);
if(window.isSecureContext && globalThis.supabase?.createClient){
 const endpoint=window.R7VIK_ONLINE_CONFIG;
 if(endpoint){
  const client=globalThis.supabase.createClient(endpoint.url,endpoint.key,{auth:{...liveAuthOptions}});
  const root=new URL('./',location.href).href;
  const passwordFlow=policy.password?attachRecoveryUI(client,document,{
   async request(payload){
    const r=await fetch(endpoint.url+'/functions/v1/r7vik-code-account',{
     method:'POST',headers:{apikey:endpoint.key,'content-type':'application/json'},
     credentials:'omit',cache:'no-store',body:JSON.stringify(payload),signal:AbortSignal.timeout(24000)
    });
    return r.json();
   },
   enter:()=>window.r7vikEnterOnline(),error:m=>window.showAuthError(m),success:m=>window.showAuthSuccess(m)
  }):null;
  const api=useClosedAuth(client,makeOnlineApi(client,root),policy,passwordFlow);
  window.r7vikOnlineApi=api;
  attachArenaBoard(client);
  window.r7vikBankExchange=createBankExchange(client,{
    readAccount:()=>window.r7vikBankAdminAccount?.(),
    onWallet:(account,w)=>window.r7vikCloudQuestWallet?.(account,w)
  });
  if(true)attachV62Bodies(client);
  attachV62Wheels(client);
  if(true)attachV62Masks(client);
  attachV62Support(client);
  attachV62Accounts(client);
  attachOwnUnlocks(client);
  window.addEventListener('r7vik-player-resources-updated',()=>{
   const account=window.r7vikBankAdminAccount?.();
   if(account)void api.state().then(data=>window.r7vikRefreshOwnResources?.(account,data)).catch(()=>{});
  });
  attachSystemSafety(client);
  // The balances and purchased cars are server-owned, not part of a client checkpoint.
  let ownRefresh=null,lastOwnRefresh=0;
  const refreshOwn=()=>{
    if(document.hidden||ownRefresh||Date.now()-lastOwnRefresh<3500||!window.r7vikCanRefreshOwnResources?.())return;
    const who=window.r7vikArenaAccount?.();
    if(!who)return;
    lastOwnRefresh=Date.now();
    ownRefresh=api.state().then(data=>window.r7vikRefreshOwnResources?.(who,data))
      .catch(()=>{}).finally(()=>{ownRefresh=null;});
  };
  window.addEventListener('focus',refreshOwn);
  window.addEventListener('online',refreshOwn);
  document.addEventListener('visibilitychange',refreshOwn);
  window.setInterval(refreshOwn,20000);

  const meter=endpoint.fuelEnabled===true;
  const tankOwner=()=>window.r7vikUsesSharedTank?.()?window.r7vikArenaAccount?.():null;
  const tank=meter?makeSharedTank(makeFuelApi(client,{enabled:true}),{
    session:tankOwner,storage:localStorage,onChange:()=>window.r7vikPaintSharedTank?.(),
    onWallet:(account,w)=>window.r7vikCloudQuestWallet?.(account,w)
  }):null;
  if(tank){
    window.r7vikSharedTank=tank;
    window.addEventListener('online',()=>void tank.refresh(true));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void tank.refresh(true);});
    window.setInterval(()=>{if(!document.hidden)void tank.refresh();},20000);
  }
  const onFuel=needed=>window.showFuelAttendantHint?.(needed);
  window.addEventListener('r7vik-player-resources-updated',()=>{
   if(tank&&!document.hidden&&window.r7vikCanRefreshOwnResources?.())void tank.refresh(true);
  });
  const fuelView=data=>{
   if(tank&&Number.isInteger(data.fuel))tank.observe(tankOwner(),data.fuel);
  };
  window.r7vikMountWeeklyQuests=mountWeeklyQuests(client);
  window.r7vikLiveQuests=attachLiveQuests(client,{
    account:()=>window.r7vikBankAdminAccount?.(),
    canRead:()=>window.r7vikCanRefreshOwnResources?.()===true,
    onState:(who,unlocks)=>window.r7vikApplyStoryUnlocks?.(who,unlocks),
    refresh:async who=>{
      const data=await api.state();window.r7vikRefreshOwnResources?.(who,data);
      if(tank&&who===tankOwner())void tank.refresh(true);
      if(who===window.r7vikBankAdminAccount?.())void window.r7vikStreetParts?.refresh();
    },
    notify:t=>window.showToast?.(t),
    unlockLabel:k=>window.getUnlockLabel?.(k)||k
  });
  if(!policy.direct)attachLiveQuestAdmin(client,{account:()=>window.r7vikBankAdminAccount?.()});
  window.r7vikStyle=attachStyle(client,{
    account:()=>window.r7vikBankAdminAccount?.(),
    canRead:()=>window.r7vikCanRefreshOwnResources?.()===true,
    onRead:(actor,rows)=>window.r7vikRestoreStyleSelections?.(actor,rows),
    changed:()=>window.dispatchEvent(new Event('r7vik-live-quests-saved'))
  });
  window.r7vikMountDailyV62=attachDaily(client,{
    account:()=>window.r7vikBankAdminAccount?.(),
    refresh:async who=>window.r7vikRefreshOwnResources?.(who,await api.state()),
    notify:text=>window.showToast?.(text)
  });
  window.r7vikTuning=attachSharedTuning(client);
  attachStreetParts(client);
  attachOriginalTuningAdmin(client);
  attachCashPromo(client);
  attachV62Mail(client);
  window.r7vikStoreEconomy=attachStoreEconomy(client,{
    account:()=>window.r7vikBankAdminAccount?.(),ownerAccess:!policy.direct,
    onWallet:(who,w)=>window.r7vikCloudQuestWallet?.(who,w),
    onSale:async who=>window.r7vikRefreshOwnResources?.(who,await api.state()),
    onInbox:()=>void window.r7vikRefreshServerMail?.(true),
    notify:t=>window.showToast?.(t),
    carName:id=>window.r7vikCatalogCarName?.(id)||id,
    rimName:id=>window.r7vikTuningItemName?.('rim',id)||id
  });
  attachDesignControls(client);
  attachCustomAudio(client);
  attachCarAudio(client);
  attachV62Audio(client);
  attachV62VisualOptions(client);
  attachOriginalDesignPanel();
  if(!policy.direct)attachNewCars(client);
  attachSharedCatalog(client);
  window.r7vikWorldChat=makeWorldChatApi(client);
  window.r7vikServerBankAdmin=attachBankAdmin(client,{onlineAccount:()=>window.r7vikBankAdminAccount?.(),readOverview:()=>api.state(),ownerAccess:!policy.direct});
  attachVipCase(client);
  mountRaceSettings(client);
  attachV62RaceSpeed(client);
  attachV62CustomCups(client);
  attachV62FuelAdmin(client);
  if(!policy.direct){attachStreetRules(client);attachNewRoutes(client);attachTrackPool(client);attachOriginalTracksDakar(client);}
  if(!policy.direct)attachEconomy(client);
  if(endpoint.checkpointEnabled===true){
    const warnings=new Set();
    const checkpoint=makeCheckpointSync(client,localStorage,{warning:kind=>{
      if(warnings.has(kind))return;
      warnings.add(kind);
      const text=kind==='conflict'?'Есть сохранение с другого устройства. Спорные изменения остались в копии браузера.':
        kind==='size'?'Сохранение слишком большое. Копия осталась на этом устройстве.':'Серверное сохранение пока недоступно. Копия остаётся на устройстве.';
      window.showToast?.(text);
    }});
    window.r7vikCheckpoint=checkpoint;
    const retryCheckpoint=()=>{if(navigator.onLine!==false)void checkpoint.reconnect(window.r7vikArenaAccount?.());};
    window.addEventListener('online',retryCheckpoint);
    window.addEventListener('focus',retryCheckpoint);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')retryCheckpoint();});
    window.setInterval(()=>{if(document.visibilityState==='visible')retryCheckpoint();},30000);
    window.addEventListener('pagehide',()=>void checkpoint.flush(window.r7vikArenaAccount?.()));
  }
  if(endpoint.arenaQuestEnabled===true){
    // The Arena condition is now in the shared daily quest editor.
    window.r7vikMountCloudQuest=createCloudQuestUI(client,document,()=>window.r7vikArenaAccount(),async account=>{
      const snapshot=await api.state();
      if(snapshot.wallet)window.r7vikCloudQuestWallet(account,snapshot.wallet);
    });
  }
  if(!policy.direct&&endpoint.googleEnabled===true){
    const button=document.getElementById('r7vikGoogleLogin');
    if(button)bindGoogle(client,button,{location,sessionStorage,logoutPending:()=>window.r7vikLogoutPending,onError:window.showAuthError});
  }
  async function arenaRpc(name,args={}){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),4000);
    try{
     const {data,error}=await client.rpc(name,args).abortSignal(controller.signal);
     if(error)throw new Error('Сервер Арены не подтвердил действие.');
     return data;
    }finally{clearTimeout(timer);}
  }
  let lastArenaTank=null;
  const arena=mountResponsiveArena(client,{onFuel,
   account:()=>window.r7vikArenaAccount(),raceActive:()=>!!raceState?.active,
   onBoard:()=>window.r7vikArenaWeekly?.refresh(),onState:data=>{
    if(!tank)return;
    fuelView(data);
    const key=data.match&&tankOwner()+':'+data.match;
    if(data.outcome==='live'&&key&&key!==lastArenaTank){lastArenaTank=key;void tank.refresh(true);}
  },onClose:()=>window.r7vikReturnToRaces?.("arena"),selectedCar:()=>window.r7vikArenaGarageCar(),selectedAuto:car=>window.r7vikArenaSelectedAuto(car),onReward:async()=>{
    const account=window.r7vikArenaAccount();
    const snapshot=await api.state();
    if(snapshot.wallet)window.r7vikArenaWallet(account,snapshot.wallet);
  }});
  window.r7vikArenaOpen=arena.open;
  window.r7vikArenaCancel=arena.cancel;
  if(endpoint.streetEnabled===true){
    let streetAccount=null, streetDistrict='loc1';
    const streetFuel=meter?makeMeteredStreet(arenaRpc,{session:tankOwner,storage:sessionStorage}):null;
    let lastStreetTank=null;
    const street=mountOnlineArena({
     prefix:'r7street',onFuel,onState:data=>{
       if(!tank)return;
       fuelView(data);
       const key=data.match&&tankOwner()+':'+data.match;
       if(data.outcome==='live'&&key&&key!==lastStreetTank){lastStreetTank=key;void tank.refresh(true);}
     },background:()=>window.r7vikOnlineStreetBackground?.(streetDistrict),onClose:()=>window.r7vikReturnToRaces?.('street'),selectedCar:(districtId=streetDistrict)=>{
       const car=window.r7vikStreetCar?.(districtId);
       if(car){
        if(streetFuel&&!streetFuel.start(districtId,car))return null;
        streetDistrict=districtId;
        streetAccount=window.r7vikArenaAccount();
        const title=document.getElementById('r7street-title');
        if(title)title.textContent=window.r7vikOnlineStreetTitle?.(streetDistrict)||'Уличный заезд · 402 м';
       }
       return car;
     },
     visuals:(ctx,x,y,id)=>window.r7vikArenaDraw(ctx,x,y,id),
     async rpc(name,args={}){
      if(name==='r7vik_arena_queue'&&args.p_leave)return {};
      if(!streetAccount||window.r7vikArenaAccount()!==streetAccount)throw new Error('Войди в игру.');
      if(streetFuel)return streetFuel.rpc(name,args);
      const request=client.rpc('r7vik_street_drive_district',name==='r7vik_arena_queue'?{p_district:streetDistrict}:{
        p_attempt:args.p_match,p_action:args.p_action,p_sequence:args.p_sequence??null
      });
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),5000);
      try{
       const {data,error}=await request.abortSignal(controller.signal);
       if(error)throw new Error('Сервер не подтвердил уличный заезд.');
       return data;
      }finally{clearTimeout(timer);}
     },
     onStart:data=>window.r7vikStreetStarted(streetAccount,data.district),
     async onReward(_id,result){
       const account=streetAccount;
       const snapshot=await api.state();
       if(snapshot.wallet)window.r7vikStreetWallet(account,snapshot,result);
     }
    });
    window.r7vikStreetOpen=street.open;
  }

  if(endpoint.dakarEnabled===true){
    let current=null,currentAccount=null,stage='dak1',received=0,inflight=null,attempted=false;
    const owner=()=>window.r7vikArenaAccount?.();
    const request=async(name,args={})=>{
     const ac=new AbortController(),timeout=setTimeout(()=>ac.abort(),5000);
     try{const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
       if(error)throw new Error('Дакар недоступен.');return data;
     }finally{clearTimeout(timeout);}
    };
    const t=createDakarTransport(request,{session:owner,storage:sessionStorage});
    window.r7vikDakarSnapshot=()=>owner()===currentAccount?current:null;
    window.r7vikDakarRefresh=async(automatic=false)=>{
     const account=owner();if(!account||!window.r7vikUsesDakarServer?.())return;
     if(account!==currentAccount){currentAccount=account;current=null;inflight=null;attempted=false;received=0;}
     if(inflight||(automatic&&attempted&&!current)||(automatic&&Date.now()-received<10000))return;
     attempted=true;
     const task=(async()=>{
      try{const value=await request('r7vik_dakar_state');
       if(owner()!==account)return;
       current=value&&typeof value.enabled==='boolean'?value:null;
       if(value?.enabled&&Array.isArray(value.stages)!==true)current=null;
      }catch{if(owner()===account)current=null;}
      finally{if(owner()===account){received=Date.now();window.renderDakarStages?.();}}
     })();
     inflight=task;try{await task;}finally{if(inflight===task)inflight=null;}
    };
    window.setInterval(()=>{if(document.visibilityState==="visible"&&window.r7vikLiveDakarTab?.())void window.r7vikDakarRefresh();},15000);
    const dakar=mountOnlineArena({
     prefix:'r7dakar',rpc:t.rpc,onFuel,
     selectedCar:(requested=stage)=>{
      const car=window.r7vikDakarCar?.();
      if(!car||!t.select(requested,car))return null;
      stage=requested;
      const title=document.getElementById('r7dakar-title');
      if(title)title.textContent='Ралли Дакар · этап '+stage.slice(3);
      return car;
     },
     background:()=>window.r7vikDakarRaceArt?.(stage),
     visuals:(ctx,x,y,id)=>window.r7vikArenaDraw(ctx,x,y,id),
     onClose:()=>window.r7vikReturnToRaces?.('dakar'),
     onStart:data=>window.r7vikDakarFuel?.(owner(),data.fuel),
     onState:data=>{if(tank)fuelView(data);else if(data.reason==='fuel')window.r7vikDakarFuel?.(owner(),data.fuel);},
     async onReward(){
      const account=owner();
      await Promise.all([api.state().then(data=>window.r7vikDakarWallet?.(account,data)),window.r7vikDakarRefresh()]);
     }
    });
    window.r7vikDakarOpen=dakar.open;
  }
  if(endpoint.cupsEnabled===true&&meter){
    const cupOwner=()=>window.r7vikOnlineCupsAccount?.();
    const cups=createCups(arenaRpc,{
     session:cupOwner,storage:sessionStorage,
     onView:()=>{window.renderTournaments?.();window.updateGarageHubBadges?.();},
     onWallet:(who,w)=>window.r7vikCloudQuestWallet?.(who,w)
    });
    let event=null,course=0,terminal=null;
    const c=mountOnlineArena({
     prefix:'r7cup',rpc:cups.drive,onFuel,
     selectedCar:(requested=event)=>{
      const car=window.r7vikCupCar?.();
      if(!car||!cups.select(requested,car)){
       window.showToast?.('Выбери машину и турнир.');return null;
      }
      event=requested;
      const title=document.getElementById('r7cup-title');
      if(title)title.textContent=cups.view()?.events?.find(e=>e.id===event)?.title||'Турнир 402 м';
      return car;
     },
     background:()=>window.r7vikCupTrack?.(course),
     visuals:(ctx,x,y,id)=>window.r7vikArenaDraw(ctx,x,y,id),
     onState:data=>{
      if(Number.isInteger(data.course)&&data.course>=0&&data.course<5)course=data.course;
      fuelView(data);
      if(data.outcome==='live'&&data.new_start)void tank.refresh(true);
      if(data.match&&['finish','no_contest'].includes(data.outcome)&&terminal!==data.match){
       terminal=data.match;void cups.refresh(true);
      }
     },
     onClose:()=>{window.r7vikReturnToRaces?.('tourn');void Promise.all([cups.refresh(true),tank.refresh(true)]);}
    });
    window.r7vikCups=cups;
    window.r7vikCupOpen=c.open;
  }
  try{
   const user=await api.user();
   const identity=accountKeys(user,policy);
   if(!policy.direct&&returned.failed)throw Error('Не удалось завершить вход через Google. Попробуйте ещё раз.');
   if(wantsResume(identity,localStorage,{googleReturn:returned.attempted}))await window.r7vikEnterOnline();
   else if(!policy.direct&&returned.attempted)throw Error('Не удалось завершить вход через Google. Попробуйте ещё раз.');
  }catch(error){if(!policy.direct&&returned.attempted)window.showAuthError(error.message);}
  finally{try{sessionStorage.removeItem(googleMarker);}catch{}}
 }
}

function attachOriginalDesignPanel(w=window,d=document) {
 const fontPairs=Object.freeze({
  system:'inherit',sans:'"Segoe UI", Roboto, sans-serif',mono:'"Courier New", monospace',
  serif:'Georgia, serif',sport:'Impact, "Arial Black", sans-serif'
 });
 const storedFont=Object.fromEntries(Object.entries(fontPairs).map(([k,v])=>[v,k]));
 const design=w.r7vikStockDesignOptions,typography=w.r7vikStockTypographyOptions;
 const who=()=>w.r7vikBankAdminAccount?.()??null;
 const toast=text=>w.showToast?.(text);
 const sourceModel=()=>w.r7vikOriginalDesignDefaults?.();
 const background=/^data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/;
 const isImage=k=>k.endsWith('Bg')||k==='vikiAvatar'||k.startsWith('btnImg.');
 const isIcon=k=>k.startsWith('stat.')||k.startsWith('specIcon.')||k.startsWith('btnIcon.');
 const valid=(k,v)=>{
  if(v===null)return true;
  if(typeof v!=='string')return false;
  if(isImage(k)||(isIcon(k)&&v.startsWith('data:')))return v.length<=(isIcon(k)?40000:210000)&&background.test(v);
  if(k.startsWith('color.'))return /^#[a-f0-9]{6}$/i.test(v);
  if(k.startsWith('font.'))return Object.hasOwn(fontPairs,v);
  if(v!==v.trim()||/[\x00-\x1f\x7f-\x9f<>&"'`\u202a-\u202e\u2066-\u2069]/u.test(v))return false;
  if(k!=='gameTitle'&&/[/\\]/u.test(v))return false;
  return isIcon(k)?[...v].length<=12:!!v&&[...v].length<=45;
 };
 async function open() {
  const host=d.getElementById('r7vik-v62-reference-adminDesignList');
  if(!host||!design||!typography||!sourceModel())return;
  const panel=host.closest('[data-v62-original-section]'),dialog=host.closest('dialog');
  if(!panel||!dialog?.open)return;
  const actor=who(),draft=new Map(),typoDraft=new Map(),invalid=new Set();
  let base=null,typo=null,closed=false,writing=false,loading=0;
  const current=()=>!closed&&host.isConnected&&dialog.open&&actor===who()&&design.current(actor);
  const combined=(map,changes)=>({...map,...Object.fromEntries(changes)});
  function setPreview() {
   // Preview goes only to the verified owner's current tab; the server is
   // never called merely because a control changed.
   typography.preview({current,draft:typoDraft});
   design.preview({current,draft});
  }
  function paint() {
   const model=sourceModel();
   model.typography={};
   const stored=combined(base.values,draft),vis=combined(typo.values,typoDraft);
   for(const key of Object.keys(model.buttons)) {
    const cfg=model.buttons[key];
    if(vis['label.'+key]!=null&&valid('btnText.'+key,vis['label.'+key]))cfg.text=vis['label.'+key];
   }
   for(const [k,v] of Object.entries(stored)){
    if(v===null||!valid(k,v))continue;
    const [family,field]=k.split('.');
    if(!field){
     if(isImage(k)||k==='gameTitle'||k==='exclusiveLabel')model[k]=v;
    }else if(family==='stat'&&Object.hasOwn(model.statIcons,field))model.statIcons[field]=v;
    else if((family==='specIcon'||family==='specLabel')&&Object.hasOwn(model.specConfig,field))
     model.specConfig[field][family==='specIcon'?'icon':'label']=v;
    else if(['btnText','btnImg','btnIcon'].includes(family)&&Object.hasOwn(model.buttons,field))
     model.buttons[field][{btnText:'text',btnImg:'img',btnIcon:'icon'}[family]]=v;
   }
   for(const key of ['header','titles','cards','buttons','race']){
    const font=vis['font.'+key],color=vis['color.'+key];
    model.typography[key]={
     font:Object.hasOwn(fontPairs,font)?fontPairs[font]:'inherit',
     color:typeof color==='string'&&valid('color.'+key,color)?color:'#ffffff'
    };
   }
   w.r7vikRenderOriginalDesign(host,model);
  }
  async function load() {
   [base,typo]=await Promise.all([design.read(),typography.read()]);
   return Boolean(base&&typo&&current());
  }
  function stage(input,k,value,map) {
   if(!valid(k,value)){
    invalid.add(k);input?.setCustomValidity('Проверь значение настройки.');
    return false;
   }
   invalid.delete(k);input?.setCustomValidity('');
   map.set(k,value);setPreview();
   return true;
  }
  function handleValue(e){
   if(!current()||writing||!e.target?.dataset)return;
   const n=e.target,key=n.dataset.designVisual??n.dataset.designSlot;
   if(!key||n.type==='file'||(n.tagName==='SELECT')!==(e.type==='change'))return;
   const style=key.startsWith('font.')||key.startsWith('color.');
   const value=key.startsWith('font.')?storedFont[n.value]:(n.value.trim()||(!isIcon(key)?null:''));
   stage(n,key,value,style?typoDraft:draft);
  }
  host.addEventListener('input',handleValue);
  host.addEventListener('change',handleValue);
  host.addEventListener('change',async e=>{
   const n=e.target,k=n.dataset?.designSlot,file=n.files?.[0];
   if(!current()||writing||n.type!=='file'||!k||!file)return;
   ++loading;
   try{
    const size=isIcon(k)?96:['garageBg','shopBg','auctionBg'].includes(k)?960:480;
    const value=await design.image(file,size);
    if(current()){
     if(stage(n,k,value,draft)&&invalid.size===0)paint();
     else toast('Проверь изменённые поля перед сохранением.');
    }
   }catch(error){if(current())toast(error.message||'Не удалось прочитать изображение.');}
   finally{--loading;if(current())n.value='';}
  });
  host.addEventListener('click',e=>{
   const key=e.target.closest('[data-design-clear]')?.dataset.designClear;
   if(!current()||!key||writing||loading||invalid.size)return;
   stage(null,key,null,draft);paint();
  });
  panel.addEventListener('r7vik-v62-save-design',async()=>{
   if(!current()||writing||!base||!typo)return;
   if(loading)return toast('Дождись обработки изображения.');
   if(invalid.size){host.querySelector(':invalid')?.reportValidity();return;}
   if(!draft.size&&!typoDraft.size)return toast('Нет изменений.');
   writing=true;
   try{
    const saved=await design.confirm({
     p_design:Object.fromEntries(draft),p_visual:Object.fromEntries(typoDraft),
     p_design_revision:base.revision,p_visual_revision:typo.revision
    });
    if(!current())return;
    if(!saved){
     toast('Оформление изменилось в другом сеансе. Открой вкладку заново.');
     return;
    }
    draft.clear();typoDraft.clear();
    await typography.reload();
    if(await load()){setPreview();paint();}
    if(current())toast('Сохранено на сервере.');
   }catch{if(current())toast('Сервер не подтвердил сохранение. Правки не потерялись.');}
   finally{writing=false;}
  });
  dialog.addEventListener('close',()=>{
   closed=true;draft.clear();typoDraft.clear();design.preview(null);typography.preview(null);
  },{once:true});
  if(await load())paint();
  else if(current())host.textContent='Настройки оформления недоступны.';
 }
 w.addEventListener('r7vik-admin-open',()=>void open());
}

