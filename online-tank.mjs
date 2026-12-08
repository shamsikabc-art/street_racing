const ok=n=>Number.isInteger(n)&&n>=0&&n<=250;
const messages={
 fuel:'До старта не хватает топлива.',
 race_active:'Другой уличный заезд ещё идёт.',
 district_disabled:'Эта трасса временно недоступна. Выбери другую.',
 unowned_car:'Выбери свою машину в гараже.',
 nonce_conflict:'Начни новый заезд.',
 update_required:'Обнови игру, чтобы начать заезд.',
 locked:'Заправка откроется после трёх побед на улице.',
 stale:'Не удалось подтвердить цену.',
 price_changed:'Условия изменились. Проверь новое предложение.',
 insufficient_funds:'Не хватает игровой валюты.',
 capacity:'Бак заполнен.',
 disabled:'Серверная заправка пока недоступна.',
 unavailable:'Это предложение больше недоступно.',
 quote_conflict:'Обнови предложения на заправке.'
};
export const fuelMessage=code=>messages[code]||'Сервер не подтвердил действие. Проверь связь и повтори.';
const asKey=(scope,who)=>'7vik:'+scope+':'+who;
function read(storage,key){try{return JSON.parse(storage?.getItem(key)||'null');}catch{return null;}}
function write(storage,key,value){
 try{
  if(!storage)return false;
  if(value){const serialized=JSON.stringify(value);storage.setItem(key,serialized);return storage.getItem(key)===serialized;}
  storage.removeItem(key);return storage.getItem(key)==null;
 }catch{return false;}
}
export function makeSharedTank(api,{session,storage,uuid=()=>globalThis.crypto.randomUUID(),clock=Date.now,onChange=()=>{},onWallet=()=>{}}){
 let who=null, snapshot=null, revision=0, readWork=null,wrote=0,buyWork=null,error='';
 const reset=()=>{
  const current=session();
  if(who!==current){who=current;snapshot=null;++revision;readWork=null;buyWork=null;wrote=0;error='';}
  return who;
 };
 const get=()=>{reset();return snapshot;};
 const info=()=>{const a=reset();return {buying:!!buyWork,error,pending:a?read(storage,asKey('fuel-purchase',a)):null};};
 function observe(account,n){
  if(!account||reset()!==account||!ok(n))return;
  ++revision;snapshot={...snapshot,fuel:n};onChange();
 }
 async function refresh(force=false){
  const a=reset();
  if(!a)return null;
  if(readWork){
   if(!force)return readWork;
   const earlier=readWork;await earlier;
   if(reset()!==a)return null;
   if(readWork&&readWork!==earlier)return readWork;
  }
  if(!force&&clock()-wrote<15000)return snapshot;
  const version=revision;wrote=clock();
  const task=(async()=>{
   try{
    const next=await api.state();
    if(reset()===a&&version===revision){snapshot=next;error='';onChange();}
   }catch{
    if(reset()===a&&version===revision){error='Не удалось обновить остаток топлива.';onChange();}
   }
   return get();
  })();
  readWork=task;try{return await task;}finally{if(readWork===task)readWork=null;}
 }
 async function buy(id){
  const a=reset();if(!a||buyWork)return;
  const k=asKey('fuel-purchase',a);
  let quote=read(storage,k);
  if(quote&&id&&quote.id!==id)return {message:'Сначала проверь предыдущую покупку.'};
  if(!quote){
   const item=snapshot?.enabled&&snapshot?.unlocked&&snapshot.offers?.find(x=>x.id===id);
   if(!item)return {message:'Обнови предложения на заправке.'};
   quote={id:item.id,price:item.price,currency:item.currency,nonce:uuid(),...(item.revision!==undefined?{revision:item.revision}:{})};
   if(!write(storage,k,quote))return {message:'Браузер блокирует сохранение чека. Покупка не отправлена.'};
  }
  ++revision;
  const task=(async()=>{
   try{
    const result=await api.buy(quote);
    if(reset()!==a)return;
    const good=['purchased','already_purchased'].includes(result.result);
    const rejected=['disabled','locked','price_changed','insufficient_funds','capacity','unavailable','quote_conflict'].includes(result.result);
    if(!good&&!rejected)return {message:'Покупка не подтверждена. Проверь её ещё раз.'};
    write(storage,k,null);
    if(good){observe(a,result.fuel);onWallet(a,result);}
    return {good,message:good?(result.result==='already_purchased'?'Покупка подтверждена: +'+result.amount+' топлива.':'Заправлено: +'+result.amount+' топлива.'):fuelMessage(result.result)};
   }catch{return reset()===a?{message:'Ответ не получен. Нажми «Проверить покупку». Повторного списания не будет.'}:undefined;}
  })();
  buyWork=task;onChange();
  try{return await task;}
  finally{
   if(buyWork===task){buyWork=null;onChange();if(!read(storage,k))void refresh(true);}
  }
 }
 return Object.freeze({get,info,observe,refresh,buy,reset});
}
export function makeMeteredStreet(request,{session,storage,uuid=()=>globalThis.crypto.randomUUID()}){
 let scope=null;
 const start=(district,car)=>{
  const account=session();
  if(!account||!/^loc(?:[1-9]|[12]\d|3[0-2])$/.test(district)||!(/^[a-z0-9_]{2,40}$/).test(car??''))return false;
  scope={account,district,car};
  return true;
 };
 async function rpc(name,args={}){
  const view=scope;
  if(!view||session()!==view.account)throw new Error('Войди через Google.');
  if(name==='r7vik_arena_queue'&&args.p_leave)return {};
  const k=asKey('street-attempt',view.account);
  const old=read(storage,k);
  let data;
  if(name==='r7vik_arena_queue'){
   const same=old?.district===view.district;
   const next=same?old:{district:view.district,car:view.car,nonce:uuid()};
   if(!same&&!write(storage,k,next))return {outcome:'unavailable',message:'Браузер блокирует сохранение заезда. Топливо не списано.'};
   // Retry the same quoted car; old pre-upgrade tickets continue through the old RPC.
   data=next.car
     ?await request('r7vik_street_start_car',{p_district:next.district,p_nonce:next.nonce,p_car:next.car})
     :await request('r7vik_street_drive_fuel',{p_district:next.district,p_nonce:next.nonce});
   if(data?.reason==='race_active'&&old)write(storage,k,old);
  }else if(name==='r7vik_arena_tick'){
   data=await request('r7vik_street_drive_fuel',{p_attempt:args.p_match,p_action:args.p_action,p_sequence:args.p_sequence??null});
  }else throw new Error('Неизвестное действие.');
  if(session()!==view.account||scope!==view)throw new Error('Аккаунт изменился.');
  if(!data||typeof data.outcome!=='string')throw new Error('Заезд не подтверждён.');
  if(data.outcome!=='live'&&data.reason!=='race_active')write(storage,k,null);
  return data.outcome==='unavailable'?{...data,message:fuelMessage(data.reason)}:data;
 }
 return {start,rpc};
}
