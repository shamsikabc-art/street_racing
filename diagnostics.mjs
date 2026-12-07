const checks=Object.freeze([
 ['r7vik_is_admin','Доступ владельца',v=>v===true],
 ['r7vik_car_catalog_read','Каталог машин',v=>Array.isArray(v)],
 ['r7vik_race_settings_get','Фоны, этапы и кубки',v=>Number.isSafeInteger(v?.revision)],
 ['r7vik_design_read','Оформление игры',v=>Number.isSafeInteger(v?.revision)],
 ['r7vik_dakar_state','Ралли Дакар',v=>typeof v?.enabled==='boolean'],
 ['r7vik_cup_state','Турниры',v=>typeof v?.enabled==='boolean'],
]);
export function attachV62Diagnostics(client,w=window,d=document){
 const session=()=>w.r7vikBankAdminAccount?.()||null;
 const add=(parent,tag,text)=>{
  const n=d.createElement(tag);if(text)n.textContent=text;parent.appendChild(n);return n;
 };
 const call=async(name,args={})=>{
  const c=new AbortController(),timer=w.setTimeout(()=>c.abort(),4500);
  try{
   const r=await client.rpc(name,args).abortSignal(c.signal);
   if(r.error)throw Error('server error');
   return r.data;
  }finally{w.clearTimeout(timer);}
 };
 function mount(){
  const qa=d.getElementById('r7vikAdminSlot-qabot'),sys=d.getElementById('r7vikAdminSlot-system');
  if(!qa||!sys||!session())return;
  qa.replaceChildren();sys.replaceChildren();
  add(sys,'p','7VIK Street Racing · v62 · закрытая версия');
  add(sys,'p','Доступ подтверждён сервером. Платёжные ключи, пароли и локальные игровые сохранения здесь не отображаются.');
  add(qa,'p','Эта проверка не запускает заезды и не меняет данные игроков.');
  const result=add(qa,'ul');result.setAttribute('role','status');
  const b=add(qa,'button','Проверить серверные разделы');b.type='button';b.className='btn btn-primary btn-sm';
  b.addEventListener('click',async()=>{
   const owner=session();if(!owner||b.disabled)return;
   b.disabled=true;result.replaceChildren();
   try{
    if(await call('r7vik_is_admin')!==true)throw Error('not owner');
    if(session()!==owner||!qa.isConnected)return;
    for(const [name,label,valid] of checks){
     let state='Недоступно';
     try{
      const payload=name==='r7vik_is_admin'?true:await call(name,name.endsWith('_get')||name==='r7vik_design_read'?{p_revision:null}:{});
      if(valid(payload))state=payload?.enabled===false?'Выключено':'OK';
     }catch{}
     if(session()!==owner||!qa.isConnected)return;
     add(result,'li',label+': '+state);
    }
   }catch{
    if(session()===owner&&qa.isConnected)add(result,'li','Сервер не подтвердил доступ владельца.');
   }finally{b.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',mount);
}
