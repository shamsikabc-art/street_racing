const modes=Object.freeze({street:'Уличные заезды',dakar:'Ралли Дакар'});
const ok=n=>Number.isSafeInteger(n)&&n>=90&&n<=110;
const rev=n=>Number.isSafeInteger(n)&&n>=0;
const rate=n=>(n/100).toFixed(2).replace('.',',')+'×';
export function attachV62RaceSpeed(client,w=window,d=document){
 const account=()=>w.r7vikBankAdminAccount?.()||null;
 async function call(name,args={}){
  const c=new AbortController(),timer=w.setTimeout(()=>c.abort(),5000);
  try{
   const r=await client.rpc(name,args).abortSignal(c.signal);
   if(r.error)throw Error('server error');
   return r.data;
  }finally{w.clearTimeout(timer);}
 }
 const add=(p,t,v)=>{const e=d.createElement(t);if(v)e.textContent=v;p.appendChild(e);return e;};
 async function mount(){
  const target=d.getElementById('r7vikAdminSlot-racespeed'),owner=account();
  if(!target||!owner)return;
  target.replaceChildren();
  add(target,'p','Арена и турниры: 1,00×, одинаково для всех.');
  const msg=add(target,'p','Получаем текущие настройки…');msg.setAttribute('role','status');
  const current=()=>account()===owner&&target.isConnected&&target.contains(msg);
  try{
   const rows=await call('r7vik_race_speed_admin_get');
   if(!current())return;
   if(!Array.isArray(rows)||rows.length!==2||new Set(rows.map(r=>r.mode)).size!==2||
      !rows.every(r=>Object.hasOwn(modes,r.mode)&&ok(r.speed_pct)&&rev(r.revision)))throw Error();
   msg.textContent='Изменения применяются только к новым заездам.';
   for(const row of rows){
    let version=row.revision;
    const field=add(target,'fieldset');add(field,'legend',modes[row.mode]);
    const label=add(field,'label','Скорость симуляции ');
    const input=add(label,'input');input.type='range';input.min='90';input.max='110';input.step='1';input.value=String(row.speed_pct);
    const value=add(field,'output',rate(row.speed_pct));
    input.addEventListener('input',()=>{value.textContent=rate(Number(input.value));});
    const save=add(field,'button','Сохранить для новых заездов');
      save.dataset.r7vikSharedSave='Скорость';
    save.type='button';save.className='btn btn-primary btn-sm';
    const result=add(field,'p');result.setAttribute('role','status');
    save.addEventListener('click',async()=>{
     const next=Number(input.value);
     if(!current()||save.disabled||!ok(next))return;
     save.disabled=input.disabled=true;
     try{
      const answer=await call('r7vik_race_speed_admin_write',{p_mode:row.mode,p_speed:next,p_revision:version});
      if(!current())return;
      if(typeof answer?.saved!=='boolean'||!rev(answer.revision)||!ok(answer.speed_pct))throw Error();
      version=answer.revision;
      input.value=String(answer.speed_pct);value.textContent=rate(answer.speed_pct);
      result.textContent=answer.saved?'Сохранено. Начатые заезды не изменились.':'Другой сеанс уже сохранил эту настройку. Показано текущее значение.';
     }catch{if(current())result.textContent='Сервер не подтвердил сохранение.';}
     finally{save.disabled=input.disabled=false;}
    });
   }
  }catch{if(current())msg.textContent='Редактор скорости пока недоступен.';}
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
}
