const eventId=/^eco_(beginner|street|gold|vip|custom_[a-f0-9]{32})_\d{1,6}$/;
const messages={
 disabled:'Серверные турниры пока закрыты.',event:'Турнир уже закрыт или ещё не начался.',quote:'Условия взноса изменились. Обнови турнир.',
 car:'Выбери в гараже свою машину подходящего класса.',respect:'Не хватает Респекта для этого турнира.',
 funds:'Не хватает игровой валюты для взноса.',limit:'Все восемь попыток использованы.',join:'Сначала вступи в турнир.',
 fuel:'Для старта нужно топливо.',race_active:'Предыдущий заезд ещё не закрыт.',nonce_conflict:'Начни новый заезд.',
 pending:'Награда появится после подведения итогов.',expired:'Срок получения награды закончился.',
 not_ranked:'Для зачёта нужны три финиша.'
};
const message=code=>messages[code]||'Действие не подтверждено сервером.';
const validWallet=w=>w&&['cash','gold','vip'].every(k=>Number.isSafeInteger(w[k])&&w[k]>=0);
export function createCups(request,{session,storage,uuid=()=>globalThis.crypto.randomUUID(),clock=Date.now,onView=()=>{},onWallet=()=>{}}){
 let account=null,snapshot=null,read=null,mutating=false,epoch=0,last=0,context=null;
 const boards=new Map();
 function reset(){
  const cur=session();
  if(cur!==account){account=cur;snapshot=null;boards.clear();read=null;context=null;mutating=false;last=0;++epoch;}
  return account;
 }
 function view(){reset();return snapshot;}
 async function refresh(force=false){
  const who=reset();if(!who)return;
  if(read){if(!force)return read;await read;if(reset()!==who)return;if(read)return read;}
  if(!force&&clock()-last<12000)return snapshot;
  const version=epoch;
  last=clock();
  const task=(async()=>{
   try{
    const x=await request('r7vik_cup_state_v62_wide');
    if(reset()!==who||epoch!==version)return;
    if(x?.enabled===true&&Array.isArray(x.events)&&x.events.length>=8&&x.events.length<=36&&x.events.every(t=>eventId.test(t.id))&&Array.isArray(x.trophies))snapshot=x;
    else if(x?.enabled===false)snapshot=x;else snapshot=null;
   }catch{if(reset()===who&&epoch===version)snapshot=null;}
   finally{if(reset()===who&&epoch===version)onView();}
   return snapshot;
  })();
  read=task;
  try{return await task;}finally{if(read===task)read=null;}
 }
 async function board(id){
  const who=reset();if(!who||!eventId.test(id))return;
  try{
   const data=await request('r7vik_cup_board',{p_event:id});
   if(reset()!==who)return;
   if(data?.result==='board'&&Array.isArray(data.rows)){boards.set(id,data);onView();return data;}
  }catch{}
 }
 const committed=new Set(['joined','already_joined','claimed','already_claimed']);
 async function action(name,id,car){
  const who=reset();
  if(!who||mutating||!eventId.test(id))return;
  const ev=snapshot?.events?.find(e=>e.id===id);
  if(!ev)return {message:message('event')};
  const args={p_event:id};
  if(name==='r7vik_cup_enter'){
   if(!car)return {message:message('car')};
   Object.assign(args,{p_car:car,p_currency:ev.currency,p_fee:ev.fee});
  }
  mutating=true;
  try{
   const data=await request(name,args);
   if(reset()!==who)return;
   if(committed.has(data?.result)&&validWallet(data.wallet)){
    ++epoch;onWallet(who,data.wallet);
    if(data.mail_id)void globalThis.r7vikRefreshServerMail?.(true);
    await refresh(true);
    if(reset()!==who)return;
    return {good:true,data,message:data.result==='joined'?'Ты в турнире.':data.result==='already_joined'?'Ты уже в турнире.':
      data.mail_id?'Приз турнира в игровой почте.':data.result==='already_claimed'?'Награда уже получена.':data.score===0&&data.place===101?'Бонус новичка: 1 VIP.':'#'+data.place+' место: $'+data.cash+' · '+data.gold+' золота · '+data.vip+' VIP.'};
   }
   return {message:data?.result==='not_ranked'&&ev.scoring==='wins'?'Нет зачётных побед.':message(data?.result)};
  }catch{return reset()===who?{message:'Ответ не получен. Можно повторить запрос без двойного списания или награды.'}:undefined;}
  finally{if(reset()===who)mutating=false;}
 }
 function select(id,car){
  const who=reset();
  if(!who||!eventId.test(id)||!car)return false;
  context={id,car,who};return true;
 }
 function put(k,p){
  try{const s=JSON.stringify(p);storage?.setItem(k,s);return storage?.getItem(k)===s;}catch{return false;}
 }
 const stored=k=>{try{return JSON.parse(storage?.getItem(k)||'null');}catch{return null;}};
 async function drive(name,args={}){
  const c=context;
  if(!c||reset()!==c.who)throw new Error('Войди через Google.');
  if(name==='r7vik_arena_queue'&&args.p_leave)return {};
  const k='7vik:cup-attempt:'+c.who;
  let data;
  if(name==='r7vik_arena_queue'){
   const old=stored(k),same=old?.id===c.id&&old?.car===c.car;
   const pending=same?old:{...c,nonce:uuid()};
   if(!same&&!put(k,pending))return {outcome:'unavailable',message:'Браузер блокирует сохранение заезда. Топливо не списано.'};
   data=await request('r7vik_cup_drive',{p_event:c.id,p_car:c.car,p_nonce:pending.nonce});
   if(data?.reason==='race_active'&&old)put(k,old);
  }else if(name==='r7vik_arena_tick')data=await request('r7vik_cup_drive',{p_attempt:args.p_match,p_action:args.p_action,p_sequence:args.p_sequence??null});
  else throw new Error('Неизвестное действие турнира.');
  if(reset()!==c.who||context!==c)throw new Error('Аккаунт изменился.');
  if(!data||typeof data.outcome!=='string')throw new Error('Заезд не подтверждён.');
  if(data.outcome!=='live'&&data.reason!=='race_active'){try{storage?.removeItem(k);}catch{}}
  return data.outcome==='unavailable'?{...data,message:message(data.reason)}:data;
 }
 return {view,refresh,board,cachedBoard:id=>{reset();return boards.get(id);},enter:(id,car)=>action('r7vik_cup_enter',id,car),
   claim:id=>action('r7vik_cup_claim',id),select,drive};
}
