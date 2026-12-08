const keys=['engine','turbo','transmission','weight','tires','nitro'];
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const messages={insufficient_cash:'Не хватает наличных.',unowned_car:'Выбери свою машину в гараже.',disabled:'Покупка этой запчасти отключена.',locked:'Сначала выполни условие.',quote_changed:'Уровень или цена изменились. Условия обновлены.',unavailable:'Запчасти пока недоступны.'};
export const conditions={engine:'Заверши 1 уличный заезд',turbo:'Выиграй 1 уличный заезд',transmission:'Установи 1 улучшение',weight:'Заверши 2 уличных заезда',tires:'Заверши 3 уличных заезда',nitro:'Установи 2 улучшения'};
const safe=r=>r?.result==='ready'&&typeof r.car==='string'&&typeof r.cycle==='string'&&r.cycle.length<=64&&keys.every(k=>{const x=r.parts?.[k];return int(x?.level,0,5)&&int(x?.price,1,700000)&&(x.label==null||validLabel(x.label))&&(x.enabled===undefined||typeof x.enabled==='boolean')&&typeof x.unlocked==='boolean';})
 &&int(r.spec?.power,1,3000)&&int(r.spec?.weight,700,12000)&&int(r.spec?.grip,0,120)&&int(r.spec?.gears,5,6)&&int(r.spec?.nitro_ticks,40,80);
