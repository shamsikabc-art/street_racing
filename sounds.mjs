const tracks=Object.freeze({
 stock:'Основная тема v62',tournament:'Турнирная тема v62',ambient:'Мягкий эмбиент'
});
const sfx=Object.freeze({
 shiftGood:'🔥 Идеальное переключение (Blow-off)',shiftBad:'⚠️ Рано / Перекрут',
 nitro:'🚀 Включение Нитро (N2O)',win:'🏆 Победа в заезде',lose:'💔 Поражение',
 buy:'💵 Покупка авто / запчастей',refuel:'⛽ Заправка топлива'
});
const level=n=>Number.isSafeInteger(n)&&n>=0&&n<=100;
function checked(x){
 return x&&Number.isSafeInteger(x.revision)&&x.revision>=0
  &&(x.track===null||Object.hasOwn(tracks,x.track))&&(x.volume===null||level(x.volume))&&(x.effects==null||level(x.effects));
}
export function attachV62Audio(client,w=window,d=document){
 const identity=()=>w.r7vikBankAdminAccount?.()??null;
 let account=null,settings=null,pending=null,generation=0;
 const active=()=>account!==null&&account===identity();
 const change=()=>w.r7vikAudioSettingsChanged?.();
 const effectsChange=()=>w.r7vikAudioEffectsChanged?.();
 async function rpc(name,args={}){
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw Error('Сервер не подтвердил действие.');
   return data;
  }finally{w.clearTimeout(timer);}
 }
 function sync(){
  const next=identity();
  if(next!==account){
   const had=!!settings;
   settings=null;account=next;pending=null;++generation;
   if(had){change();effectsChange();}
  }
  if(!account)return Promise.resolve(false);
  if(pending)return pending;
  const stamp=generation;
  const job=rpc('r7vik_audio_read').then(x=>{
   if(!active()||stamp!==generation||!checked(x))return false;
   if(settings&&x.revision<settings.revision)return !!settings;
   const changed=!settings||settings.track!==x.track||settings.volume!==x.volume;
   const effectsChanged=!settings||settings.effects!==x.effects;
   settings=x;if(changed)change();if(effectsChanged)effectsChange();
   return true;
  }).catch(()=>false).finally(()=>{if(pending===job)pending=null;});
  pending=job;
  return job;
 }
 w.r7vikAudioSetting=key=>active()&&(['track','volume','effects'].includes(key))?settings?.[key]??null:null;
 function add(parent,tag,value){
  const e=d.createElement(tag);if(value!==undefined)e.textContent=value;
  parent.appendChild(e);return e;
 }
 function button(place,name,fn,kind='secondary'){
  const e=add(place,'button',name);e.className='btn btn-sm btn-'+kind;e.type='button';
  e.addEventListener('click',fn);return e;
 }
 function mountEffects(box,who,ref){
  const range=ref('admSoundVolRange'),readout=ref('admSoundVolLabel');
  if(!range||!readout||!box.contains(range))return;
  const host=add(range.parentElement,'div');host.id='r7vikEffectsEditor';
  range.setAttribute('aria-label','Громкость звуковых эффектов');
  range.removeAttribute('title');
  const status=add(host,'p','Проверяем общую громкость…');status.setAttribute('role','status');
  const save=button(host,'Сохранить эффекты',()=>void persist(false),'primary');
  save.dataset.r7vikSharedSave='Громкость эффектов';
  const reset=button(host,'Вернуть 80%',()=>void persist(true));
  const controls=[range,save,reset];
  const still=()=>host.isConnected&&identity()===who;
  let revision=null,busy=false,shownFx=null;
  function show(){
   revision=settings.revision;shownFx=settings.effects;
   range.value=String(settings.effects??80);readout.textContent=range.value+'%';
  }
  function block(b){for(const c of controls)c.disabled=b;}
  block(true);
  range.addEventListener('input',()=>{
   readout.textContent=range.value+'%';
   status.textContent='Изменение применяется после сохранения.';
  });
  async function persist(clear){
   if(busy||revision===null||!still()||!active())return;
   const effects=clear?null:Number(range.value);
   if(!clear&&!level(effects))return;
   const rev=settings.effects===shownFx?settings.revision:revision,stamp=generation;
   busy=true;block(true);
   try{
    const x=await rpc('r7vik_audio_effects_write',{p_effects:effects,p_revision:rev});
    if(!still()||!active()||stamp!==generation)return;
    if(x?.saved!==true||x.revision!==rev+1){
     if(await sync()&&still()){show();status.textContent='Настройки уже изменились в другом сеансе. Показаны текущие значения.';}
     else if(still())status.textContent='Не удалось обновить настройки.';
     return;
    }
    ++generation;pending=null;settings={...settings,effects,revision:x.revision};
    effectsChange();show();status.textContent=clear?'Исходная громкость восстановлена.':'Сохранено на сервере для игроков онлайн.';
   }catch{if(still())status.textContent='Сервер не подтвердил сохранение.';}
   finally{busy=false;if(still())block(false);}
  }
  void sync().then(ok=>{
   if(!still())return;
   if(!ok||!Object.hasOwn(settings,'effects')){status.textContent='Общая громкость эффектов пока недоступна.';return;}
   show();block(false);
   status.textContent='Общий уровень не меняет музыку и личные настройки игрока.';
  });
 }
 function mount(){
  const slot=d.getElementById('r7vikAdminSlot-sounds'),who=identity();
  if(!slot||!who||d.getElementById('r7vikAudioEditor'))return;
  const ref=id=>d.getElementById('r7vik-v62-reference-'+id);
  mountEffects(slot.closest('[role=tabpanel]')??slot.parentElement,who,ref);
  const range=ref('admBgmVolRange'),readout=ref('admBgmVolLabel');
  const box=range?.parentElement;
  if(!box||!readout)return;
  const [preview,reset]=box.querySelectorAll('button');
  if(!preview||!reset)return;
  const form=add(box,'div');form.id='r7vikAudioEditor';
  const field=add(form,'label','Фоновый трек ');
  const pick=add(field,'select');
  for(const [k,v] of [['','Как в профиле'],...Object.entries(tracks)])add(pick,'option',v).value=k;
  const status=add(form,'p','Загружаем настройки…');status.setAttribute('role','status');
  const save=button(form,'Сохранить для игроков',()=>void persist(false),'primary');
  save.dataset.r7vikSharedSave='Фоновая музыка и громкость';
  const revert=button(form,'Вернуть настройки профиля',()=>void persist(true));
  const controls=[range,pick,reset,save,revert];
  const still=()=>form.isConnected&&identity()===who;
  let revision=null,busy=false,dirty=false,shownTrack=null,shownVolume=null;
  function show(){
   revision=settings.revision;shownTrack=settings.track;shownVolume=settings.volume;pick.value=settings.track??'';
   const old=w.r7vikSharedDesignValue?.('bgmVolume','35')??'35';
   range.value=String(settings.volume??(level(Number(old))?Number(old):35));
   readout.textContent=range.value+'%';dirty=false;
  }
  function block(disabled){for(const c of controls)c.disabled=disabled;}
  block(true);
  for(const c of [range,reset,preview])c.removeAttribute('title');
  preview.disabled=false;
  preview.title='Прослушать сохранённую музыку. Учитывается личное выключение звука.';
  preview.addEventListener('click',()=>{if(still())w.r7vikPreviewDefaultAudio?.('bgm');});
  range.addEventListener('input',()=>{dirty=true;readout.textContent=range.value+'%';});
  reset.addEventListener('click',()=>{if(still()&&!busy){pick.value='stock';status.textContent='Выбрана основная тема. Нажмите «Сохранить для игроков».';}});
  const list=ref('adminSoundsList');
  if(list&&!w.r7vikSharedAudioUrl){
   const label=add(list,'p','Штатные эффекты v62 · прослушивание без сохранения.');
   label.className='v62-admin-guide';
   for(const [key,name] of Object.entries(sfx)){
    const row=add(list,'div');
    row.style.cssText='display:flex;justify-content:space-between;align-items:center;background:#0b0d12;border:1px solid var(--border);border-radius:7px;padding:6px 8px;margin-bottom:5px;font-size:11px;';
    add(row,'span',name);
    button(row,'▶',()=>{if(still())w.r7vikPreviewDefaultAudio?.(key);}).setAttribute('aria-label','Прослушать: '+name);
   }
  }
  async function persist(clear){
   if(busy||revision===null||!still())return;
   const track=clear?null:pick.value||null;
   const volume=clear?null:dirty?Number(range.value):settings?.volume??null;
   if((track!==null&&!Object.hasOwn(tracks,track))||(volume!==null&&!level(volume)))return;
   busy=true;block(true);
   const rev=settings.track===shownTrack&&settings.volume===shownVolume?settings.revision:revision,stamp=generation;
   try{
    const x=await rpc('r7vik_audio_write',{p_track:track,p_volume:volume,p_revision:rev});
    if(!still()||!active()||generation!==stamp)return;
    if(x?.saved!==true||x.revision!==rev+1){
     if(await sync()&&still()){show();status.textContent='Настройка изменилась в другом сеансе. Показаны текущие значения.';}
     else if(still())status.textContent='Не удалось подтвердить сохранение. Откройте раздел снова.';
     return;
    }
    // A read started before the acknowledgement may not restore old settings.
    ++generation;pending=null;settings={...settings,track,volume,revision:x.revision};change();show();
    status.textContent='Сохранено на сервере для игроков онлайн.';
   }catch{if(still())status.textContent='Сервер не подтвердил сохранение.';}
   finally{busy=false;if(still())block(false);}
  }
  void sync().then(ok=>{
   if(!still())return;
   if(!ok){status.textContent='Серверные настройки музыки недоступны.';return;}
   show();block(false);
   status.textContent='Настройки для игроков онлайн. Личная громкость и выключение звука не меняются.';
  });
 }
 w.addEventListener('r7vik-admin-open',mount);
 w.addEventListener('r7vik-design-refresh',()=>void sync());
 w.addEventListener('online',()=>void sync());
 d.addEventListener('visibilitychange',()=>{if(d.visibilityState==='visible')void sync();});
 w.setInterval(()=>{if(d.visibilityState==='visible')void sync();},15000);
 return {sync};
}
