import {resolveStarterResume} from './resume-starter.mjs';
import {firstFiftyConfig,installFirstFiftySite} from './first-fifty-site-entry.mjs';
import './login-screen-vik7.mjs';
import {installNativeEmailRelease} from './native-email-release-entry.mjs';
import {makeNativeEmailPassword} from './native-email-password.mjs';
import {makeBrowserSoloClock} from './browser-solo-clock.mjs';
import {makeStageTournament} from './tournament-stage-client.mjs?v=1';
import {makeQuestSync} from './quest-sync.mjs?v=1';
import {attachRecoveryUI,isRecoveryUser} from './recovery-ui.mjs?v=code-2-pw6';
import {makeCloudSave,progress} from './hybrid-cloud-save.mjs?v=1';
import {closedPasswordLogin,isClosedPasswordUser} from './password-login.mjs?v=1';
import {makeCupCatalog} from './tournament-catalog.mjs?v=1';
import {makeMailPromosBridge} from './mail-promos-bridge.mjs?v=1';
import {makeSupportBridge} from './support-bridge.mjs?v=1';
import {makeHybridPlayerBridge} from './player-bridge.mjs?v=1';
import {makeSharedControls} from './shared-controls.mjs?v=1';
import {makeCupVisibility} from './tournament-visibility.mjs?v=1';
import {googleLogin,isVerifiedGoogleUser} from './google-auth.mjs';
import {makeOnlineApi,starterIds} from './online-api.mjs?v=cup-car-v62';
import {mountResponsiveArena} from './arena-responsive.mjs?v=rules-v62';
import {attachArenaBoard} from './arena-board.mjs?v=1-arena-week-reset-v1';