export function createStreetParts(client,{account,selectedCar,onChange,onWallet}){
 let entries=new Map(),seq=0,busy=false;
 const rpc=async(name,args)=>{
  const {data,error}=await client.rpc(name,args);
  if(error||!data)throw Error('server unavailable');
  return data;
 };
 function current(){return entries.get(account())??null;}
 function write(who,entry){entries.clear();entries.set(who,entry);if(account()===who)onChange();}
 async function refresh(){
  const who=account(),car=selectedCar();if(!who||typeof car!=='string')return;
  const n=++seq;
  try{
   const r=await rpc('r7vik_garage_parts_read',{p_car:car});
   if(n===seq&&account()===who&&selectedCar()===car)write(who,safe(r)&&r.car===car?r:{result:r?.result==='unowned_car'?'unowned_car':'unavailable'});
  }catch{if(n===seq&&account()===who&&selectedCar()===car)write(who,{result:'offline'});}
 }
 async function buy(car,key,level,price){
  const who=account(), view=current(), part=view?.parts?.[key];
  if(busy||!who||selectedCar()!==car||!keys.includes(key)||view?.car!==car||!part?.unlocked||part.enabled===false||part.level>=5||level!==part.level||price!==part.price)return 'Условия изменились. Обнови тюнинг.';
  busy=true;
  try{
   const r=await rpc('r7vik_garage_parts_buy',{p_car:car,p_part:key,p_level:level,p_price:price,p_cycle:view.cycle});
   if(account()!==who)return '';
   if(['installed','already_installed'].includes(r.result)&&['cash','gold','vip'].every(k=>Number.isSafeInteger(r.wallet?.[k])&&r.wallet[k]>=0)){
    await refresh();
    if(account()===who)onWallet(who,r.wallet);
    return r.result==='installed'?'Запчасть установлена.':'Этот уровень уже установлен. Повторного списания нет.';
   }
   await refresh();
   return messages[r.result]||'Покупка не подтверждена.';
  }catch{return 'Ответ не получен. Повтор той же покупки не спишет деньги дважды.';}
  finally{busy=false;}
 }
 return {get:current,refresh,buy,conditions};
}
export function attachStreetParts(client,w=window){
 const api=createStreetParts(client,{
  account:()=>w.r7vikBankAdminAccount?.(),
  selectedCar:()=>w.r7vikTuningCurrentCar?.(),
  onChange:()=>w.r7vikPaintStreetParts?.(),
  onWallet:(who,wallet)=>w.r7vikCloudQuestWallet?.(who,wallet)
 });
 w.r7vikStreetParts=api;
 const refreshIcons=mountPartIconRead(client,w);
 mountAdminParts(client,w,api,refreshIcons);
 w.setInterval?.(()=>{if(w.document?.visibilityState==='visible'&&w.r7vikStreetPartsIsVisible?.())void api.refresh();},15000);
 w.addEventListener('r7vik-tuning-view',()=>void api.refresh());
 w.addEventListener('online',()=>{if(w.r7vikStreetPartsIsVisible?.())void api.refresh();});
}
const partNames={engine:'Чип тюнинг',turbo:'Турбина',transmission:'Трансмиссия',weight:'Карбоновые запчасти',tires:'Полуслики',nitro:'Баллон закиси N2O'};
const validLabel=s=>typeof s==='string'&&[...s].length>=1&&[...s].length<=48&&s.trim()===s&&!/[\x00-\x1f\x7f-\x9f<>&"'`\u202a-\u202e\u2066-\u2069]/u.test(s);
// Public art uses a separate version check, never the wallet/price RPC.
const partPng=(value)=>typeof value==='string'&&value.length>=100&&value.length<=52000&&value.length%4===2&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(value);
export async function encodePartIcon(file,w,d){
 if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||!file.size||file.size>8*1024*1024)
  throw Error('Выбери PNG, JPEG или WebP до 8 МБ.');
 const url=w.URL.createObjectURL(file);
 try{
  const img=new w.Image();
  await new Promise((ok,fail)=>{
   const timeout=w.setTimeout(()=>fail(Error('Не удалось прочитать изображение.')),8000);
   img.onload=()=>{w.clearTimeout(timeout);ok();};
   img.onerror=()=>{w.clearTimeout(timeout);fail(Error('Не удалось прочитать изображение.'));};
   img.src=url;
  });
  const a=img.naturalWidth,b=img.naturalHeight;
  if(!a||!b||a>4096||b>4096||a*b>12000000)throw Error('Выбери изображение меньшего размера.');
  const c=d.createElement('canvas');c.width=c.height=96;
  const scale=96/Math.max(a,b),x=Math.max(1,Math.round(a*scale)),y=Math.max(1,Math.round(b*scale));
  const ctx=c.getContext('2d');if(!ctx)throw Error('Не удалось подготовить иконку.');
  ctx.drawImage(img,Math.floor((96-x)/2),Math.floor((96-y)/2),x,y);
  const icon=c.toDataURL('image/png');
  if(!partPng(icon))throw Error('Не удалось подготовить иконку.');
  return icon;
 }finally{w.URL.revokeObjectURL(url);}
}
function mountPartIconRead(client,w){
 let revision=null,icons={},pending=null;
 const visible=()=>w.document?.visibilityState==='visible'&&w.r7vikStreetPartsIsVisible?.();
 async function refresh(){
  if(pending)return pending;
  pending=(async()=>{
   const controller=new AbortController();
   const timer=w.setTimeout(()=>controller.abort(),7000);
   try{
    const req=client.rpc('r7vik_part_icons_read',{p_revision:revision});
    const {data,error}=await (typeof req.abortSignal==='function'?req.abortSignal(controller.signal):req);
    if(error||!Number.isSafeInteger(data?.revision)||data.revision<0||(data.revision===revision&&data.icons===undefined))return;
    if(!data.icons||typeof data.icons!=='object'||Array.isArray(data.icons))return;
    const updated=Object.fromEntries(keys.filter(k=>partPng(data.icons[k])).map(k=>[k,data.icons[k]]));
    const changed=keys.some(k=>icons[k]!==updated[k]);
    icons=updated;revision=data.revision;
    if(changed)w.r7vikPaintStreetParts?.();
   }catch{/* Old or offline clients retain the last loaded art. */}
   finally{w.clearTimeout(timer);}
  })();
  try{return await pending;}finally{pending=null;}
 }
 w.r7vikSharedPartIcon=k=>Object.hasOwn(icons,k)?icons[k]:(revision===null?undefined:null);
 const whenVisible=()=>{if(visible())void refresh();};
 w.addEventListener('r7vik-tuning-view',whenVisible);
 w.addEventListener('online',whenVisible);
 w.document?.addEventListener?.('visibilitychange',whenVisible);
 w.setInterval?.(whenVisible,15000);
 return refresh;
}
function mountAdminParts(client,w,api,refreshIcons){
 const d=w.document;
 const account=()=>w.r7vikBankAdminAccount?.();
 let epoch=0;
 const rpc=async(name,args)=>{
  const {data,error}=await client.rpc(name,args);
  if(error||!data)throw Error('server unavailable');
  return data;
 };
 w.addEventListener('r7vik-admin-open',async()=>{
  const slot=d?.getElementById('r7vikAdminSlot-tuning'),who=account(),serial=++epoch;
  if(!slot||!who)return;
  d.getElementById('r7vikPartsAdmin')?.remove();
  const add=(parent,tag,text)=>{
   const e=d.createElement(tag);if(text)e.textContent=text;parent.appendChild(e);return e;
  };
  const host=add(slot,'details');host.id='r7vikPartsAdmin';host.open=true;
  const alive=()=>host.isConnected&&account()===who&&serial===epoch;
  add(host,'summary','Запчасти');
  const status=add(host,'p','Загрузка настроек…');status.setAttribute('role','status');
  try{
   const cfg=await rpc('r7vik_street_parts_admin_read');
   if(!alive())return;
   status.textContent='Сохранение меняет предложения для игроков. Уже установленные детали сохраняются.';
   for(const key of keys){
    const c=cfg[key];
    if(!int(c?.price,10,100000)||!int(c?.revision,0,2147483647)||typeof c.enabled!=='boolean'||(c.label!==null&&!validLabel(c.label)))continue;
    const row=add(host,'form');
    const card=add(row,'fieldset');
    add(card,'legend',partNames[key]);
    const label=add(add(card,'label','Название '),'input');label.type='text';label.value=c.label??'';label.placeholder=partNames[key];label.maxLength=48;
    const price=add(add(card,'label','Базовая цена '),'input');price.type='number';price.min='10';price.max='100000';price.step='1';price.value=String(c.price);price.required=true;
    const enabled=add(add(card,'label','Доступно к покупке '),'input');enabled.type='checkbox';enabled.checked=c.enabled;
    const media=add(card,'div');media.className='sprite-admin-row';
    const preview=add(media,'img');preview.className='admin-part-art';preview.alt='';preview.width=48;preview.height=48;
    const upload=add(add(media,'label','📁 Свой ассет '),'input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';
    const restore=add(media,'button','Стандартный');restore.type='button';restore.className='btn btn-secondary btn-sm';
    const save=add(card,'button','Сохранить');save.type='submit';save.className='btn btn-primary btn-sm';save.dataset.r7vikSharedSave='Запчасти';
    const result=add(card,'p');result.setAttribute('role','status');
    let revision=c.revision, currentIcon=partPng(c.icon)?c.icon:null, draft='', preparing=false, sequence=0;
    function draw(){
     const icon=draft===''?currentIcon:draft;
     const art=icon||w.r7vikStockPartIcon?.(key);
     preview.hidden=!art;
     if(art)preview.src=art;else preview.removeAttribute('src');
     restore.hidden=!icon;
    }
    preview.addEventListener('error',()=>{
     const fallback=w.r7vikStockPartIcon?.(key);
     if(fallback&&preview.getAttribute('src')!==fallback){preview.src=fallback;return;}
     preview.hidden=true;
    });
    draw();
    upload.addEventListener('change',async()=>{
     const file=upload.files?.[0];if(!file||!alive())return;
     const id=++sequence;draft='';draw();preparing=true;save.disabled=true;
     result.textContent='Подготавливаем иконку…';
     try{
      const data=await encodePartIcon(file,w,d);
      if(alive()&&id===sequence){draft=data;draw();result.textContent='Иконка готова. Нажми «Сохранить».';}
     }catch(error){if(alive()&&id===sequence)result.textContent=error.message;}
     finally{if(alive()&&id===sequence){preparing=false;save.disabled=false;upload.value='';}}
    });
    restore.addEventListener('click',()=>{
     if(!alive()||restore.disabled)return;
     ++sequence;preparing=false;save.disabled=false;upload.value='';
     draft=null;draw();result.textContent='Нажми «Сохранить», чтобы вернуть штатную иконку.';
    });
    row.addEventListener('submit',async e=>{
     e.preventDefault();
     if(!alive()||save.disabled||preparing)return;
     const name=label.value.trim(),amount=Number(price.value);
     if(!int(amount,10,100000)||(name&&!validLabel(name))){result.textContent='Проверь название и цену.';return;}
     for(const el of [label,price,enabled,save,upload,restore])el.disabled=true;
     let stale=false;
     try{
      const data=await rpc('r7vik_street_parts_admin_write',{p_part:key,p_price:amount,p_label:name||null,p_enabled:enabled.checked,p_revision:revision,p_icon:draft});
      if(!alive())return;
      if(data.saved!==true||!int(data.revision,revision,2147483647)){
       result.textContent='Настройки уже изменились. Открой админку снова.';stale=true;return;
      }
      revision=data.revision;
      if(draft!=='')currentIcon=draft;
      draft='';draw();
      void refreshIcons();
      result.textContent='Сохранено на сервере.';
      void api.refresh();
     }catch{if(alive())result.textContent='Не удалось подтвердить сохранение.';}
     finally{if(alive()&&!stale)for(const el of [label,price,enabled,save,upload,restore])el.disabled=false;}
    });
   }
  }catch{if(alive())status.textContent='Настройки недоступны.';}
 });
}
