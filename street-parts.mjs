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
 w.r7vikRefreshPartIconCatalog=refreshIcons;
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
