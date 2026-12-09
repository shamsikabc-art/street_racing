const rowsByMode=Object.freeze({street:'Street',dakar:'Dakar'});
const presetValues=Object.freeze([75,100,125,150]);
const validStored=n=>Number.isSafeInteger(n)&&n>=30&&n<=300;
const rev=n=>Number.isSafeInteger(n)&&n>=0;
const rate=n=>(n/100).toFixed(2)+'×';
export function attachV62RaceSpeed(client,w=window,d=document){
 const account=()=>w.r7vikBankAdminAccount?.()||null;
 const focused=new WeakSet();
 async function call(name,args={}){
  const controller=new AbortController(),timer=w.setTimeout(()=>controller.abort(),6000);
  try{
   const r=await client.rpc(name,args).abortSignal(controller.signal);
   if(r.error)throw Error('Не удалось получить подтверждение сервера.');
   return r.data;
  }finally{w.clearTimeout(timer);}
 }
 function mount(){
  const panel=d.querySelector('[data-v62-original-section="racespeed"]'),
   summary=d.getElementById('r7vik-v62-reference-admRaceSpeedSummary'),owner=account();
  if(!panel||!summary||!owner||focused.has(panel))return;
  focused.add(panel);
  const fields=Object.fromEntries([...Object.values(rowsByMode),'Arena','Tourn'].map(k=>[
   k,panel.querySelector('#r7vik-v62-reference-admSpeed'+k)
  ]));
  const presets=[...panel.querySelectorAll('.card > div > button')];
  if(Object.values(fields).some(n=>!n)||presets.length!==4)return;
  const dialog=panel.closest('dialog'),description=panel.querySelector('.card > p');
  const current=()=>owner===account()&&panel.isConnected&&dialog?.open&&
   w.r7vikServerBankAdmin?.ownerReady?.()===true;
  const toast=t=>w.showToast?.(t);
  let baseline=null,busy=false,expanded=false;
  function applyAvailability(){
   const min=expanded?30:90,max=expanded?300:110;
   for(const n of [fields.Street,fields.Dakar]){
    n.min=String(min/100);n.max=String(max/100);
    n.disabled=busy||!baseline;n.removeAttribute('title');
   }
   for(const [i,b] of presets.entries()){
    b.disabled=busy||!baseline||presetValues[i]<min||presetValues[i]>max;
    if(b.disabled&&!busy&&baseline)b.title='Пресет вне диапазона сервера (0.90×–1.10×).';
    else b.removeAttribute('title');
   }
   const limits=description?.querySelectorAll('strong');
   if(limits?.length===3){limits[0].textContent=rate(min);limits[1].textContent=rate(max);}
  }
  if(description)description.appendChild(d.createTextNode(' Скорость Арены и турниров закреплена на 1.00× для всех игроков.'));
  [fields.Arena,fields.Tourn].forEach(n=>{
   n.value='1.00';n.disabled=false;n.readOnly=true;n.title='1.00× для всех игроков';
  });
  function paint(){
   const names=[['Улица','Street'],['Арена','Arena'],['Дакар','Dakar'],['Турниры','Tourn']];
   summary.replaceChildren(d.createTextNode('Текущие множители: '));
   for(const [i,[label,k]] of names.entries()){
    const val=fields[k].valueAsNumber;
    const s=d.createElement('strong');s.textContent=label+' '+(Number.isFinite(val)?rate(Math.round(val*100)):'—');
    if(i)summary.appendChild(d.createTextNode(' · '));
    summary.appendChild(s);
   }
  }
  function decode(view){
   if(typeof view?.expanded!=='boolean'||!Array.isArray(view.rows)||view.rows.length!==2||
    new Set(view.rows.map(r=>r.mode)).size!==2||
    !view.rows.every(r=>Object.hasOwn(rowsByMode,r.mode)&&validStored(r.speed_pct)&&rev(r.revision)))throw Error();
   baseline=Object.fromEntries(view.rows.map(r=>[r.mode,{speed:r.speed_pct,version:r.revision}]));
   expanded=view.expanded;
   for(const [mode,k] of Object.entries(rowsByMode))fields[k].value=(baseline[mode].speed/100).toFixed(2);
   paint();applyAvailability();
  }
  function percentage(n){
   const value=n.valueAsNumber,m=Math.round(value*100);
   const min=expanded?30:90,max=expanded?300:110;
   return Math.abs(m/100-value)<1e-8&&m>=min&&m<=max?m:null;
  }
  for(const [i,b] of presets.entries())b.addEventListener('click',()=>{
   if(!current()||b.disabled)return;
   fields.Street.value=fields.Dakar.value=(presetValues[i]/100).toFixed(2);
   fields.Street.setCustomValidity('');fields.Dakar.setCustomValidity('');
   paint();toast('⚡ Пресет '+rate(presetValues[i])+' для Улицы и Дакара.');
  });
  for(const n of [fields.Street,fields.Dakar])n.addEventListener('input',()=>{n.setCustomValidity('');paint();});
  panel.addEventListener('r7vik-v62-save-race-speed',async()=>{
   if(!current()||busy||!baseline)return;
   const changed={};
   for(const [mode,k] of Object.entries(rowsByMode)){
    const n=fields[k];
    if(n.valueAsNumber===baseline[mode].speed/100)continue;
    const v=percentage(n);
    if(v===null){n.setCustomValidity('Введи скорость от '+rate(expanded?30:90)+' до '+rate(expanded?300:110)+'.');n.reportValidity();return;}
    changed[mode]=v;
   }
   if(!Object.keys(changed).length)return toast('Нет изменений.');
   busy=true;applyAvailability();
   try{
    let allSaved=true;
    for(const [mode,speed] of Object.entries(changed)){
     if(!current())return;
     const x=await call('r7vik_race_speed_admin_write',{p_mode:mode,p_speed:speed,p_revision:baseline[mode].version});
     if(typeof x?.saved!=='boolean')throw Error();
     allSaved&&=x.saved;
    }
    const rows=await call('r7vik_race_speed_admin_get');
    if(!current())return;
    decode({rows,expanded:false});
    toast(allSaved?'Скорость сохранена для новых заездов.':'Часть настроек уже изменил другой сеанс. Показаны текущие значения.');
   }catch{if(current())toast('Сервер не подтвердил изменение скорости.');}
   finally{busy=false;applyAvailability();}
  });
  summary.setAttribute('role','status');
  summary.textContent='Загружаем скорость заездов…';
  void call('r7vik_race_speed_admin_get').then(rows=>{if(current())decode({rows,expanded:false});}).catch(()=>{
   if(current())summary.textContent='Настройки скорости недоступны.';
  });
 }
 w.addEventListener('r7vik-admin-open',mount);
}
