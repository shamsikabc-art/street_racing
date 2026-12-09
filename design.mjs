const fields=Object.freeze({
 gameTitle:['Название игры','text','7VIK Street Racing'],
 accent:['Цвет акцента','color','#ff3b30'],card:['Цвет карточек','color','#151923'],
 dark:['Цвет основного фона','color','#0b0d12'],text:['Цвет текста','color','#f3f4f6'],
 muted:['Цвет вторичного текста','color','#9ca3af'],border:['Цвет рамок','color','#2a3142'],
 bgmVolume:['Уровень фоновой музыки, %','number','35'],
 appBg:['Фон всей игры','file'],authBg:['Фон экрана входа','file'],
 authCardBg:['Фон карточки входа','file'],garageBg:['Фон гаража и тюнинга','file'],
 navBg:['Фон нижней панели','file'],shopBg:['Фон автосалона','file'],
 auctionBg:['Фон аукциона','file']
});
const originalSlots=Object.freeze({"topBarBg": "🔝 Фон верхней шапки", "statPillBg": "🪪 Фон ячеек верхней шапки", "vikiAvatar": "👤 Портрет Вики (квадрат)", "arenaBg": "⚔️ Фон раздела «Арена»", "storeBg": "⛽ Фон Заправки", "bankBg": "🏦 Фон Банка"});
const controlDefinitions=Object.freeze({"btnText.garageRaceBtn":{"type":"text"},"btnImg.garageRaceBtn":{"type":"image"},"stat.cash":{"label":"Наличные ($)","type":"icon"},"stat.gold":{"label":"Золото","type":"icon"},"stat.vip":{"label":"VIP-очки","type":"icon"},"stat.fuel":{"label":"Топливо","type":"icon"},"stat.rep":{"label":"Респект","type":"icon"},"specIcon.power":{"label":"Мощность","type":"icon"},"specLabel.power":{"label":"Мощность · подпись","type":"text"},"specIcon.weight":{"label":"Вес кузова","type":"icon"},"specLabel.weight":{"label":"Вес кузова · подпись","type":"text"},"specIcon.grip":{"label":"Зацеп","type":"icon"},"specLabel.grip":{"label":"Зацеп · подпись","type":"text"},"specIcon.nitro":{"label":"Нитро","type":"icon"},"specLabel.nitro":{"label":"Нитро · подпись","type":"text"},"btnIcon.navGarage":{"label":"Нижнее меню: Гараж","type":"icon"},"btnImg.navGarage":{"label":"Нижнее меню: Гараж · фон","type":"image"},"btnText.navGarage":{"label":"Нижнее меню: Гараж · подпись","type":"text"},"btnRadius.navGarage":{"label":"Нижнее меню: Гараж · скругление","type":"radius"},"btnIcon.navRace":{"label":"Нижнее меню: Гонки","type":"icon"},"btnImg.navRace":{"label":"Нижнее меню: Гонки · фон","type":"image"},"btnText.navRace":{"label":"Нижнее меню: Гонки · подпись","type":"text"},"btnRadius.navRace":{"label":"Нижнее меню: Гонки · скругление","type":"radius"},"btnIcon.navTuning":{"label":"Нижнее меню: Тюнинг","type":"icon"},"btnImg.navTuning":{"label":"Нижнее меню: Тюнинг · фон","type":"image"},"btnText.navTuning":{"label":"Нижнее меню: Тюнинг · подпись","type":"text"},"btnRadius.navTuning":{"label":"Нижнее меню: Тюнинг · скругление","type":"radius"},"btnIcon.navCity":{"label":"Нижнее меню: Город","type":"icon"},"btnImg.navCity":{"label":"Нижнее меню: Город · фон","type":"image"},"btnText.navCity":{"label":"Нижнее меню: Город · подпись","type":"text"},"btnRadius.navCity":{"label":"Нижнее меню: Город · скругление","type":"radius"},"btnImg.btnGas":{"label":"Гонка: Кнопка ГАЗ · фон","type":"image"},"btnText.btnGas":{"label":"Гонка: Кнопка ГАЗ · подпись","type":"text"},"btnRadius.btnGas":{"label":"Гонка: Кнопка ГАЗ · скругление","type":"radius"},"btnImg.btnShift":{"label":"Гонка: Кнопка ПЕРЕДАЧА · фон","type":"image"},"btnText.btnShift":{"label":"Гонка: Кнопка ПЕРЕДАЧА · подпись","type":"text"},"btnRadius.btnShift":{"label":"Гонка: Кнопка ПЕРЕДАЧА · скругление","type":"radius"},"btnImg.btnNitro":{"label":"Гонка: Кнопка НИТРО · фон","type":"image"},"btnText.btnNitro":{"label":"Гонка: Кнопка НИТРО · подпись","type":"text"},"btnRadius.btnNitro":{"label":"Гонка: Кнопка НИТРО · скругление","type":"radius"},"btnIcon.subStreet":{"label":"Гонки: Вкладка Улица 402м","type":"icon"},"btnImg.subStreet":{"label":"Гонки: Вкладка Улица 402м · фон","type":"image"},"btnText.subStreet":{"label":"Гонки: Вкладка Улица 402м · подпись","type":"text"},"btnRadius.subStreet":{"label":"Гонки: Вкладка Улица 402м · скругление","type":"radius"},"btnIcon.subArena":{"label":"Гонки: Вкладка Арена","type":"icon"},"btnImg.subArena":{"label":"Гонки: Вкладка Арена · фон","type":"image"},"btnText.subArena":{"label":"Гонки: Вкладка Арена · подпись","type":"text"},"btnRadius.subArena":{"label":"Гонки: Вкладка Арена · скругление","type":"radius"},"btnIcon.subTourn":{"label":"Гонки: Вкладка Турниры","type":"icon"},"btnImg.subTourn":{"label":"Гонки: Вкладка Турниры · фон","type":"image"},"btnText.subTourn":{"label":"Гонки: Вкладка Турниры · подпись","type":"text"},"btnRadius.subTourn":{"label":"Гонки: Вкладка Турниры · скругление","type":"radius"},"btnIcon.subParts":{"label":"Тюнинг: Вкладка Запчасти","type":"icon"},"btnImg.subParts":{"label":"Тюнинг: Вкладка Запчасти · фон","type":"image"},"btnText.subParts":{"label":"Тюнинг: Вкладка Запчасти · подпись","type":"text"},"btnRadius.subParts":{"label":"Тюнинг: Вкладка Запчасти · скругление","type":"radius"},"btnIcon.subColors":{"label":"Тюнинг: Вкладка Цвет","type":"icon"},"btnImg.subColors":{"label":"Тюнинг: Вкладка Цвет · фон","type":"image"},"btnText.subColors":{"label":"Тюнинг: Вкладка Цвет · подпись","type":"text"},"btnRadius.subColors":{"label":"Тюнинг: Вкладка Цвет · скругление","type":"radius"},"btnIcon.subRims":{"label":"Тюнинг: Вкладка Диски","type":"icon"},"btnImg.subRims":{"label":"Тюнинг: Вкладка Диски · фон","type":"image"},"btnText.subRims":{"label":"Тюнинг: Вкладка Диски · подпись","type":"text"},"btnRadius.subRims":{"label":"Тюнинг: Вкладка Диски · скругление","type":"radius"},"btnIcon.subDealer":{"label":"Город: Вкладка Автосалон","type":"icon"},"btnImg.subDealer":{"label":"Город: Вкладка Автосалон · фон","type":"image"},"btnText.subDealer":{"label":"Город: Вкладка Автосалон · подпись","type":"text"},"btnRadius.subDealer":{"label":"Город: Вкладка Автосалон · скругление","type":"radius"},"btnIcon.subQuests":{"label":"Гараж: Задания","type":"icon"},"btnImg.subQuests":{"label":"Гараж: Задания · фон","type":"image"},"btnText.subQuests":{"label":"Гараж: Задания · подпись","type":"text"},"btnRadius.subQuests":{"label":"Гараж: Задания · скругление","type":"radius"},"btnIcon.subAuction":{"label":"Город: Вкладка Аукцион","type":"icon"},"btnImg.subAuction":{"label":"Город: Вкладка Аукцион · фон","type":"image"},"btnText.subAuction":{"label":"Город: Вкладка Аукцион · подпись","type":"text"},"btnRadius.subAuction":{"label":"Город: Вкладка Аукцион · скругление","type":"radius"},"btnIcon.subStore":{"label":"Город: Вкладка Заправка","type":"icon"},"btnImg.subStore":{"label":"Город: Вкладка Заправка · фон","type":"image"},"btnText.subStore":{"label":"Город: Вкладка Заправка · подпись","type":"text"},"btnRadius.subStore":{"label":"Город: Вкладка Заправка · скругление","type":"radius"},"btnIcon.subBank":{"label":"Город: Вкладка Банк","type":"icon"},"btnImg.subBank":{"label":"Город: Вкладка Банк · фон","type":"image"},"btnText.subBank":{"label":"Город: Вкладка Банк · подпись","type":"text"},"btnRadius.subBank":{"label":"Город: Вкладка Банк · скругление","type":"radius"},"btnIcon.btnSettings":{"label":"Гараж: Кнопка Настройки","type":"icon"},"btnImg.btnSettings":{"label":"Гараж: Кнопка Настройки · фон","type":"image"},"btnText.btnSettings":{"label":"Гараж: Кнопка Настройки · подпись","type":"text"},"btnRadius.btnSettings":{"label":"Гараж: Кнопка Настройки · скругление","type":"radius"},"btnIcon.btnSupport":{"label":"Гараж: Кнопка Поддержка","type":"icon"},"btnImg.btnSupport":{"label":"Гараж: Кнопка Поддержка · фон","type":"image"},"btnText.btnSupport":{"label":"Гараж: Кнопка Поддержка · подпись","type":"text"},"btnRadius.btnSupport":{"label":"Гараж: Кнопка Поддержка · скругление","type":"radius"},"btnIcon.btnLogout":{"label":"Гараж: Кнопка Выйти","type":"icon"},"btnImg.btnLogout":{"label":"Гараж: Кнопка Выйти · фон","type":"image"},"btnText.btnLogout":{"label":"Гараж: Кнопка Выйти · подпись","type":"text"},"btnRadius.btnLogout":{"label":"Гараж: Кнопка Выйти · скругление","type":"radius"},"btnIcon.adminHeader":{"label":"Шапка: Кнопка Админка","type":"icon"},"btnImg.adminHeader":{"label":"Шапка: Кнопка Админка · фон","type":"image"},"btnText.adminHeader":{"label":"Шапка: Кнопка Админка · подпись","type":"text"},"btnRadius.adminHeader":{"label":"Шапка: Кнопка Админка · скругление","type":"radius"},"btnIcon.quickMail":{"label":"Гараж: Почта","type":"icon"},"btnImg.quickMail":{"label":"Гараж: Почта · фон","type":"image"},"btnText.quickMail":{"label":"Гараж: Почта · подпись","type":"text"},"btnRadius.quickMail":{"label":"Гараж: Почта · скругление","type":"radius"},"btnIcon.quickCups":{"label":"Гараж: Кубки","type":"icon"},"btnImg.quickCups":{"label":"Гараж: Кубки · фон","type":"image"},"btnText.quickCups":{"label":"Гараж: Кубки · подпись","type":"text"},"btnRadius.quickCups":{"label":"Гараж: Кубки · скругление","type":"radius"},"btnIcon.quickChat":{"label":"Гараж: Мировой чат","type":"icon"},"btnImg.quickChat":{"label":"Гараж: Мировой чат · фон","type":"image"},"btnText.quickChat":{"label":"Гараж: Мировой чат · подпись","type":"text"},"btnRadius.quickChat":{"label":"Гараж: Мировой чат · скругление","type":"radius"},"btnIcon.subDakar":{"label":"Гонки: Вкладка Дакар","type":"icon"},"btnImg.subDakar":{"label":"Гонки: Вкладка Дакар · фон","type":"image"},"btnText.subDakar":{"label":"Гонки: Вкладка Дакар · подпись","type":"text"},"btnRadius.subDakar":{"label":"Гонки: Вкладка Дакар · скругление","type":"radius"},"pos.navBtnGarage":{"label":"Нижнее меню: Гараж","type":"position"},"pos.navBtnRace":{"label":"Нижнее меню: Гонки","type":"position"},"pos.navBtnTuning":{"label":"Нижнее меню: Тюнинг","type":"position"},"pos.navBtnCity":{"label":"Нижнее меню: Город","type":"position"},"pos.btnGas":{"label":"Гонка: Кнопка ГАЗ","type":"position"},"pos.btnShift":{"label":"Гонка: Кнопка ПЕРЕДАЧА","type":"position"},"pos.btnNitro":{"label":"Гонка: Кнопка НИТРО","type":"position"},"pos.raceTabStreet":{"label":"Гонки: Вкладка Улица 402м","type":"position"},"pos.raceTabArena":{"label":"Гонки: Вкладка Арена","type":"position"},"pos.raceTabTourn":{"label":"Гонки: Вкладка Турниры","type":"position"},"pos.subTabParts":{"label":"Тюнинг: Вкладка Запчасти","type":"position"},"pos.subTabColors":{"label":"Тюнинг: Вкладка Цвет","type":"position"},"pos.subTabRims":{"label":"Тюнинг: Вкладка Диски","type":"position"},"pos.cityTabDealer":{"label":"Город: Вкладка Автосалон","type":"position"},"pos.btnGarageQuests":{"label":"Город: Вкладка Задания","type":"position"},"pos.cityTabAuction":{"label":"Город: Вкладка Аукцион","type":"position"},"pos.cityTabStore":{"label":"Город: Вкладка Заправка","type":"position"},"pos.cityTabBank":{"label":"Город: Вкладка Банк","type":"position"},"pos.btnSettings":{"label":"Гараж: Кнопка Настройки","type":"position"},"pos.btnSupport":{"label":"Гараж: Кнопка Поддержка","type":"position"},"pos.btnLogout":{"label":"Гараж: Кнопка Выйти","type":"position"},"pos.btnGarageMail":{"label":"Гараж: Почта","type":"position"},"pos.btnGarageCups":{"label":"Гараж: Кубки","type":"position"},"pos.btnGarageChat":{"label":"Гараж: Мировой чат","type":"position"},"pos.raceTabDakar":{"label":"Гонки: Вкладка Дакар","type":"position"},"pos.topBar":{"label":"Шапка","type":"position"},"pos.garageSpecsCard":{"label":"Характеристики","type":"position"},"pos.raceSectionHeader":{"label":"Заголовок гонок","type":"position"},"pos.raceDashboard":{"label":"Приборная панель","type":"position"},"exclusiveLabel":{"label":"Надпись «Эксклюзив»","type":"text"},"specsBg":{"label":"Фон карточки характеристик","type":"image"},"specBoxBg":{"label":"Фон ячеек характеристик","type":"image"},"raceHeader":{"label":"Заголовок уличных гонок","type":"text"},"raceDashboardBg":{"label":"Фон приборной панели","type":"image"},"raceScaleBg":{"label":"Фон шкалы тахометра","type":"image"},"gameTitle":{"label":"Название игры","type":"text"},"garageBg":{"label":"Фон гаража","type":"image"},"topBarBg":{"label":"Фон верхней панели","type":"image"},"navBg":{"label":"Фон нижней навигации","type":"image"}});
const controlGroups=Object.freeze({"icons":["stat.cash","stat.gold","stat.vip","stat.fuel","stat.rep","specIcon.power","specLabel.power","specIcon.weight","specLabel.weight","specIcon.grip","specLabel.grip","specIcon.nitro","specLabel.nitro","btnIcon.navGarage","btnIcon.navRace","btnIcon.navTuning","btnIcon.navCity","btnIcon.subStreet","btnIcon.subArena","btnIcon.subTourn","btnIcon.subParts","btnIcon.subColors","btnIcon.subRims","btnIcon.subDealer","btnIcon.subQuests","btnIcon.subAuction","btnIcon.subStore","btnIcon.subBank","btnIcon.btnSettings","btnIcon.btnSupport","btnIcon.btnLogout","btnIcon.adminHeader","btnIcon.quickMail","btnIcon.quickCups","btnIcon.quickChat","btnIcon.subDakar"],"buttons":["btnImg.navGarage","btnText.navGarage","btnRadius.navGarage","btnImg.navRace","btnText.navRace","btnRadius.navRace","btnImg.navTuning","btnText.navTuning","btnRadius.navTuning","btnImg.navCity","btnText.navCity","btnRadius.navCity","btnImg.subStreet","btnText.subStreet","btnRadius.subStreet","btnImg.subArena","btnText.subArena","btnRadius.subArena","btnImg.subTourn","btnText.subTourn","btnRadius.subTourn","btnImg.subParts","btnText.subParts","btnRadius.subParts","btnImg.subColors","btnText.subColors","btnRadius.subColors","btnImg.subRims","btnText.subRims","btnRadius.subRims","btnImg.subDealer","btnText.subDealer","btnRadius.subDealer","btnImg.subQuests","btnText.subQuests","btnRadius.subQuests","btnImg.subAuction","btnText.subAuction","btnRadius.subAuction","btnImg.subStore","btnText.subStore","btnRadius.subStore","btnImg.subBank","btnText.subBank","btnRadius.subBank","btnImg.btnSettings","btnText.btnSettings","btnRadius.btnSettings","btnImg.btnSupport","btnText.btnSupport","btnRadius.btnSupport","btnImg.btnLogout","btnText.btnLogout","btnRadius.btnLogout","btnImg.adminHeader","btnText.adminHeader","btnRadius.adminHeader","btnImg.quickMail","btnText.quickMail","btnRadius.quickMail","btnImg.quickCups","btnText.quickCups","btnRadius.quickCups","btnImg.quickChat","btnText.quickChat","btnRadius.quickChat","btnImg.subDakar","btnText.subDakar","btnRadius.subDakar","pos.navBtnGarage","pos.navBtnRace","pos.navBtnTuning","pos.navBtnCity","pos.raceTabStreet","pos.raceTabArena","pos.raceTabTourn","pos.subTabParts","pos.subTabColors","pos.subTabRims","pos.cityTabDealer","pos.btnGarageQuests","pos.cityTabAuction","pos.cityTabStore","pos.cityTabBank","pos.btnSettings","pos.btnSupport","pos.btnLogout","pos.btnGarageMail","pos.btnGarageCups","pos.btnGarageChat","pos.raceTabDakar"],"race":["btnImg.btnGas","btnText.btnGas","btnRadius.btnGas","btnImg.btnShift","btnText.btnShift","btnRadius.btnShift","btnImg.btnNitro","btnText.btnNitro","btnRadius.btnNitro","raceHeader","raceDashboardBg","raceScaleBg","pos.btnGas","pos.btnShift","pos.btnNitro"],"studio":["exclusiveLabel","specsBg","specBoxBg","gameTitle","garageBg","topBarBg","navBg"]});
const palette=Object.freeze({accent:'--accent',card:'--bg-card',dark:'--bg-dark',text:'--text',muted:'--muted',border:'--border'});
const background=/^data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/;
const hex=/^#[0-9a-f]{6}$/i;
function valid(key,v){
 if(typeof v!=='string')return false;
 if(Object.hasOwn(originalSlots,key))return v.length<=210000&&background.test(v);
 if(!Object.hasOwn(fields,key))return false;
 const spec=fields[key];
 if(spec[1]==='file')return v.length<=210000&&background.test(v);
 if(spec[1]==='color')return hex.test(v);
 if(spec[1]==='number')return /^(0|[1-9][0-9]?|100)$/.test(v);
 return [...v].length>=1&&[...v].length<=45&&v.trim()===v&&!/[\x00-\x1f\x7f<>&"'`]/u.test(v);
}
export function attachDesignControls(client,w=window,d=document){
 let values={},revision=null,actor=null,pending=null,generation=0;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const request=async(name,args)=>{
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{w.clearTimeout(timer);}
 };
 function apply(){
  for(const [key,property] of Object.entries(palette)){
   const value=values[key];
   if(value)d.documentElement.style.setProperty(property,value);
   else d.documentElement.style.removeProperty(property);
  }
  w.r7vikDesignRefreshed?.();
 }
 function checkActor(){
  if(actor===account())return;
  const changed=Object.keys(values).length>0;
  actor=account();pending=null;revision=null;values={};++generation;
  if(changed)apply();
 }
 async function sync(){
  checkActor();
  if(!actor)return false;
  if(pending)return pending;
  const who=actor,epoch=generation;
  const task=request('r7vik_design_read',{p_revision:revision}).then(view=>{
   if(who!==account()||epoch!==generation||!Number.isSafeInteger(view?.revision)||view.revision<0)return false;
   if(view.slots&&typeof view.slots==='object'&&!Array.isArray(view.slots)){
    values=Object.fromEntries(Object.entries(view.slots).filter(([k,v])=>valid(k,v)||controlValid(k,v)));
    revision=view.revision;apply();
   }
   return revision!==null;
  }).catch(()=>false);
  pending=task;
  try{return await task;}finally{if(pending===task)pending=null;}
 }
 async function upload(file,limit=960){
  if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>12*1024*1024)throw Error('Выбери PNG, JPEG или WebP до 12 МБ.');
  const url=URL.createObjectURL(file);
  try{
   const img=new w.Image();
   await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('Не удалось прочитать изображение.'));img.src=url;});
   const c=d.createElement('canvas'),s=Math.min(1,limit/img.naturalWidth,Math.min(limit,560)/img.naturalHeight);
   c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);
   for(const q of [.84,.73,.60,.48]){
    const image=c.toDataURL('image/webp',q);
    if(valid('appBg',image))return image;
   }
   throw Error('Фон слишком большой после сжатия. Попробуй меньшее изображение.');
  }finally{URL.revokeObjectURL(url);}
 }
 const node=(parent,tag,text)=>{
  const el=d.createElement(tag);if(text!=null)el.textContent=text;parent.appendChild(el);return el;
 };
 async function panel(kind='design'){
  const audio=kind==='sounds';
  const slot=d.getElementById('r7vikAdminSlot-'+kind);
  if(audio&&!slot)return;
  const target=slot||d.getElementById('r7vikSharedAdminConfig');if(!target)return;
  const hostId=audio?'r7vikSoundControls':'r7vikDesignControls';
  target.parentElement?.querySelector('#'+hostId)?.remove();
  const host=d.createElement('details');host.id=hostId;if(slot){slot.appendChild(host);host.open=true;}else target.after(host);
  node(host,'summary',audio?'Фоновая музыка':'Дизайн игры');
  const msg=node(host,'p','Загружаем настройки оформления…');msg.setAttribute('role','status');
  if(!await sync()){msg.textContent='Настройки оформления сейчас недоступны.';return;}
  if(!host.isConnected)return;
  msg.textContent='Общий стиль обновляется у вошедших игроков. Личная громкость и выключение звука не меняются.';
  const form=node(host,'form');
  const pick=node(node(form,'label','Настройка '),'select');
  for(const [key,[label]] of Object.entries(fields))if(!slot||(key==='bgmVolume')===audio)node(pick,'option',label).value=key;
  const field=node(form,'label','Значение ');
  const b=node(form,'button','Сохранить для игроков');
      b.dataset.r7vikSharedSave='Общее оформление или громкость';
  b.type='submit';b.className='btn btn-primary btn-sm';
  const reset=node(form,'button','Вернуть стандартное');reset.type='button';reset.className='btn btn-secondary btn-sm';
  const status=node(form,'p','');status.setAttribute('role','status');
  let input;
  function show(){
   field.replaceChildren(d.createTextNode(fields[pick.value]?.[0]+' '));
   const [label,type,fallback]=fields[pick.value];
   input=node(field,'input');input.type=type;input.setAttribute('aria-label',label);
   if(type==='file'){
    input.accept='image/png,image/jpeg,image/webp';
    if(values[pick.value])node(field,'span',' Свой фон загружен.');
   }else{
    input.value=values[pick.value]??fallback;
    if(type==='number'){input.min='0';input.max='100';input.step='1';}
    if(type==='text')input.maxLength=45;
   }
  }
  show();pick.addEventListener('change',()=>{status.textContent='';show();});
  async function save(restore){
   if(b.disabled)return;
   const who=account(),key=pick.value;
   if(!who||revision===null)return;
   b.disabled=reset.disabled=pick.disabled=true;
   try{
    const v=restore?null:fields[key][1]==='file'?await upload(input.files?.[0]):input.value.trim();
    if(v!==null&&!valid(key,v))throw Error('Проверь значение настройки.');
    const reply=await request('r7vik_design_write',{p_slot:key,p_value:v,p_revision:revision});
    if(who!==account())return;
    if(reply?.saved!==true){await sync();show();status.textContent='Настройка изменилась в другом сеансе. Показано текущее значение.';return;}
    // Ensure an old concurrent read cannot overwrite what the server just committed.
    ++generation;pending=null;
    if(v===null){delete values[key];}else{values[key]=v;}
    revision=null;apply();await sync();show();
    status.textContent='Сохранено на сервере.';
   }catch(error){status.textContent=error instanceof Error?error.message:'Сервер не сохранил изменение.';}
   finally{b.disabled=reset.disabled=pick.disabled=false;}
  }
  form.addEventListener('submit',e=>{e.preventDefault();void save(false);});
  reset.addEventListener('click',()=>void save(true));
 }
 let localPreview=null;
 w.r7vikSharedDesignValue=(key,fallback)=>{
  if(localPreview?.current()&&localPreview.draft.has(key))return localPreview.draft.get(key)??fallback;
  return account()===actor&&Object.hasOwn(values,key)?values[key]:fallback;
 };
 w.r7vikStockDesignOptions={
  async read(){if(!await sync())return null;return {values:{...values},revision};},
  image:upload,
  current:who=>Boolean(who)&&who===account()&&who===actor&&w.r7vikServerBankAdmin?.ownerReady?.()===true,
  preview(value){localPreview=value;apply();},
  async confirm(p){
   const view=await request('r7vik_design_v62_save',p);
   if(view?.saved===true){++generation;pending=null;revision=null;await sync();}
   return view?.saved===true;
  }
 };
 // Original v62 background rows, attached inside the original Design list.
 async function originalBackgrounds(){
  const target=d.getElementById('r7vik-v62-reference-adminDesignList');
  if(!target||target.querySelector('#r7vikOriginalBackgrounds'))return;
  const who=account();
  const host=node(target,'div');host.id='r7vikOriginalBackgrounds';
  const msg=node(host,'p','Загружаем настройки оформления…');msg.setAttribute('role','status');
  if(!await sync()){msg.textContent='Настройки оформления сейчас недоступны.';return;}
  if(!host.isConnected||!who||who!==account())return;
  const rows=node(host,'div');
  const save=node(host,'button','Сохранить фоны');
  save.className='btn btn-green btn-sm';save.type='button';
  save.dataset.r7vikSharedSave='Фоны разделов и портрет Вики';
  const draft=new Map();
  let base=null,displayRevision=null,preparing=0,busy=false;
  const current=()=>host.isConnected&&who===account();
  function draw(){
   if(!draft.size)displayRevision=revision;
   rows.replaceChildren();
   for(const [key,label] of Object.entries(originalSlots)){
    const value=draft.has(key)?draft.get(key):values[key];
    const div=node(rows,'div');
    div.style.cssText='background:#0b0d12; border:1px solid var(--border); border-radius:8px; padding:8px; margin-bottom:7px;';
    const heading=node(div,'div',label+(value?' ✅':''));
    heading.style.cssText='font-size:11px; font-weight:700; margin-bottom:4px;';
    const row=node(div,'div');row.className='sprite-admin-row';
    const wrap=node(row,'label','📁 Загрузить фон');wrap.className='file-upload-label';wrap.style.flex='1';
    const input=node(wrap,'input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.dataset.r7vikDesignSlot=key;
    input.setAttribute('aria-label',label);
    function stage(v){
     if(!draft.size)base=displayRevision;
     draft.set(key,v);draw();msg.textContent='Изменения не сохранены. Нажми «Сохранить фоны».';
    }
    input.onchange=async()=>{
     const file=input.files?.[0];if(!file||!current()||busy||preparing)return;
     ++preparing;save.disabled=true;
     try{const img=await upload(file);if(current())stage(img);}
     catch(error){if(current())msg.textContent=error.message||'Не удалось загрузить изображение.';}
     finally{--preparing;input.value='';save.disabled=!draft.size||busy||preparing>0;}
    };
    if(value){
     const reset=node(row,'button','✕');reset.type='button';reset.className='btn btn-secondary btn-sm';
     reset.style.padding='4px 7px';reset.dataset.r7vikDesignReset=key;
     reset.setAttribute('aria-label','Вернуть стандартное: '+label);
     reset.onclick=()=>{if(current()&&!busy&&!preparing)stage(null);};
    }
   }
   save.disabled=!draft.size||busy||preparing>0;
  }
  save.onclick=async()=>{
   if(!current()||busy||preparing||!draft.size||base===null)return;
   busy=true;save.disabled=true;msg.textContent='Сохраняем фоны…';
   try{
    const reply=await request('r7vik_design_backgrounds_write',{p_changes:Object.fromEntries(draft),p_revision:base});
    if(!current())return;
    if(reply?.saved!==true){
     draft.clear();base=null;await sync();draw();
     msg.textContent='Настройки изменились в другом сеансе. Проверь их перед повторной правкой.';
     return;
    }
    ++generation;pending=null;
    for(const [key,value] of draft){if(value===null)delete values[key];else values[key]=value;}
    draft.clear();base=null;revision=null;apply();await sync();draw();
    msg.textContent='Сохранено на сервере.';
   }catch{if(current())msg.textContent='Нет подтверждения от сервера. Проверь связь и повтори сохранение.';}
   finally{busy=false;save.disabled=!draft.size||preparing>0;}
  };
  msg.textContent='Загрузи фон и сохрани изменения для игроков.';
  draw();
 }
 function controlValid(key,v){
  const k=controlDefinitions[key]?.type;
  if(!Object.hasOwn(controlDefinitions,key)||typeof v!=='string')return false;
  if(k==='image'||(k==='icon'&&v.startsWith('data:')))return v.length<=(k==='icon'?40000:210000)&&background.test(v);
  if(k==='radius')return /^(0|[1-9]|[12][0-9]|3[0-2])$/.test(v);
  if(k==='position')return /^(-?(0|[1-9]|1\d|2[0-4])),-?(0|[1-9]|1\d|2[0-4])$/.test(v);
  return [...v].length<=(k==='icon'?12:45)&&(k==='icon'||v.length>0)
    && v.trim()===v&&!/[\x00-\x1f\x7f-\x9f<>&"'`/\\\u202a-\u202e\u2066-\u2069]/u.test(v)
    && !(k==='icon'&&/^https?:/.test(v));
 }
 function controlSession(){
  const who=account();
  let rev=null,writing=false,loading=0;
  const draft=new Map();
  const current=()=>Boolean(who)&&who===account()&&who===actor&&w.r7vikServerBankAdmin?.ownerReady?.()===true;
  async function ready(){
   if(!await sync()||!current())return false;
   if(draft.size===0)rev=revision;
   return true;
  }
  async function save(){
   if(!current()||rev===null||writing||loading)return 'Настройки пока недоступны.';
   if(!draft.size)return 'Нет изменений.';
   writing=true;
   try{
    const x=await request('r7vik_design_controls_write',{p_changes:Object.fromEntries(draft),p_revision:rev});
    if(!current())return 'Сеанс завершён.';
    if(x?.saved!==true){draft.clear();await ready();return 'Настройки уже изменились. Проверь актуальные значения и повтори правку.';}
    ++generation;pending=null;
    for(const [key,val] of draft){if(val===null)delete values[key];else values[key]=val;}
    draft.clear();revision=null;apply();await ready();
    return 'Сохранено на сервере.';
   }catch{return 'Сохранение не подтверждено. Проверь связь и повтори.';}
   finally{writing=false;}
  }
  function stage(key,v){
   if(!current()||writing||rev===null||!Object.hasOwn(controlDefinitions,key))return false;
   if(v!==null&&!controlValid(key,v))return false;
   draft.set(key,v);return true;
  }
  async function file(key,image){
   if(!current()||!image||writing)return false;
   ++loading;
   try{
    const size=controlDefinitions[key].type==='icon'?96:480;
    return stage(key,await upload(image,size));
   }finally{--loading;}
  }
  return {ready,save,stage,file,current,get:(key,fallback)=>current()?(draft.has(key)?draft.get(key):(values[key]??fallback)):fallback,
   snapshot:()=>current()?Object.fromEntries(Object.keys(controlDefinitions).filter(k=>Object.hasOwn(values,k)).map(k=>[k,values[k]])):{}};
 }
 w.r7vikOpenDesignSession=controlSession;
 async function designControls(){
  const place=d.getElementById('r7vik-v62-reference-adminDesignList');
  if(!place||place.querySelector('#r7vikV62Controls'))return;
  const host=node(place,'div');host.id='r7vikV62Controls';
  const session=controlSession();
  const status=node(host,'p','Проверяем настройки…');status.setAttribute('role','status');
  if(!await session.ready()||!host.isConnected){status.textContent='Настройки недоступны.';return;}
  for(const [group,title] of [
   ['icons','💎 Смайлики, иконки и характеристики'],
   ['buttons','🎛️ Редактор кнопок'],
   ['race','🏁 Экран заезда'],
   ['studio','🎨 Оформление и подписи']]){
   const card=node(host,'details');card.className='card';card.dataset.designGroup=group;
   node(card,'summary',title);
   const pick=node(node(card,'label','Настройка '),'select');pick.setAttribute('aria-label','Настройка '+group);
   for(const k of controlGroups[group])node(pick,'option',controlDefinitions[k].label).value=k;
   const body=node(card,'div');
   function paint(){
    const k=pick.value,t=controlDefinitions[k].type,v=session.get(k,null);
    body.replaceChildren();
    function staged(value){
     if(!session.stage(k,value)){status.textContent='Проверь значение. Изменение не сохранено.';return;}
     status.textContent='Изменение готово к сохранению.';
    }
    function input(name,type,value){
     const x=node(node(body,'label',name+' '),'input');x.type=type;if(value!=null)x.value=value;
     x.setAttribute('aria-label',name);return x;
    }
    if(t==='text'||t==='icon'){
     const x=input(t==='icon'?'Смайлик':'Подпись','text',v?.startsWith('data:')?'':v);
     x.maxLength=t==='icon'?24:90;
     x.addEventListener('input',()=>staged(x.value.trim()||(t==='text'?null:'')));
    }
    if(t==='icon'||t==='image'){
     const image=input(t==='icon'?'Загрузить иконку':'Загрузить фон','file');
     image.accept='image/png,image/jpeg,image/webp';
     image.onchange=async()=>{
      try{if(await session.file(k,image.files?.[0])){status.textContent='Файл готов к сохранению.';image.value='';}
       else status.textContent='Файл не применён.';}
      catch{status.textContent='Не удалось прочитать изображение.';}
     };
     if(v?.startsWith('data:'))node(body,'span',' Своя картинка');
    }
    if(t==='radius'){
     const x=input('Скругление (0–32 px)','number',v??'');x.min='0';x.max='32';x.step='1';
     x.oninput=()=>staged(x.value||null);
    }
    if(t==='position'){
     const [a,b]=(v??'0,0').split(',');
     const x=input('Сдвиг X','number',a),y=input('Сдвиг Y','number',b);
     for(const i of [x,y]){i.min='-24';i.max='24';i.step='1';i.oninput=()=>staged((x.value||'0')+','+(y.value||'0'));}
    }
    const reset=node(body,'button','↺ Вернуть исходное');reset.type='button';reset.className='btn btn-secondary btn-sm';
    reset.setAttribute('aria-label','Вернуть исходное: '+controlDefinitions[k].label);
    reset.onclick=()=>{staged(null);paint();};
   }
   pick.onchange=paint;paint();
  }
  const save=node(host,'button','Сохранить оформление');save.type='button';save.className='btn btn-green btn-sm';
  save.dataset.r7vikSharedSave='Иконки, кнопки и экран заезда';
  save.onclick=async()=>{save.disabled=true;status.textContent=await session.save();save.disabled=false;};
  status.textContent='Правки появятся у игроков после сохранения.';
 }
 // Stock Design is mounted by the scoped original renderer adapter.
 w.addEventListener('r7vik-design-refresh',()=>void sync());
 w.addEventListener('online',()=>void sync());
 d.addEventListener('visibilitychange',()=>{if(d.visibilityState==='visible')void sync();});
 w.setInterval(()=>{if(d.visibilityState==='visible')void sync();},15000);
 return {sync};
}
