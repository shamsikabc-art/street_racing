const keys=['engine','turbo','transmission','weight','tires','nitro'];
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const messages={insufficient_cash:'Не хватает наличных.',starter_only:'Пока только для стартовой машины.',locked:'Сначала выполни условие.',quote_changed:'Уровень или цена изменились. Условия обновлены.',unavailable:'Запчасти пока недоступны.'};
export const conditions={engine:'Заверши 1 уличный заезд',turbo:'Выиграй 1 уличный заезд',transmission:'Установи 1 улучшение',weight:'Заверши 2 уличных заезда',tires:'Заверши 3 уличных заезда',nitro:'Установи 2 улучшения'};
const safe=r=>r?.result==='ready'&&typeof r.car==='string'&&keys.every(k=>{const x=r.parts?.[k];return int(x?.level,0,5)&&int(x?.price,1,10000)&&typeof x.unlocked==='boolean';})
 &&int(r.spec?.power,1,2000)&&int(r.spec?.weight,700,6000)&&int(r.spec?.grip,0,120)&&int(r.spec?.gears,5,6)&&int(r.spec?.nitro_ticks,40,80);
export function createStreetParts(client,{account,onChange,onWallet}){
 let entries=new Map(),seq=0,busy=false;
 const rpc=async(name,args)=>{
  const {data,error}=await client.rpc(name,args);
  if(error||!data)throw Error('server unavailable');
  return data;
 };
 function current(){return entries.get(account())??null;}
 function write(who,entry){entries.clear();entries.set(who,entry);if(account()===who)onChange();}
 async function refresh(){
  const who=account();if(!who)return;
  const n=++seq;
  try{
   const r=await rpc('r7vik_street_parts_read');
   if(n===seq&&account()===who)write(who,safe(r)?r:{result:'unavailable'});
  }catch{if(n===seq&&account()===who)write(who,{result:'offline'});}
 }
 async function buy(car,key,level,price){
  const who=account(), view=current(), part=view?.parts?.[key];
  if(busy||!who||!keys.includes(key)||view?.car!==car||!part?.unlocked||part.level>=5||level!==part.level||price!==part.price)return 'Условия изменились. Обнови тюнинг.';
  busy=true;
  try{
   const r=await rpc('r7vik_street_parts_buy',{p_car:car,p_part:key,p_level:level,p_price:price});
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
  onChange:()=>w.r7vikPaintStreetParts?.(),
  onWallet:(who,wallet)=>w.r7vikCloudQuestWallet?.(who,wallet)
 });
 w.r7vikStreetParts=api;
 w.addEventListener('r7vik-tuning-view',()=>void api.refresh());
 w.addEventListener('online',()=>{if(w.r7vikStreetPartsIsVisible?.())void api.refresh();});
}
