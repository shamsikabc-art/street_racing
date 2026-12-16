export function attachDailyTournamentAdmin({button,rpc,canManage,notify,refresh}){
 if(!button)return {async show(){},clear(){}};
 let state=null, operation=0, busy=false;
 function paint(){
  button.hidden=!canManage();
  button.disabled=busy||!state;
  button.textContent=state?(state.enabled?'Выключить ежедневные турниры':'Включить ежедневные турниры'):'Ежедневные турниры';
  if(state)button.setAttribute('aria-pressed',String(state.enabled));else button.removeAttribute('aria-pressed');
 }
 const accept=x=>typeof x?.enabled==='boolean'&&Number.isSafeInteger(x?.revision)&&x.revision>0?x:null;
 async function show(){
  if(!canManage()){clear();return;}
  if(busy)return;
  const mine=++operation;
  busy=true;paint();
  try{
   const next=await rpc('r7vik_admin_daily_tournament_state');
   if(mine===operation&&canManage())state=accept(next);
  }catch{if(mine===operation)state=null;}
  finally{if(mine===operation){busy=false;paint();}}
 }
 function clear(){++operation;busy=false;state=null;paint();}
 button.addEventListener('click',async()=>{
  if(!canManage()||busy||!state)return;
  const mine=++operation;
  busy=true;paint();
  try{
   const next=await rpc('r7vik_admin_daily_tournament_set',{p_enabled:!state.enabled,p_revision:state.revision});
   if(mine!==operation||!canManage())return;
   state=accept(next);
   if(!state)throw Error('not confirmed');
   if(next.result==='conflict')notify('Настройка изменилась в другой вкладке. Проверь текущее состояние.');
   else if(next.result==='saved'){
    notify(state.enabled?'Ежедневные турниры включены.':'Новые ежедневные турниры выключены. Текущий завершится как обычно.');
    void Promise.resolve().then(refresh).catch(()=>{});
   }
  }catch{if(mine===operation)notify('Не удалось подтвердить настройку. Открой раздел заново.');}
  finally{if(mine===operation){busy=false;paint();}}
 });
 paint();
 return {show,clear};
}