import {attachGuestSignup} from './guest-signup.mjs';
import {makeGuestStreetClient} from './guest-street-client.mjs';
import {attachDailyTournamentAdmin} from './daily-tournament-admin.mjs';
import {attachAuctionWindows} from './auction-sale-window.mjs';
const d=document,w=window;
const by=id=>d.getElementById(id);
const note=t=>w.showToast?.(t);
const endpoint=w.R7VIK_ONLINE_CONFIG;
const exactRoot='https://shamsikabc-art.github.io/street_racing/';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const firstFifty=firstFiftyConfig(endpoint,location.href);
const authKey=firstFifty?'7vik-tatnet-first-fifty-v1':'7vik-hybrid-google-local-v1';
const redirectMarker=authKey+'-return';
const root=new URL('./',location.href).href;
const eligible=root===exactRoot&&location.protocol==='https:';
if(w.isSecureContext&&(firstFifty||endpoint?.url==='https://ptljdccetxmxgstojrpm.supabase.co')&&globalThis.supabase?.createClient){
 const client=globalThis.supabase.createClient(endpoint.url,endpoint.key,{auth:{flowType:'pkce',detectSessionInUrl:!firstFifty,storageKey:authKey}});
 const api=makeOnlineApi(client,exactRoot);
 let releaseTransport=!!firstFifty;
 if(!firstFifty&&eligible&&endpoint.releaseProtocol==='7vik-r1'){
  try{
   const signal=AbortSignal.timeout(4500), call=client.rpc('r7vik_main_client_ready');
   const {data,error}=await(call.abortSignal?call.abortSignal(signal):call);
   releaseTransport=!error&&data===true;
  }catch{}
 }
 if(!firstFifty||releaseTransport){
 const nativeEmail=releaseTransport&&(!!firstFifty||endpoint.emailRegistrationProtocol==='7vik-email-r1');
 let guestRace=null,nativeGuestClient=null;
 if(releaseTransport&&endpoint.guestStreetProtocol==='7vik-g1'&&w.r7vikGuestStreetIo){
  try{
   const call=client.rpc('r7vik_guest_street_ready');
   const {data,error}=await(call.abortSignal?call.abortSignal(AbortSignal.timeout(4500)):call);
   if(!error&&data===true){
    const guestClient=globalThis.supabase.createClient(endpoint.url,endpoint.key,{auth:{
     flowType:'pkce',detectSessionInUrl:false,storageKey:'7vik-guest-street-anon-v1'
    }});
    nativeGuestClient=guestClient;
    guestRace=makeGuestStreetClient(w,guestClient,{...w.r7vikGuestStreetIo,url:endpoint.url,key:endpoint.key});
    w.r7vikStartVerifiedGuestStreet=guestRace.start;
    w.r7vikPrepareGuestStreet=guestRace.prepare;
    if(endpoint.questActionProtocol==='7vik-q1'){
     const gate=client.rpc('r7vik_hybrid_task_ready');
     const ready=await(gate.abortSignal?gate.abortSignal(AbortSignal.timeout(4500)):gate);
     if(!ready.error&&ready.data===true){w.r7vikGuestStoryReview=guestRace.storyAction;w.r7vikGuestPartReview=guestRace.partAction;w.r7vikGuestFuelBuy=guestRace.buyFuel;w.r7vikGuestDealerBuy=guestRace.buyCar;w.r7vikPrepareVerifiedGuestCar=guestRace.prepareCar;w.r7vikGuestStyle=guestRace.styleCar;w.r7vikGuestBankOp=guestRace.bankOp;}
    }
   }
  }catch{}
 }
 const guest=attachGuestSignup(w,{eligible:releaseTransport,rpc:(...args)=>rpc(...args),progress,guestRace});
 const recoveryFlow=eligible&&!nativeEmail?attachRecoveryUI(client,d,{
  async request(payload){
   const response=await fetch(endpoint.url+'/functions/v1/r7vik-code-account',{
    method:'POST',headers:{apikey:endpoint.key,'content-type':'application/json'},
    credentials:'omit',cache:'no-store',body:JSON.stringify(payload),signal:AbortSignal.timeout(24000)
   });
   return response.json();
  },
  passwordTicket:n=>guest.password(n), enter:()=>enter(),error:msg=>w.showAuthError?.(msg),success:msg=>w.showAuthSuccess?.(msg)
 }):null;
 if(recoveryFlow){
  w.r7vikOnlineAuthMode=login=>recoveryFlow.view(login);
  recoveryFlow.view(true);
  void w.r7vikLegacyLoginAvailable?.().then(available=>{by('legacyLocalLogin').hidden=!available;});
 }

 const keys=new Set(['all','gold','cases','bundles']);
 if(typeof client.from==='function')w.r7vikHybridBankAdmin={
  async read(signal){
   try{
    const {data,error}=await client.from('r7vik_bank_status').select('section,disabled').abortSignal(signal);
    if(error||!Array.isArray(data)||data.length!==keys.size||new Set(data.map(x=>x.section)).size!==keys.size||data.some(x=>!keys.has(x.section)||typeof x.disabled!=='boolean'))return null;
    return data.map(x=>({key:'bank_maintenance_v1_'+x.section,value:{disabled:x.disabled}}));
   }catch{return null;}
  },
  async write(section,disabled,signal){
   if(!w.r7vikSharedControlBridge?.localOwner()||!keys.has(section)||typeof disabled!=='boolean')return null;
   try{
    const {data,error}=await client.rpc('r7vik_set_bank_maintenance',{p_section:section,p_disabled:disabled}).abortSignal(signal);
    const row=Array.isArray(data)?data[0]:data;
    if(error||row?.section!==section||row.disabled!==disabled)return null;
    return [{key:'bank_maintenance_v1_'+section,value:{disabled}}];
   }catch{return null;}
  }
 };
 const config=w.r7vikSharedControlBridge;
 if(config){
  w.r7vikSharedControls=makeSharedControls(client,{
   readLocal:config.read,apply:config.apply,canApply:config.canApply,isAdminOpen:config.isAdminOpen,
   canWrite:config.localOwner,images:[...w.__r7vikInlineImages,...config.trustedStrings()],notify:note
  });
  void localStartupReady.then(()=>w.r7vikSharedControls.refresh());
 }

 const button=by('localGoogleSignIn');
 let identity=null, preparing=false, activeCar=null, token=0, leaving=null;
 const draftTrial=releaseTransport;
 w.r7vikOfflineDraftTrial=draftTrial;
 const localBranch=key=>draftTrial&&w.r7vikOfflineDraftPending?.(key)===true;
 const actor=()=>identity&&w.r7vikHybridLocalAccount?.()===identity.key&&!localBranch(identity.key)&&
   (!draftTrial||navigator.onLine!==false)?identity.key:null;
 const selected=w.r7vikHybridSelectedProfile;
 if(selected)w.r7vikHybridPlayerSettings=makeHybridPlayerBridge((name,args)=>rpc(name,args),{
  who:actor,isOwner:()=>identity?.owner===true,local:selected.read,
  canApply:()=>w.r7vikHybridRaceActive?.()!==true,
  apply:(...args)=>selected.apply(...args),onList:selected.refreshAdmin,notify:note
 });
 const nativeUser=u=>nativeEmail&&u?.is_anonymous===false&&!!u.email_confirmed_at&&typeof u.email==='string'&&u.identities?.some(x=>x.provider==='email');
 const confirmUser=async()=>{
   const u=await api.user();
   if(firstFifty&&!nativeUser(u))throw Error('Нужен подтверждённый аккаунт.');
   if(!uuid.test(u?.id)||(!nativeUser(u)&&!isVerifiedGoogleUser(u)&&!isClosedPasswordUser(u)&&!(recoveryFlow&&isRecoveryUser(u))))throw Error('Нужен подтверждённый аккаунт.');
   const admin=firstFifty&&await rpc('r7vik_is_admin')===true;
   if(firstFifty&&!admin&&await rpc('r7vik_main_client_ready')!==true)throw Error('Аккаунт ещё не допущен к онлайн-игре.');
   if(!firstFifty&&!isVerifiedGoogleUser(u)&&!admin&&(!nativeUser(u)||await rpc('r7vik_is_admin')!==true)){
    const validation=await rpc('r7vik_arena_weekly_board');
    if(validation?.result!=='ready')throw Error('Аккаунт ещё не допущен к онлайн-игре.');
   }
   return u;
 };
 const rpc=async(name,args={})=>{
   const {data,error}=await client.rpc(name,args);
   if(error)throw Error('Сервер Арены не подтвердил запрос.');
   return data;
 };
 const dailyTournaments=attachDailyTournamentAdmin({
  button:by('adminDailyTournamentToggle'),rpc,
  canManage:()=>!!actor()&&identity?.owner===true,notify:note,
  refresh:()=>w.renderAdminTournaments?.()
 });
 w.r7vikAdminDailyTournaments=dailyTournaments;
 const auctionSale=attachAuctionWindows({
  rpc,actor,canManage:()=>!!actor()&&identity?.owner===true,notify:note,
  redraw:view=>{
   if(view!=='auction'&&by('adminModal')?.classList.contains('active')&&!d.activeElement?.closest?.('[data-sale-car]'))w.renderAdminCars?.();
   if(by('citySubAuction')?.getClientRects().length)w.renderAuction?.();
  }
 });
 w.r7vikAuctionSale=auctionSale;
 setInterval(()=>{if(!d.hidden&&by('citySubAuction')?.getClientRects().length)void auctionSale.refresh(true,'auction');},10000);
 setInterval(()=>{if(!d.hidden)auctionSale.tick(by('citySubAuction'));},1000);
 const hooks=w.r7vikHybridCloudHooks;
 const cloud=hooks?makeCloudSave(async(name,args)=>{
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),4500);
  try{
   const call=client.rpc(name,args);
   const {data,error}=await(call.abortSignal?call.abortSignal(ac.signal):call);
   if(error)throw Error('Облако недоступно');
   return data;
  }finally{clearTimeout(timer);}
 },{
  identity:()=>identity?.key,current:actor,
  read:key=>{const local=hooks.read(key);return local?{...local,data:progress(local.profile)}:null;},
  accept:hooks.accept,mark:hooks.mark,notify:msg=>note(msg),applyEconomy:hooks.applyEconomy,applyArena:hooks.applyArena
 }):null;
 const canonicalAuthority=releaseTransport&&cloud;
 if(canonicalAuthority&&endpoint.questActionProtocol==='7vik-q1'){
  try{
   const call=client.rpc('r7vik_hybrid_task_ready');
   const {data,error}=await(call.abortSignal?call.abortSignal(AbortSignal.timeout(4500)):call);
   if(!error&&data===true)w.r7vikQuestReview=async (scope,action,id)=>{
    if(!actor()||w.r7vikHybridRaceActive?.())return false;
    const q={p_scope:scope,p_action:action,p_id:id};
    const out=await cloud.authority('quest-action',q,(rev,nonce)=>rpc('r7vik_hybrid_task_action',{...q,p_revision:rev,p_nonce:nonce}),
     [action==='accept'?'accepted':action==='refresh'?'refreshed':'claimed'],(result,prior)=>{
      const patch=result.patch, keys=['activeQuests','dailyTasks','unlockedFeatures','ownedRims','cash','gold','fuel','lastFuelRegenAt','rep'];
      if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!keys.includes(k)))return null;
      const updates={};for(const key of ['activeQuests','dailyTasks','unlockedFeatures','ownedRims'])if(Object.hasOwn(patch,key))updates[key]=patch[key];
      const delta={};for(const key of ['cash','gold','fuel','rep'])if(Object.hasOwn(patch,key)){
       if(!Number.isSafeInteger(patch[key])||patch[key]<prior[key])return null;
       delta[key]=patch[key]-prior[key];
      }
      return {revision:1,delta,verifiedQuestAction:updates};
     });
    if(out.nonce){void w.saveGame?.();w.updateUI?.();return true;}
    if(action==='refresh')return out.result==='current';
    note(({already_claimed:'Награда уже получена.',already_accepted:'Задание уже принято.',not_complete:'Задание ещё не выполнено.',
     expired:'Срок задания истёк.',fuel_capacity:'В баке нет места для награды.'})[out.result]||'Сервер пока не подтвердил действие.');
    return false;
   };
  }catch{}
 }
 if(canonicalAuthority&&w.r7vikQuestReview)w.r7vikSignedPartBuy=async(car,part,level,price)=>{
  if(!actor()||w.r7vikHybridRaceActive?.()||!Number.isSafeInteger(level)||!Number.isSafeInteger(price)||price<1)return false;
  const q={p_car:car,p_part:part,p_level:level,p_price:price};
  const out=await cloud.authority('part-buy',q,(rev,nonce)=>rpc('r7vik_hybrid_part_buy',{...q,p_save_revision:rev,p_nonce:nonce}),
   ['installed','already_installed'],(r,prior)=>{
    if(r.car!==car||r.part!==part||r.level!==level+1||prior.selectedCarId!==car||!prior.ownedCars?.includes(car)||
      (prior.upgrades?.[car]?.[part]??0)!==level||!r.taskProgress||typeof r.taskProgress!=='object')return null;
    return {revision:1,delta:{cash:-price},target:{car,part},verifiedQuestAction:r.taskProgress,
     garage:()=>({upgrades:{...prior.upgrades,[car]:{...prior.upgrades?.[car],[part]:level+1}}})};
   });
  if(out.nonce){w.r7vikSignedPartComplete?.();return true;}
  note(({quote_changed:'Цена или уровень изменились. Деньги не списаны.',locked:'Запчасть пока закрыта.',
   insufficient_cash:'Не хватает денег.',disabled:'Запчасть недоступна.'})[out.result]||'Покупка пока не подтверждена.');
  return false;
 };
 if(canonicalAuthority&&w.r7vikQuestReview)w.r7vikSignedGarage=async(kind,car,item=null,price=0,cur='cash')=>{
  if(!actor()||w.r7vikHybridRaceActive?.()||!Number.isSafeInteger(price)||price<0||
    !['select','color','rim'].includes(kind)||!['cash','gold','vip'].includes(cur))return false;
  const q={p_kind:kind,p_car:car,p_item:item,p_price:price,p_currency:cur};
  const out=await cloud.authority('garage-action',q,(rev,nonce)=>rpc('r7vik_hybrid_garage_action',{...q,p_revision:rev,p_nonce:nonce}),
   ['applied'],(r,prior)=>{
    if(r.kind!==kind||r.car!==car||r.item!==item||r.paid!==price||!prior.ownedCars?.includes(car))return null;
    const key=kind==='color'?'ownedColors':'ownedRims', slot=kind==='color'?'paint':'rim';
    const patch=kind==='select'?{selectedCarId:car}:{
     [key]:prior[key]?.includes(item)?prior[key]:[...(prior[key]||[]),item],
     carPersonalStyle:{...prior.carPersonalStyle,[car]:{...prior.carPersonalStyle?.[car],[slot]:item}}
    };
    if(kind!=='select'&&prior.selectedCarId!==car)return null;
    return {revision:1,delta:{[cur]:-price},verifiedQuestAction:r.taskProgress,target:{garageVerb:kind,car},
     garage:()=>patch};
   });
  if(out.nonce){w.r7vikSignedGarageDone?.(kind,item);return true;}
  note(({price_changed:'Цена изменилась. Открой тюнинг заново.',unowned_car:'Эта машина не в твоём гараже.',
   respect_required:'Пока не хватает респекта.',insufficient_funds:'Не хватает средств.',unavailable:'Сейчас недоступно.'})[out.result]||'Изменение пока не подтверждено.');
  return false;
 };
 if(canonicalAuthority&&w.r7vikQuestReview)w.r7vikSignedEconomy=async (operation,gold,cash,quest=null,week=null)=>{
  if(!actor()||w.r7vikHybridRaceActive?.()||!Number.isSafeInteger(gold)||!Number.isSafeInteger(cash))return false;
  const q={p_operation:operation,p_gold:gold,p_cash:cash,p_quest:quest,p_week:week};
  const exchange=operation==='exchange',kind=exchange?'bank-exchange':'weekly-award';
  const expectedGold=exchange?-gold:gold;
  const out=await cloud.authority(kind,q,(rev,nonce)=>rpc('r7vik_hybrid_economy_action',{...q,p_revision:rev,p_nonce:nonce}),
   ['applied'],(r,prior)=>{
    if(r.operation!==operation||r.cashDelta!==cash||r.goldDelta!==expectedGold)return null;
    if(exchange)return {revision:1,delta:{cash,gold:expectedGold}};
    const ecoLedger=prior.ecoLedger;
    if(ecoLedger?.weekly?.week!==week||ecoLedger.weekly.claimed?.[quest]||!['arena','street'].includes(quest))return null;
    return {revision:1,delta:{gold:expectedGold},verifiedStreetTasks:{ecoLedger:{...ecoLedger,
     weekly:{...ecoLedger.weekly,claimed:{...ecoLedger.weekly.claimed,[quest]:true}}}}};
   });
  if(out.nonce){w.r7vikSignedEconomyDone?.(operation,gold,cash);return true;}
  note(({not_complete:'Задание ещё не выполнено.',expired:'Неделя задания закончилась.',already_claimed:'Награда уже получена.',
   price_changed:'Курс или награда изменились. Открой раздел заново.',insufficient_gold:'Не хватает золота.',
   unavailable:'Операция сейчас недоступна.'})[out.result]||'Операция пока не подтверждена.');
  return false;
 };
 let orderingBank=false;
 if(canonicalAuthority)w.r7vikSignedBankProduct=async(kind,item)=>{
  const who=actor(),cur=item?.currency,cost=Number(item?.price);
  if(!who||orderingBank||!Number.isSafeInteger(cost)||cost<1||!['cash','gold','vip'].includes(cur)||
    (kind==='bundles'&&cur!=='gold')||w.r7vikHybridRaceActive?.())return null;
  orderingBank=true;
  try{
   const offer=await rpc('r7vik_hybrid_bank_quote',{p_kind:kind,p_id:item.id});
   const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
   if(actor()!==who||offer?.item?.currency!==cur||Number(offer.item.price)!==cost||
    !/^[a-f0-9]{32}$/.test(offer.signature||''))return note('Условия изменились. Открой Банк заново.');
   const shownKeys=kind==='cases'?['rollsCount','rewards']:['cash','gold','vip','fuel','carId','rimId'];
   if(shownKeys.some(k=>JSON.stringify(stable(item[k]??null))!==JSON.stringify(stable(offer.item[k]??null))))
    return note('Награды изменились. Открой Банк заново.');
   if(kind==='cases'&&item.rewards?.car?.enabled&&(w.getCasePrizeCar?.(item)?.id||null)!==offer.prize)
    return note('Приз изменился. Открой Банк заново.');
   const q={p_kind:kind,p_id:item.id,p_signature:offer.signature};
   const out=await cloud.authority('bank-game',q,(rev,nonce)=>rpc('r7vik_hybrid_bank_order',{...q,p_revision:rev,p_nonce:nonce}),
    ['ordered'],r=>{
     if(r.id!==item.id||r.kind!==kind||r.price!==cost||r.currency!==cur||!Array.isArray(r.draws)||
        (kind==='cases'?r.draws.length!==Number(item.rollsCount):r.draws.length!==0)||
        r.draws.some(x=>x?.type==='car'?x.carId!==offer.prize||typeof x.duplicate!=='boolean':
        !['cash','gold','vip','fuel'].includes(x?.type)||!Number.isSafeInteger(x.amount)||x.amount<0))return null;
     return {revision:1,delta:{[cur]:-cost}};
    });
   if(!out.nonce)return note(({maintenance:'Раздел пока закрыт.',insufficient_funds:'Не хватает игровой валюты.',
    price_changed:'Условия изменились. Открой Банк заново.'})[out.result]||'Покупка пока не подтверждена.');
   w.updateUI?.();void w.r7vikHybridMailbox?.refresh();return out;
  }finally{orderingBank=false;}
 };
 const permitReview=draftTrial;
 const slot=w.r7vikOfflineStreetSlot;
 let preparingPermit=false;
 async function preheatStreet(){
  const key=actor(),car=w.r7vikLocalSelectedCar?.();
  if(!permitReview||!key||!car||!cloud||preparingPermit)return;
  preparingPermit=true;
  try{
   await cloud.flush();
   if(actor()!==key)return;
   const revision=hooks.read(key)?.revision;
   if(!Number.isSafeInteger(revision)||revision<1)return;
   const current=slot.read(key), auto=w.r7vikLocalAutoForCar?.(car)===true;
   if(current?.trace)return;
   const same=current?.revision===revision&&current.car===car&&current.auto===auto&&current.event==='loc1';
   if(same&&current.permit)return;
   const nonce=same&&uuid.test(current.request||'')?current.request:crypto.randomUUID();
   if(!same||current.request!==nonce){
    if(!await slot.store(key,{owner:key,revision,car,auto,event:'loc1',request:nonce}))return;
   }
   if(actor()!==key)return;
   const result=await rpc('r7vik_street_offline_permit',{p_event:'loc1',p_car:car,p_nonce:nonce,p_revision:revision,p_auto:auto});
   if(actor()!==key||hooks.read(key)?.revision!==revision||result?.outcome!=='ready'||
      !uuid.test(result.permit)||result.snapshot?.player?.id!==car)return;
   await slot.store(key,{...result,owner:key,revision,car,auto,event:'loc1'});
  }catch{}finally{preparingPermit=false;}
 }
 if(permitReview){
  w.r7vikOpenCachedStreet=(loc,fuel)=>{
   if(navigator.onLine!==false||w.r7vikOfflineDraftPending?.(w.r7vikHybridLocalAccount?.()))return false;
   const key=w.r7vikHybridLocalAccount?.(),p=slot.read(key),car=w.r7vikLocalSelectedCar?.();
   if(!p||p.owner!==key||p.event!==loc.id||p.car!==car||p.trace||
     p.auto!==(w.r7vikLocalAutoForCar?.(car)===true)||p.quote?.fuel!==fuel||
     hooks.read(key)?.revision!==p.revision)return false;
   return w.r7vikBeginLocalSolo?.({who:key,mode:'street',id:loc.id,car,match:p.permit,snapshot:p.snapshot,
    clock:makeBrowserSoloClock,leave:()=>{},confirmed:async()=>{},
    async finish(trace){
     if(!await slot.store(key,{...p,trace}))throw Error('Local receipt not saved');
     return {outcome:'pending',message:'Заезд сохранён. Награда появится после подключения.'};
    }
   })===true;
  };
  setInterval(()=>{if(!d.hidden&&navigator.onLine!==false)void preheatStreet();},2700);
 }
 async function recoverStreetPermit(key,stillActive){
  if(!permitReview||navigator.onLine===false||localBranch(key))return null;
  const p=slot.read(key);
  if(!p?.trace||p.owner!==key||!uuid.test(p.permit))return null;
  try{
   const {data}=await client.auth.getSession(),bearer=data?.session?.access_token;
   if(!bearer||!stillActive())return null;
   const res=await fetch(endpoint.url+'/functions/v1/r7vik-offline-street-finish',{
    method:'POST',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000),
    headers:{apikey:endpoint.key,authorization:'Bearer '+bearer,'content-type':'application/json'},
    body:JSON.stringify({match:p.permit,trace:p.trace})
   });
   if(!res.ok)return null;
   const r=await res.json();
   if(!stillActive()||r?.outcome!=='finish'||r.permit!==p.permit||!Number.isSafeInteger(r.saveRevision))return null;
   return r;
  }catch{return null;}
 }
 const dakarPermitReview=draftTrial;
 const dakarSlot=w.r7vikOfflineDakarSlot;
 let preparingDakar=false;
 async function preheatDakar(){
  const key=actor(),car=w.r7vikLocalSelectedCar?.(),stage=w.r7vikNextPreparedDakar?.();
  if(!dakarPermitReview||!key||!car||!stage||!cloud||preparingDakar)return;
  preparingDakar=true;
  try{
   await cloud.flush();
   if(actor()!==key)return;
   const revision=hooks.read(key)?.revision;
   if(!Number.isSafeInteger(revision)||revision<1)return;
   const current=dakarSlot.read(key), auto=w.r7vikLocalAutoForCar?.(car)===true;
   if(current?.trace)return;
   const same=current?.revision===revision&&current.car===car&&current.auto===auto&&current.event===stage;
   if(same&&current.permit)return;
   const nonce=same&&uuid.test(current.request||'')?current.request:crypto.randomUUID();
   if(!same||current.request!==nonce){
    if(!await dakarSlot.store(key,{owner:key,revision,car,auto,event:stage,request:nonce}))return;
   }
   if(actor()!==key)return;
   const result=await rpc('r7vik_dakar_offline_permit',{p_event:stage,p_car:car,p_nonce:nonce,p_revision:revision,p_auto:auto});
   if(actor()!==key||hooks.read(key)?.revision!==revision||result?.outcome!=='ready'||
      !uuid.test(result.permit)||result.snapshot?.player?.id!==car)return;
   await dakarSlot.store(key,{...result,owner:key,revision,car,auto,event:stage});
  }catch{}finally{preparingDakar=false;}
 }
 if(dakarPermitReview){
  w.r7vikOpenCachedDakar=(loc,fuel)=>{
   if(navigator.onLine!==false||w.r7vikOfflineDraftPending?.(w.r7vikHybridLocalAccount?.()))return false;
   const key=w.r7vikHybridLocalAccount?.(),p=dakarSlot.read(key),car=w.r7vikLocalSelectedCar?.();
   if(!p||p.owner!==key||p.event!==loc.id||p.car!==car||p.trace||
     p.auto!==(w.r7vikLocalAutoForCar?.(car)===true)||p.quote?.fuel!==fuel||
     hooks.read(key)?.revision!==p.revision)return false;
   return w.r7vikBeginLocalSolo?.({who:key,mode:'dakar',id:loc.id,car,match:p.permit,snapshot:p.snapshot,
    clock:makeBrowserSoloClock,leave:()=>{},confirmed:async()=>{},
    async finish(trace){
     if(!await dakarSlot.store(key,{...p,trace}))throw Error('Local receipt not saved');
     return {outcome:'pending',message:'Заезд сохранён. Награда появится после подключения.'};
    }
   })===true;
  };
  setInterval(()=>{if(!d.hidden&&navigator.onLine!==false)void preheatDakar();},2700);
 }
 async function recoverDakarPermit(key,stillActive){
  if(!dakarPermitReview||navigator.onLine===false||localBranch(key))return null;
  const p=dakarSlot.read(key);
  if(!p?.trace||p.owner!==key||!uuid.test(p.permit))return null;
  try{
   const {data}=await client.auth.getSession(),bearer=data?.session?.access_token;
   if(!bearer||!stillActive())return null;
   const res=await fetch(endpoint.url+'/functions/v1/r7vik-offline-dakar-finish',{
    method:'POST',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000),
    headers:{apikey:endpoint.key,authorization:'Bearer '+bearer,'content-type':'application/json'},
    body:JSON.stringify({match:p.permit,trace:p.trace})
   });
   if(!res.ok)return null;
   const r=await res.json();
   if(!stillActive()||r?.outcome!=='finish'||r.permit!==p.permit||!Number.isSafeInteger(r.saveRevision))return null;
   return r;
  }catch{return null;}
 }
 const authorityMessage=result=>note(({pending:'Сервер пока не подтвердил действие. Повтори ту же операцию.',
 funds:'Не хватает средств.',fuel:'Не хватает топлива.',quote:'Условия изменились.',
 fuel_refresh:'Серверу нужно обновить остаток топлива.',wallet_mismatch:'Сохранение и счёт не совпадают.'})[result]||'Действие не подтверждено сервером.');
 if(canonicalAuthority) {
  let streetBusy=false;
  w.r7vikStreetReview=async (district,fuelCost)=>{
   const who=actor(),car=w.r7vikLocalSelectedCar?.();
   if(!who||!car||streetBusy)return;
   streetBusy=true;
   try{
    const q={p_event:district,p_car:car};
    q.p_auto=w.r7vikLocalAutoForCar?.(car)===true;
    const out=await cloud.authority('street-start',q,(rev,nonce)=>rpc('r7vik_hybrid_street_start',{...q,p_nonce:nonce,p_save_revision:rev}).then(r=>({...r,result:r?.outcome==='live'?'live':r?.reason})),
     ['live'],{revision:1,delta:{fuel:-fuelCost}});
    if(!out.nonce||actor()!==who||!out.snapshot||!out.match)return authorityMessage(out.result);
    void w.saveGame?.();w.updateUI?.();
    const leave=()=>rpc('r7vik_solo_leave',{p_match:out.match}).catch(()=>null);
    const opened=w.r7vikBeginLocalSolo?.({who,mode:'street',id:district,car,match:out.match,snapshot:out.snapshot,
     clock:makeBrowserSoloClock,leave,confirmed:async()=>{},
     async finish(trace){
      if(actor()!==who)throw Error('Account changed');
      const final=await cloud.authority('street-finish',{match:out.match},async()=>{
       const {data}=await client.auth.getSession(), bearer=data?.session?.access_token;
       if(actor()!==who||!bearer)throw Error('Account changed');
       const res=await fetch(endpoint.url+'/functions/v1/r7vik-solo-finish',{
        method:'POST',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000),
        headers:{apikey:endpoint.key,authorization:'Bearer '+bearer,'content-type':'application/json'},
        body:JSON.stringify({match:out.match,trace})
       });
       if(!res.ok)throw Error('No confirmed result');
       const response=await res.json();
       return {...response,result:response.outcome};
      },['finish'],r=>{
       const prize=r?.reward;
       if(!prize||!['cash','gold','vip','respect'].every(k=>Number.isSafeInteger(prize[k])&&prize[k]>=0))return null;
       if(!r.taskProgress||typeof r.taskProgress!=='object'||Array.isArray(r.taskProgress))return null;
       return {revision:1,delta:{cash:prize.cash,gold:prize.gold,vip:prize.vip,rep:prize.respect},verifiedStreetTasks:r.taskProgress};
      });
      if(!final.nonce){
       if(['no_contest','cancelled'].includes(final?.outcome))return final;
       throw Error('Wait for canonical Street result');
      }
      void w.saveGame?.();w.updateUI?.();
      return final;
     }
    });
    if(!opened){await leave();authorityMessage('unavailable');}
   }finally{streetBusy=false;}
  };
 }
 if(canonicalAuthority) w.r7vikBuyCarReview=async (car,section,currency)=>{
  if(!actor()||!car||!Number.isSafeInteger(car.price))return authorityMessage('quote');
  const q={p_car:car.id,p_section:section,p_price:car.price,p_currency:currency};
  const out=await cloud.authority('car-buy',q,(rev,nonce)=>rpc('r7vik_hybrid_shop_purchase',{...q,p_save_revision:rev,p_nonce:nonce}),
   ['purchased','already_purchased'],{revision:1,delta:{[currency]:-car.price},
    garage:prior=>{
     if(prior.ownedCars.includes(car.id)||Object.hasOwn(prior.upgrades,car.id))return null;
     return {ownedCars:[...prior.ownedCars,car.id],selectedCarId:car.id,
      upgrades:{...prior.upgrades,[car.id]:{engine:0,turbo:0,tires:0,weight:0,nitro:0,transmission:0}}};
    }});
  if(out.nonce&&out.car===car.id)return w.r7vikCarPurchaseReviewCompleted?.(car,section);
  const known={price_changed:'Цена изменилась. Покупка не списана.',unavailable:'Машина недоступна.',
    garage_mismatch:'Сохранение и гараж не совпадают.',insufficient_funds:'Не хватает средств.',
    respect_required:'Не хватает респекта.',already_owned:'Машина уже в гараже!'};
  if(known[out.result])return note(known[out.result]);
  authorityMessage(out.result);
 };
 if(canonicalAuthority) w.r7vikRefuelReview=async it=>{
  const who=actor();
  if(!who||!it||!Number.isSafeInteger(Number(it.price))||!Number.isSafeInteger(Number(it.amount)))return authorityMessage('quote');
  const q={p_offer:it.id,p_currency:it.currency||'cash',p_price:Number(it.price),p_amount:Number(it.amount),p_offer_revision:it.offerRevision};
  if(!Number.isSafeInteger(q.p_offer_revision)){
   const offer=await rpc('r7vik_hybrid_fuel_quote',{p_offer:it.id});
   if(actor()!==who||offer?.offer!==it.id||offer.price!==q.p_price||offer.currency!==q.p_currency||
    offer.amount!==q.p_amount||!Number.isSafeInteger(offer.revision))return authorityMessage('quote');
   q.p_offer_revision=offer.revision;
  }
  const out=await cloud.authority('refuel',q,(rev,nonce)=>rpc('r7vik_hybrid_refuel',{...q,p_save_revision:rev,p_nonce:nonce}),
   ['purchased'],(r,prior)=>{
    if(r.offer!==q.p_offer||r.amount!==q.p_amount||!Number.isSafeInteger(r.fuelDelta)||r.fuelDelta<q.p_amount||
     r.fuelDelta>q.p_amount+Math.max(0,10-prior.fuel)||!r.taskProgress||typeof r.taskProgress!=='object')return null;
    return {revision:1,delta:{[q.p_currency]:-q.p_price,fuel:r.fuelDelta},verifiedQuestAction:r.taskProgress};
   });
  if(out.nonce)w.r7vikSignedFuelDone?.(q.p_amount);
  else authorityMessage(out.result);
 };
 let dealerQuotes=null;
 if(canonicalAuthority){
  w.r7vikDealerQuotes=()=>dealerQuotes?.who===actor()?dealerQuotes:null;
  w.r7vikRefreshDealerQuotes=async()=>{
   const who=actor();
   if(!who)return false;
   const data=await rpc('r7vik_car_buyback_list');
   if(actor()!==who||!Array.isArray(data?.rows))return false;
   const quotes=new Map(data.rows.filter(r=>typeof r?.car==='string'&&Number.isSafeInteger(r.cash)&&
    Number.isSafeInteger(r.revision)&&typeof r.purchase==='string').map(r=>[r.car,r]));
   dealerQuotes={who,starter:data.starter,quotes};w.renderCityBuyback?.();return true;
  };
  w.r7vikSignedSellback=async(car,seen)=>{
   const who=actor();if(!who||w.r7vikHybridRaceActive?.())return false;
   const own=dealerQuotes?.who===who?dealerQuotes.quotes.get(car):null;
   if(!own||own.cash!==seen||own.vip||own.cash<=0)return note('Открой автодилера заново, чтобы проверить цену.');
   const q={p_car:car,p_cash:own.cash,p_offer_revision:own.revision,p_purchase:own.purchase};
   const out=await cloud.authority('sellback',q,(rev,nonce)=>rpc('r7vik_hybrid_sellback',{...q,p_save_revision:rev,p_nonce:nonce}),
    ['sold'],(r,prior)=>{
     if(r.car!==car||r.cash!==seen||!prior.ownedCars?.includes(car)||prior.ownedCars.length<=1)return null;
     const ownedCars=prior.ownedCars.filter(x=>x!==car);
     return {revision:1,delta:{cash:seen},target:{dealerSale:car},garage:()=>({ownedCars,
      upgrades:Object.fromEntries(Object.entries(prior.upgrades||{}).filter(([k])=>k!==car)),
      selectedCarId:prior.selectedCarId===car?ownedCars[0]:prior.selectedCarId})};
    });
   if(!out.nonce){note(({starter:'Стартовое авто нельзя продать.',price_changed:'Цена изменилась, повтори с новой котировкой.',
    in_race:'Сначала заверши текущий заезд.'})[out.result]||'Продажа пока не подтверждена.');
    if(out.result==='price_changed')void w.r7vikRefreshDealerQuotes();return false;}
   dealerQuotes.quotes.delete(car);w.r7vikSignedSellDone?.(car,seen);return true;
  };
 }
 async function stageRpc(name,args){
  if(!canonicalAuthority||!['cup:join','cup:start'].includes(name))return rpc(name,args);
  const t=w.r7vikHybridCupCatalog.list().find(x=>x.id==='tourn_online_'+args.p_cup);
  if(!t)return {result:'quote',reason:'quote'};
  const join=name==='cup:join', fee=Number(t.entryFeeAmount)||0, currency=t.entryFeeCurrency||'cash';
  const q={p_operation:join?'join':'start',p_cup:args.p_cup,p_edition_revision:t.hybridCupRevision,p_car:args.p_car,p_currency:currency,p_fee:fee};
  const out=await cloud.authority(name,q,(rev,nonce)=>rpc('r7vik_hybrid_cup_transaction',{...q,p_save_revision:rev,p_attempt:join?null:nonce}),
   ['new','duplicate'],{revision:join&&!fee?0:1,delta:join?{[currency]:-fee}:{fuel:-1}});
  if(!out.nonce)return {result:out.result,reason:out.result};
  void w.saveGame?.();w.updateUI?.();
  if(join)return out;
  return rpc('r7vik_hybrid_cup_replay_read',{p_match:out.match});
 }
 if(cloud){
  w.r7vikHybridCloud=cloud;
  w.r7vikHybridSnapshot=(key,p)=>actor()===key?progress(p):null;
 }
 let checkingDraft=false;
 async function checkDraftAgainstCloud(key){
  const base=w.r7vikOfflineDraftBase?.(key);
  if(!base||checkingDraft||navigator.onLine===false||identity?.key!==key)return;
  checkingDraft=true;
  try{
   const remote=await rpc('r7vik_hybrid_cloud_get');
   if(identity?.key!==key||w.r7vikHybridLocalAccount?.()!==key||
      w.r7vikOfflineDraftBase?.(key)!==base||!Number.isSafeInteger(remote?.revision))return;
   w.r7vikOfflineDraftCloudStatus=remote.revision===base?'unmerged':remote.revision===0?'empty':'diverged';
   if(remote.revision===base)note('Заезды сохранены на этом устройстве. Облако пока не обновлено.');
   else note('Облачное сохранение изменилось. Заезды на этом устройстве сохранены отдельно.');
  }catch{}finally{checkingDraft=false;}
 }
 if(draftTrial)w.addEventListener('online',()=>{
   const key=identity?.key;
   if(localBranch(key))void checkDraftAgainstCloud(key);
   else if(((permitReview&&slot.read(key)?.trace)||(dakarPermitReview&&dakarSlot.read(key)?.trace))&&!w.r7vikHybridRaceActive?.())void enter().catch(()=>{});
 });
 async function enter(verified=null,flow=null,claimedNickname=null,guestImported=false){
   const id=++token;
   const user=verified||await confirmUser();
   let owner=false;
   if(isVerifiedGoogleUser(user)||nativeUser(user))try{owner=await rpc('r7vik_is_admin')===true;}catch{}
   if(id!==token)return;
   const key='google_'+user.id.toLowerCase();
   const useNative=nativeUser(user);
   const publicLogin=recoveryFlow&&isRecoveryUser(user)?await recoveryFlow.who():null;
   if(id!==token)return;
   if(!useNative)await guest.transfer(user,publicLogin);
   if(id!==token)return;
   identity={key,user,owner};
   let name=claimedNickname||publicLogin||String(user.user_metadata?.preferred_username||user.user_metadata?.full_name||(isClosedPasswordUser(user)?user.email.split('@')[0]:'Гонщик Google')).slice(0,40);
   if(draftTrial){
    await hooks?.ready();
    if(id!==token)return;
    if(localBranch(key)){
     cloud?.reset();
     await w.r7vikHybridEnter(name,key,false);
     void checkDraftAgainstCloud(key);
     return;
    }
   }
   let recovered=null,recoveredDakar=null;
   if(cloud){
    await hooks.ready();
    if(id!==token)return;
    if(releaseTransport&&navigator.onLine!==false){
     await w.r7vikQuestSync?.refresh();
     if(id!==token||identity?.key!==key)return;
     let result;
     if(useNative&&!owner){
      const current=await api.state();
      if(id!==token||identity?.key!==key)return;
      if(current.profile?.nickname&&current.starter){
       name=current.profile.nickname;
       result={result:'ready'};
      }else if(guestImported&&flow==='signup'&&typeof claimedNickname==='string'){
       result=await rpc('r7vik_hybrid_account_open',{p_nickname:claimedNickname});
       if(id!==token||identity?.key!==key)return;
       const after=await api.state();
       if(id!==token||identity?.key!==key)return;
       if(!['opened','ready'].includes(result?.result)||!after.starter||after.profile?.nickname!==claimedNickname)
        throw Error('Перенос гаража ещё не подтверждён.');
       name=after.profile.nickname;
      }else{
       const resumeNickname=await resolveStarterResume({firstFifty:!!firstFifty,flow,nickname:claimedNickname,rpc});
       if(id!==token||identity?.key!==key)return;
       if(!resumeNickname)throw Object.assign(Error('Нужно завершить регистрацию на этом устройстве.'),{code:'account_not_admitted'});
       result=await w.r7vikChooseOnlineStarter?.(p_starter=>
        rpc('r7vik_email_account_open_named',{p_nickname:resumeNickname,p_starter}));
       if(id!==token||identity?.key!==key)return;
       if(result?.nickname)name=result.nickname;
      }
     }else result=await rpc('r7vik_hybrid_account_open',{p_nickname:name});
     if(id!==token||identity?.key!==key)return;
     if(!['opened','ready','disabled','existing_profile','guest_save'].includes(result?.result))
      throw Error('Не удалось подготовить профиль. Попробуй войти ещё раз.');
    }
    recovered=await recoverStreetPermit(key,()=>id===token&&identity?.key===key);
    recoveredDakar=await recoverDakarPermit(key,()=>id===token&&identity?.key===key);
    if(id!==token||!await cloud.prepare(key)||id!==token)return;
    if(recovered&&hooks.read(key)?.revision>=recovered.saveRevision)await slot.clear(key,recovered.permit);
    if(recoveredDakar&&hooks.read(key)?.revision>=recoveredDakar.saveRevision)await dakarSlot.clear(key,recoveredDakar.permit);
   }
   await w.r7vikHybridEnter(name,key,owner);
   if((recovered||recoveredDakar)&&!slot.read(key)?.trace&&!dakarSlot.read(key)?.trace)note('Офлайн-заезды засчитаны.');
   if(cloud&&actor()===key&&id===token){
    w.saveGame?.();
   }
   if(permitReview&&actor()&&id===token)void preheatStreet();
   if(dakarPermitReview&&actor()&&id===token)void preheatDakar();
   if(actor()&&id===token){paint();void board.refresh();void w.r7vikHybridPlayerSettings?.own();void w.r7vikHybridCupCatalog?.refresh();}
 }
 if(nativeEmail){
  const recovery=globalThis.supabase.createClient(endpoint.url,endpoint.key,{auth:{
   detectSessionInUrl:false,persistSession:false,autoRefreshToken:false,storageKey:authKey+'-email-recovery'
  }});
  const old=makeNativeEmailPassword({client,recovery,enter:async()=>{
   if(leaving)await leaving;
   await enter(await confirmUser());
  }});
  w.r7vikUsingEmailSettings=true;
  const openEmailGarage=async(user,flow,nickname,guestImported)=>{
   await enter(user,flow,nickname,guestImported);
   if(w.r7vikHybridLocalAccount?.()!=='google_'+user.id.toLowerCase())throw Error('Гараж пока не открыт.');
   w.closeSettingsModal?.();
  };
  const installed=firstFifty?installFirstFiftySite({config:firstFifty,ready:releaseTransport,client,
   verify:confirmUser,enter:openEmailGarage,window:w}):
   installNativeEmailRelease({site:location.href,endpoint,releaseReady:releaseTransport,window:w,
    client,guestClient:nativeGuestClient,guestRace,progress,old,
    enter:async(_user,flow,nickname,guestImported)=>openEmailGarage(await confirmUser(),flow,nickname,guestImported)});
  if(!installed)throw Error('Форма входа не установлена.');
  w.r7vikShowEmailGuestRegister=()=>w.r7vikEmailAuthTab?.('register');
  const loginCarRpc=async(n,p)=>rpc(n,p||{});
  w.r7vikInstallLoginCarService?.({read:()=>loginCarRpc('r7vik_login_car_read'),
   write:id=>loginCarRpc('r7vik_login_car_write',{p_car_id:id})});
 }
 let passwordPending=false;
 w.r7vikHybridPasswordLogin=async(login,password)=>{
   if(!eligible||passwordPending)return;
   passwordPending=true;
   try{
    if(leaving)await leaving;
    if(!recoveryFlow){
     const user=await closedPasswordLogin(client,login,password);
     await enter(user);
    }else{
     await recoveryFlow.login(login,password);
     await enter();
    }
   }catch(e){w.showAuthError?.(e?.message||'Вход не выполнен.');}
   finally{passwordPending=false;}
 };
 async function beginGoogle(){
   if(!eligible){note('Вход через Google доступен на основном сайте 7VIK.');return;}
   if(button.disabled)return;
   button.disabled=true;
   try{
    if(leaving)await leaving;
    await guest.google();
    try{sessionStorage.setItem(redirectMarker,'1');}catch{}
    await googleLogin(client,exactRoot)();
   }catch{try{sessionStorage.removeItem(redirectMarker);}catch{} w.showAuthError?.('Не удалось открыть вход через Google.');}
   finally{button.disabled=false;}
 }
 if(!nativeEmail)button?.addEventListener('click',()=>void beginGoogle());
 if(button)button.hidden=nativeEmail;
 w.r7vikHybridGoogleButton=()=>nativeEmail?note('Войди через почту, чтобы открыть онлайн-режим.'):document.getElementById('authScreen')?.classList.contains('hidden')?note('Выйди в меню входа и нажми «Войти через Google».'):void beginGoogle();
 w.r7vikHybridLogout=()=>{
  token++;arena.cancel();w.r7vikHybridPlayerSettings?.clear();
  const flush=cloud?.flush();
  identity=null;activeCar=null;dailyTournaments.clear();auctionSale.clear();paint();
  leaving=Promise.resolve(flush).catch(()=>{}).then(()=>{
   cloud?.reset();return client.auth.signOut({scope:'local'});
  }).catch(()=>{}).finally(()=>{leaving=null;});
 };
 w.r7vikHybridProfile=actor;
 w.r7vikBankAdminAccount=actor; // Arena board integration only.
 const ensureSupportProfile=async()=>{
   const who=actor();if(!who)return false;
   const profile=await api.state();if(actor()!==who)return false;
   if(profile.profile)return true;
   const nickname='racer_'+identity.user.id.replaceAll('-','').slice(0,17);
   try{await api.createProfile(nickname);return actor()===who;}
   catch{return actor()===who&&Boolean((await api.state()).profile);}
 };
 w.r7vikHybridSupport=makeSupportBridge(rpc,{
  actor,isOwner:()=>identity?.owner===true,prepare:ensureSupportProfile,
  visible:()=>w.document.getElementById('adminModal')?.classList.contains('active')&&w.document.getElementById('adm-support')?.classList.contains('active')?'admin':w.document.getElementById('supportModal')?.classList.contains('active')?'player':null,
  changed:admin=>admin?w.renderAdminSupport?.():w.renderPlayerSupportList?.()
 });
 const cupClaim=async(id,nonce,award)=>{
  if(!canonicalAuthority||!uuid.test(id)||!award||(!award.tournamentTrophy&&!['cash','gold','vip'].some(k=>award[k])))return false;
  const trophy=award.tournamentTrophy;
  const out=await cloud.authority('cup-prize',{id},async rev=>{
   const result=await rpc('r7vik_hybrid_cup_prize_claim',{p_delivery:id,p_revision:rev,p_nonce:nonce});
   if(!['claimed','already_claimed'].includes(result?.result))return result;
   if(!trophy)return {...result,saveRevision:result.revision};
   const saved=await rpc('r7vik_hybrid_cloud_get');
   const entry=saved?.data?.tournamentTrophies?.find(t=>t.tournamentId===trophy.tournamentId);
   if(!entry||saved?.revision!==result.revision||entry.tournamentName!==trophy.title||
      entry.trophyArtId!==trophy.art||entry.place!==trophy.place||entry.id!=='cup_'+trophy.tournamentId||
      !/^\d{2}\.\d{2}\.\d{4}$/.test(entry.date))return null;
   return {...result,entry,saveRevision:result.revision};
  },['claimed','already_claimed'],result=>({
   revision:1,delta:Object.fromEntries(['cash','gold','vip'].filter(k=>award[k]).map(k=>[k,award[k]])),
   garage:prior=>{
    const trophies=prior.tournamentTrophies;
    if(!Array.isArray(trophies)||trophy&&trophies.some(t=>t.tournamentId===trophy.tournamentId))return null;
    const add=award.carId&&!prior.ownedCars.includes(award.carId)?award.carId:null;
    return {ownedCars:add?[...prior.ownedCars,add]:prior.ownedCars,
      upgrades:add?{...prior.upgrades,[add]:{engine:0,turbo:0,tires:0,weight:0,nitro:0,transmission:0}}:prior.upgrades,
      tournamentTrophies:trophy?[result.entry,...trophies]:trophies};
   },
   apply:hooks.applyVerifiedCupMail
  }));
  if(!out?.nonce)return false;
  w.updateUI?.();
  return true;
 };
 const ordinaryClaim=async (id,proof,award,native=false)=>{
  if(!canonicalAuthority||!uuid.test(id)||!uuid.test(proof)||!award||(!native&&award.tournamentTrophy))return false;
  const fields=['cash','gold','vip','rep','fuel','carId','rimId'];
  const out=await cloud.authority('ordinary-mail',{id,proof},rev=>native?rpc('r7vik_hybrid_native_mail_claim',{p_id:id,p_rev:rev,p_nonce:proof}):rpc('r7vik_hybrid_ordinary_mail_claim',
   {p_delivery:id,p_revision:rev,p_nonce:proof}),['claimed'],(result,prior,rev)=>{
    if(!result.reward||!fields.every(k=>(result.reward[k]??null)===(award[k]??null))||
      !Number.isSafeInteger(result.saveRevision))return null;
    if(result.saveRevision<=rev)return {knownOrdinaryReceipt:true};
    if(!Number.isSafeInteger(result.fuelDelta)||result.fuelDelta<(award.fuel||0)||
      result.fuelDelta>(award.fuel||0)+(award.fuel?10:0))return null;
    const add=award.carId&&!prior.ownedCars.includes(award.carId)?award.carId:null;
    if(result.carAdded!==add||(add&&!w.r7vikHybridCarExists?.(add)))return null;
    const expected={revision:1,delta:Object.fromEntries(['cash','gold','vip','rep'].filter(k=>award[k]).map(k=>[k,award[k]]))};
    if(result.fuelDelta)expected.delta.fuel=result.fuelDelta;
    const rim=award.rimId&&!prior.ownedRims.includes(award.rimId)?award.rimId:null;
    const trophy=result.trophy,tr=award.tournamentTrophy;
    if(tr?(trophy?.tournamentId!==tr.tournamentId||trophy.id!=='cup_'+tr.tournamentId||
      trophy.tournamentName!==tr.title||trophy.trophyArtId!==tr.art||trophy.place!==tr.place||
      !/^[0-9]{2}[.][0-9]{2}[.][0-9]{4}$/.test(trophy.date)):!!trophy)return null;
    if(add||rim||trophy){
     expected.garage=()=>({ownedCars:add?[...prior.ownedCars,add]:prior.ownedCars,
      upgrades:add?{...prior.upgrades,[add]:{engine:0,turbo:0,tires:0,weight:0,nitro:0,transmission:0}}:prior.upgrades,
      ...(rim?{ownedRims:[...prior.ownedRims,rim]}:{}),
      tournamentTrophies:trophy?[trophy,...prior.tournamentTrophies]:prior.tournamentTrophies});
     expected.apply=hooks.applyVerifiedCupMail;
    }
    return expected;
   });
  if(out?.nonce){w.updateUI?.();return true;}
  return out?.result==='already_claimed';
 };
 w.r7vikHybridMailbox=makeMailPromosBridge(rpc,{
  actor,isOwner:()=>identity?.owner===true,mailRender:()=>w.r7vikHybridMailViewChanged?.(),
  promoRender:()=>w.renderAdminPromo?.(),credit:(...args)=>w.r7vikHybridMailCredit?.(...args),
  cupClaim,ordinaryClaim,checkTournamentPrizes:()=>rpc('r7vik_hybrid_cup_my_mail'),
  prepare:()=>w.r7vikHybridPlayerSettings?.own()??false
 });
 w.r7vikHybridCupVisibility=makeCupVisibility(rpc,{
  canWrite:()=>Boolean(actor())&&identity?.owner===true&&config?.localOwner()===true,
  changed:()=>w.r7vikHybridCupScheduleChanged?.()
 });
 w.r7vikHybridCupCatalog=makeCupCatalog(rpc,{
  canWrite:()=>Boolean(actor())&&identity?.owner===true&&config?.localOwner()===true,
  changed:()=>w.r7vikHybridCupScheduleChanged?.()
 });
 void localStartupReady.then(()=>Promise.all([w.r7vikHybridCupCatalog.refresh(),w.r7vikHybridCupVisibility.refresh()]));
 const questHooks=w.r7vikQuestHooks;
 if(eligible&&questHooks){
  w.r7vikQuestSync=makeQuestSync(client,{
   canWrite:()=>!!actor()&&identity?.owner===true,
   key:actor,ready:questHooks.ready,canApply:questHooks.canApply,apply:questHooks.apply,notify:note
  });
  void w.r7vikQuestSync.refresh();
 }
 if(canonicalAuthority){
  const review=makeStageTournament({client,url:endpoint.url,key:endpoint.key,rpc:stageRpc,actor,
   selected:()=>w.r7vikLocalSelectedCar?.(),notify:note,available:()=>true,
   beginLocal:opts=>w.r7vikBeginLocalSolo?.(opts),rerender:()=>w.r7vikHybridCupScheduleChanged?.()
  });
  w.r7vikHybridCupReview=review;
  let last=0;
  w.r7vikMaybeRefreshCupReview=events=>{
   const now=Date.now();if(now-last<4000)return;
   last=now;return review.refresh(events);
  };
  setInterval(()=>{if(!d.hidden&&w.r7vikHybridTournamentVisible?.())void review.refresh(w.r7vikHybridCupCatalog.list());},12000);
 }
 const board=attachArenaBoard(client,w);
 w.r7vikArenaBoardVisible=()=>actor()&&w.r7vikHybridArenaVisible?.()&&!d.hidden;
 w.r7vikRepaintArenaBoard=paint;
 function paint(){
  const node=by('arenaList');if(!node)return;
  const make=(tag,css,value)=>{
    const el=d.createElement(tag);if(css)el.className=css;if(value!==undefined)el.textContent=String(value);return el;
  };
  const signed=Boolean(actor()),view=signed?board?.current():null,ready=view?.result==='ready';
  if(!signed){
    node.replaceChildren(make('p','arena-reference-copy',firstFifty?'Для заезда с другим игроком войди через почту. Остальная игра работает без интернета.':'Для заезда с другим игроком войди через Google. Остальная игра работает без интернета.'));
    return;
  }
  const stat=make('section','card arena-reference-panel arena-reference-stats');
  const rank=make('section','card arena-reference-panel arena-reference-board');
  const rows=ready?view.rows:[],mine=rows.find(r=>r.me);
  const win=ready?view.wins:0,loss=ready?view.losses:0;
  const header=(card,title,label)=>{
    const head=make('div','arena-reference-head');
    head.append(make('h2','arena-reference-title',title),make('span','arena-reference-badge',label));
    card.append(head);
  };
  header(stat,'📊 Результаты игрока (Арена)','Винрейт: '+(ready?(win+loss?Math.round(win/(win+loss)*100):0)+'%':'—'));
  const counts=make('div','arena-reference-counts');
  const count=(label,n,losses=false)=>{
    const box=make('div','arena-reference-count'+(losses?' is-loss':''));
    box.append(make('span','',label),make('strong','',ready?n:'—'));return box;
  };
  counts.append(count('🏆 Победы',win),count('💥 Поражения',loss,true));
  stat.append(counts);
  header(rank,'🏆 Топ-50 лидеров Арены (Неделя)',mine?'Ваше место: #'+mine.place:ready?'Вне Топ-50':'—');
  if(!rows.length)rank.append(make('p','arena-reference-copy',ready?'На этой неделе зачётных заездов пока нет.':view?'Таблица пока недоступна.':'Загружаем рейтинг…'));
  else{
    const list=make('div','arena-reference-rows');
    for(const r of rows){
      const row=make('div','lb-row'+(r.me?' me':''));
      row.append(make('span','','#'+r.place+' '+r.nick),make('strong','',r.wins+' побед'));
      list.append(row);
    }
    rank.append(list);
  }
  node.replaceChildren(stat,rank);
 }
 w.r7vikPaintOnlyOnlineArena=()=>{
   paint();
   if(actor()&&w.r7vikHybridArenaVisible?.())void board.refresh();
 };

 let arenaMirror=null;
 function mirrorArena(frame){
  const key=actor(), phase=frame?.phase==='result'?2:['countdown','running'].includes(frame?.phase)?1:0;
  if(!canonicalAuthority||!key||!phase||!/^[-a-f0-9]{36}$/i.test(frame?.match||''))return;
  if(arenaMirror?.key!==key||arenaMirror.match!==frame.match)
   arenaMirror={key,match:frame.match,wanted:0,done:0,busy:false,retries:0,timer:null};
  const mirror=arenaMirror;mirror.wanted=Math.max(mirror.wanted,phase);
  const sync=async()=>{
   if(actor()!==key||arenaMirror!==mirror||mirror.busy||mirror.done>=mirror.wanted)return;
   mirror.busy=true;let got=false;
   try{
    const receipt=await rpc('r7vik_hybrid_arena_checkpoint',{p_match:mirror.match});
    if(receipt?.match===mirror.match&&await cloud.refreshArena(receipt)){
     mirror.done=Math.max(mirror.done,receipt.finishRevision?2:1);got=true;
     w.updateUI?.();
    }
   }catch{}finally{
    mirror.busy=false;
    if(mirror.done<mirror.wanted&&actor()===key&&arenaMirror===mirror&&mirror.retries++<7)
     mirror.timer=setTimeout(()=>{mirror.timer=null;void sync();},got?100:1100);
   }
  };
  if(!mirror.timer)void sync();
 }
 const arena=mountResponsiveArena(client,{
   account:actor,selectedCar:()=>activeCar,selectedAuto:()=>false,raceActive:()=>w.r7vikHybridRaceActive?.()===true,
   onFuel:()=>note('В баке онлайн-Арены нет топлива. Дождись автоматического пополнения.'),
   onState:mirrorArena,onClose:()=>{w.r7vikHybridReturnToArena?.();},onBoard:()=>void board.refresh(),
   onReward:(match,frame)=>{if(actor()&&!canonicalAuthority)w.r7vikHybridArenaWin?.(match,frame.reward);void board.refresh();}
 });
 w.r7vikHybridCancelArena=arena.cancel;
 w.r7vikHybridOpenArena=async()=>{
  if(preparing||w.r7vikHybridRaceActive?.())return;
  const who=actor();if(!who){w.r7vikHybridGoogleButton();return;}
  preparing=true;
  const btn=by('localOnlineArenaStart');
  if(btn)btn.disabled=true;
  try{
   let snapshot=await api.state();
   if(actor()!==who)return;
   if(!snapshot.profile){
    // An Arena profile is required only when the player starts online matchmaking.
    const nickname='racer_'+identity.user.id.replaceAll('-','').slice(0,17);
    try{await api.createProfile(nickname);}catch(error){const retry=await api.state();if(!retry.profile)throw error;}
    snapshot=await api.state();
   }
   if(actor()!==who)return;
   const selected=w.r7vikLocalSelectedCar?.();
   if(!snapshot.starter){
    try{await api.claim(starterIds.includes(selected)?selected:'granta');}
    catch(error){const retry=await api.state();if(!retry.starter)throw error;}
    snapshot=await api.state();
   }
   if(actor()!==who)return;
   const choices=[snapshot.starter,...snapshot.purchased].filter(Boolean);
   activeCar=choices.includes(selected)&&w.r7vikHybridCarExists?.(selected)?selected:snapshot.starter;
   if(!activeCar||!w.r7vikHybridCarExists?.(activeCar))throw Error('Машина для онлайн-Арены недоступна.');
   if(activeCar!==selected)note('Для заезда взята стартовая машина онлайн-Арены.');
   if(canonicalAuthority&&!await cloud.arenaReady())return note('Сначала сохрани текущий прогресс.');
   await arena.open();
  }catch(error){if(actor()===who)note(error.message||'Не удалось найти соперника.');}
  finally{preparing=false;if(btn)btn.disabled=false;}
 };
 w.r7vikHybridResetArena=async()=>{
   if(!actor()||identity.owner!==true)return note('Для сброса онлайн-недели войди как владелец игры.');
   note(await board.reset()?'Неделя онлайн-Арены обновлена.':'Не удалось обновить неделю Арены.');
 };
 const query=new URL(location.href).searchParams;
 let requested=query.has('code')||query.has('error');
 try{requested||=sessionStorage.getItem(redirectMarker)==='1';}catch{}
 if(eligible)await guest.restore();
 if(requested||eligible){
  try{
   if(query.has('error'))throw Error('Google не подтвердил вход.');
   const {data}=await client.auth.getSession();
   if(data?.session)await enter();
   else if(requested)throw Error('Вход через Google не завершён. Попробуй ещё раз.');
  }catch(error){if(requested)w.showAuthError?.(error.message);}
  finally{try{sessionStorage.removeItem(redirectMarker);}catch{}}
 }
 }
}
