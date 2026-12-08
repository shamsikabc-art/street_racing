export const starterIds=Object.freeze(['granta','series_001','series_002','series_003','series_004','series_006']);
const permitted=new Set(starterIds);
function emailInput(raw){
 const value=String(raw??'').trim();
 if(value.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))throw new Error('Введи email.');
 return value;
}
function nicknameInput(raw){
 const value=String(raw??'').trim();
 if(!/^[A-Za-z0-9_]{3,24}$/.test(value))throw new Error('Ник: от 3 до 24 латинских букв, цифр или _.');
 return value;
}
function passwordInput(raw, isNew){
 if(typeof raw!=='string'||raw.length>(128)||raw.length<(isNew?10:1))throw new Error(isNew?'Пароль: минимум 10 символов.':'Введи пароль.');
 return raw;
}
async function dataOf(req){
 const {data,error}=await req;
 if(error){
  if(error.code==='23505')throw new Error('Этот ник занят.');
  if(error.code==='over_email_send_rate_limit'||error.status===429)throw new Error('Слишком много писем или запросов. Повтори позже.');
  if(error.code==='42501')throw new Error('Этот аккаунт пока не допущен к тесту.');
  if(error.code==='email_not_confirmed')throw new Error('Сначала подтверди почту по письму.');
  if(error.code==='invalid_credentials')throw new Error('Неверная почта или пароль.');
  throw new Error('Сервер не подтвердил действие. Попробуй позже.');
 }
 return data;
}
export function makeOnlineApi(client,redirect){
 const own=async(table,cols)=>dataOf(client.from(table).select(cols).maybeSingle());
 return Object.freeze({
  async register({email,password,nick}){
   const data=await dataOf(client.auth.signUp({email:emailInput(email),password:passwordInput(password,true),options:{emailRedirectTo:redirect,data:{r7vik_nickname:nicknameInput(nick)}}}));
   // Project staging must verify email. Never bootstrap from a signup that auto-confirms.
   if(data?.session){
    await client.auth.signOut({scope:'local'});
    throw new Error('На сервере регистрации нужно включить подтверждение почты.');
   }
  },
  async login(email,password){
   await dataOf(client.auth.signInWithPassword({email:emailInput(email),password:passwordInput(password,false)}));
  },
  async exchange(code){await dataOf(client.auth.exchangeCodeForSession(code));},
  async user(){return (await dataOf(client.auth.getUser()))?.user??null;},
  async state(){
   const [profile,wallet,starter,progress,purchases,awards]=await Promise.all([
    own('r7vik_profiles','nickname'),own('r7vik_wallets','cash,gold,vip'),own('r7vik_starters','car_id'),
    own('r7vik_progress','respect'),dataOf(client.from('r7vik_car_purchases').select('car_id')),dataOf(client.rpc('r7vik_garage_awarded_cars'))
   ]);
   if(starter&&!permitted.has(starter.car_id))throw new Error('Сервер вернул неизвестную машину.');
   return {profile,wallet,starter:starter?.car_id??null,respect:progress?.respect??0,purchased:[...new Set([...(purchases||[]).map(r=>r.car_id),...(awards||[]).filter(id=>/^[a-z0-9_]{2,64}$/.test(id))])]};
  },
  async createProfile(nick){return dataOf(client.rpc('r7vik_create_profile',{p_nickname:nicknameInput(nick)}));},
  async claim(car){
   if(!permitted.has(car))throw new Error('Недоступная машина.');
   let row=await dataOf(client.rpc('r7vik_claim_starter',{p_car_id:car}));
   if(Array.isArray(row))row=row[0];
   if(!permitted.has(row?.car_id))throw new Error('Сервер не сохранил выбор.');
   return row.car_id;
  },
  async buy({id,section,currency,price}){
   if(!/^[a-z0-9_]{2,64}$/.test(id)||!['dealer','auction'].includes(section)||!Number.isSafeInteger(price)||!['cash','gold','vip'].includes(currency))throw new Error('Предложение магазина не найдено.');
   return dataOf(client.rpc('r7vik_buy_car',{p_car_id:id,p_section:section,p_quote_price:price,p_quote_currency:currency}));
  },
  async logout(){await dataOf(client.auth.signOut({scope:'local'}));}
 });
}
