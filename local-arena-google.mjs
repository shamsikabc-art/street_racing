import {attachRecoveryUI,isRecoveryUser} from './recovery-ui.mjs?v=code-2-pw6';
import {makeCloudSave,progress} from './hybrid-cloud-save.mjs?v=1';
import {closedPasswordLogin,isClosedPasswordUser} from './password-login.mjs?v=1';
import {googleLogin,isVerifiedGoogleUser} from './google-auth.mjs';
import {makeOnlineApi,starterIds} from './online-api.mjs?v=cup-car-v62';
import {mountResponsiveArena} from './arena-responsive.mjs?v=rules-v62';
import {attachArenaBoard} from './arena-board.mjs?v=1-arena-week-reset-v1';

const d=document,w=window;
const by=id=>d.getElementById(id);
const note=t=>w.showToast?.(t);
const endpoint=w.R7VIK_ONLINE_CONFIG;
const exactRoot='https://shamsikabc-art.github.io/street_racing/';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const authKey='7vik-hybrid-google-local-v1';
const redirectMarker=authKey+'-return';
const root=new URL('./',location.href).href;
const eligible=root===exactRoot&&location.protocol==='https:';
if(w.isSecureContext&&endpoint?.url==='https://ptljdccetxmxgstojrpm.supabase.co'&&globalThis.supabase?.createClient){
 const client=globalThis.supabase.createClient(endpoint.url,endpoint.key,{auth:{flowType:'pkce',detectSessionInUrl:true,storageKey:authKey}});
 const api=makeOnlineApi(client,exactRoot);
 const recoveryFlow=eligible?attachRecoveryUI(client,d,{
  async request(payload){
   const response=await fetch(endpoint.url+'/functions/v1/r7vik-code-account',{
    method:'POST',headers:{apikey:endpoint.key,'content-type':'application/json'},
    credentials:'omit',cache:'no-store',body:JSON.stringify(payload),signal:AbortSignal.timeout(24000)
   });
   return response.json();
  },
  enter:()=>enter(),error:msg=>w.showAuthError?.(msg),success:msg=>w.showAuthSuccess?.(msg)
 }):null;
 if(recoveryFlow){
  w.r7vikOnlineAuthMode=login=>recoveryFlow.view(login);
  recoveryFlow.view(true);
  void w.r7vikLegacyLoginAvailable?.().then(available=>{by('legacyLocalLogin').hidden=!available;});
 }
 const button=by('localGoogleSignIn');
 let identity=null, preparing=false, activeCar=null, token=0, leaving=null;
 const actor=()=>identity&&w.r7vikHybridLocalAccount?.()===identity.key?identity.key:null;
 const confirmUser=async()=>{
   const u=await api.user();
   if(!uuid.test(u?.id)||(!isVerifiedGoogleUser(u)&&!isClosedPasswordUser(u)&&!(recoveryFlow&&isRecoveryUser(u))))throw Error('Нужен подтверждённый аккаунт.');
   if(!isVerifiedGoogleUser(u)){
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
  accept:hooks.accept,mark:hooks.mark,notify:msg=>note(msg)
 }):null;
 if(cloud){
  w.r7vikHybridCloud=cloud;
  w.r7vikHybridSnapshot=(key,p)=>actor()===key?progress(p):null;
 }
 async function enter(verified=null){
   const id=++token;
   const user=verified||await confirmUser();
   let owner=false;
   if(isVerifiedGoogleUser(user))try{owner=await rpc('r7vik_is_admin')===true;}catch{}
   if(id!==token)return;
   const key='google_'+user.id.toLowerCase();
   const publicLogin=isRecoveryUser(user)?await recoveryFlow.who():null;
   if(id!==token)return;
   identity={key,user,owner};
   const name=publicLogin||String(user.user_metadata?.preferred_username||user.user_metadata?.full_name||(isClosedPasswordUser(user)?user.email.split('@')[0]:'Гонщик Google')).slice(0,40);
   if(cloud){
    await hooks.ready();
    if(id!==token||!await cloud.prepare(key)||id!==token)return;
   }
   await w.r7vikHybridEnter(name,key,owner);
   if(cloud&&actor()===key&&id===token){
    w.saveGame?.();
   }
   if(actor()&&id===token){paint();void board.refresh();}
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
    try{sessionStorage.setItem(redirectMarker,'1');}catch{}
    await googleLogin(client,exactRoot)();
   }catch{try{sessionStorage.removeItem(redirectMarker);}catch{} w.showAuthError?.('Не удалось открыть вход через Google.');}
   finally{button.disabled=false;}
 }
 button?.addEventListener('click',()=>void beginGoogle());
 if(button)button.hidden=false;
 w.r7vikHybridGoogleButton=()=>document.getElementById('authScreen')?.classList.contains('hidden')?note('Выйди в меню входа и войди через Google или по логину.'):void beginGoogle();
 w.r7vikHybridLogout=()=>{
  token++;arena.cancel();w.r7vikHybridPlayerSettings?.clear();
  const flush=cloud?.flush();
  identity=null;activeCar=null;paint();
  leaving=Promise.resolve(flush).catch(()=>{}).then(()=>{
   cloud?.reset();return client.auth.signOut({scope:'local'});
  }).catch(()=>{}).finally(()=>{leaving=null;});
 };
 w.r7vikHybridProfile=actor;
 w.r7vikBankAdminAccount=actor; // Arena board integration only.
 const board=attachArenaBoard(client,w);
 w.r7vikArenaBoardVisible=()=>actor()&&w.r7vikHybridArenaVisible?.()&&!d.hidden;
 w.r7vikRepaintArenaBoard=paint;
 function paint(){
  const node=by('arenaList');if(!node)return;
  node.replaceChildren();
  const me=actor(),view=me?board?.current():null;
  if(!me){
    const p=d.createElement('p');
    p.textContent='Для заезда с другим игроком войди в аккаунт. Остальная игра работает без интернета.';
    node.append(p);return;
  }
  const card=d.createElement('div');card.className='card';
  const title=d.createElement('strong');title.textContent='🏆 Недельный рейтинг Арены';
  card.append(title);node.append(card);
  const summary=d.createElement('p');
  summary.textContent=view?.result==='ready'?'Победы: '+view.wins+' · Поражения: '+view.losses:view?'Рейтинг пока недоступен.':'Загрузка рейтинга…';
  card.append(summary);
  for(const r of view?.rows||[]){
    const row=d.createElement('div');row.className='lb-row';
    row.textContent='#'+r.place+' '+r.nick+' · '+r.wins+' побед';card.append(row);
  }
 }
 w.r7vikPaintOnlyOnlineArena=()=>{
   paint();
   if(actor()&&w.r7vikHybridArenaVisible?.())void board.refresh();
 };

 const arena=mountResponsiveArena(client,{
   account:actor,selectedCar:()=>activeCar,selectedAuto:()=>false,raceActive:()=>w.r7vikHybridRaceActive?.()===true,
   onFuel:()=>note('В баке онлайн-Арены нет топлива. Дождись автоматического пополнения.'),
   onState:()=>{},onClose:()=>{w.r7vikHybridReturnToArena?.();},onBoard:()=>void board.refresh(),
   onReward:(match,frame)=>{if(actor())w.r7vikHybridArenaWin?.(match,frame.reward);void board.refresh();}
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
   await arena.open();
  }catch(error){if(actor()===who)note(error.message||'Не удалось найти соперника.');}
  finally{preparing=false;if(btn)btn.disabled=false;}
 };
 w.r7vikHybridResetArena=async()=>{
   if(!actor()||identity.owner!==true)return note('Для сброса онлайн-недели войди через Google как владелец игры.');
   note(await board.reset()?'Неделя онлайн-Арены обновлена.':'Не удалось обновить неделю Арены.');
 };
 const query=new URL(location.href).searchParams;
 let requested=query.has('code')||query.has('error');
 try{requested||=sessionStorage.getItem(redirectMarker)==='1';}catch{}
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
