const required=Object.freeze({
 respect:'Дакар открывается с 1000 Респекта.',
 locked_stage:'Сначала выиграй предыдущий этап.',
 stage_disabled:'Этап временно недоступен. Выбери другой.',
 unowned_car:'Выбери машину, которой владеет этот аккаунт.',
 race_active:'Дакар уже идёт на другом экране. Закрой тот заезд или дождись его завершения.',
 cooldown:'Подожди немного перед новым стартом.',
 nonce_conflict:'Начни новый заезд.',
 disabled:'Серверные заезды Дакара пока закрыты.',
 fuel:'Недостаточно топлива.'
});
export function dakarFailure(code){return required[code]||'Сервер Дакара не подтвердил действие.';}
export function createDakarTransport(request,{uuid=()=>globalThis.crypto.randomUUID(),session,storage}={}){
 let context=null, pending=null;
 function key(a){return '7vik-dakar-attempt:'+a;}
 function read(a){
  try{const x=JSON.parse(storage?.getItem(key(a))||'null');return x&&typeof x.nonce==='string'?x:null;}catch{return null;}
 }
 function put(a,x){
  try{if(x)storage?.setItem(key(a),JSON.stringify(x));else storage?.removeItem(key(a));}catch{}
 }
 function select(stage,car){
  const account=session();
  if(!account||!/^dak(?:[1-9]|[12]\d|3[0-2])$/.test(stage)||typeof car!=='string')return false;
  context={stage,car,account};
  return true;
 }
 async function rpc(name,args={}){
  const c=context;
  if(!c||!c.account||session()!==c.account)throw new Error('Войди через Google.');
  if(name==='r7vik_arena_queue'&&args.p_leave)return {};
  let data, previous=null;
  if(name==='r7vik_arena_queue'){
   const old=pending?.account===c.account?pending:read(c.account);
   previous=old;
   const same=old?.stage===c.stage&&old?.car===c.car;
   pending=same?old:{...c,nonce:uuid()};
   put(c.account,pending);
   data=await request('r7vik_dakar_drive',{p_stage:c.stage,p_car:c.car,p_nonce:pending.nonce});
  }else if(name==='r7vik_arena_tick'){
   data=await request('r7vik_dakar_drive',{p_attempt:args.p_match,p_action:args.p_action,p_sequence:args.p_sequence??null});
  }else throw new Error('Неизвестное действие Дакара.');
  if(context!==c||session()!==c.account)throw new Error('Аккаунт изменился.');
  if(!data||typeof data.outcome!=='string')throw new Error(dakarFailure());
  if(data.reason==='race_active'&&previous){pending=previous;put(c.account,previous);}
  if(data.outcome!=='live'&&data.reason!=='race_active'){
   pending=null;put(c.account,null);
  }
  if(data.outcome==='unavailable')return {...data,message:dakarFailure(data.reason)};
  return data;
 }
 return {select,rpc};
}
