const labels=Object.freeze({
 paint:'Покраска ★',rims:'Диски ★',tournaments:'Турниры ★',dakar:'Дакар ★',auction:'Аукцион ★',
 exchangeGold:'Золото за обмен',exchangeCash:'Наличные за обмен'
});
const keys=Object.keys(labels);
const min=k=>k.startsWith('exchange')?1:0;
const valid=(k,x)=>Number.isSafeInteger(x)&&x>=min(k)&&x<=1000000;
const positiveRevision=x=>Number.isSafeInteger(x)&&x>=0;
const validRow=o=>o&&positiveRevision(o.revision)&&positiveRevision(o.dakarRevision)&&keys.every(k=>valid(k,o[k]));
export function attachEconomy(client,w=window,d=document){
 let who=null, snapshot=null,pending=null,generation=0;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const request=async(name,args={})=>{
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{w.clearTimeout(timer);}
 };
 function reset(){
  const actual=account();
  if(actual!==who){who=actual;snapshot=null;pending=null;generation++;}
  return who;
 }
 function accept(data){
  if(!validRow(data)||snapshot&&(data.revision<snapshot.revision||data.dakarRevision<snapshot.dakarRevision))return false;
  const changed=keys.some(k=>snapshot?.[k]!==data[k]);
  snapshot=Object.freeze(Object.fromEntries([...keys,'revision','dakarRevision'].map(k=>[k,data[k]])));
  if(changed)w.r7vikEconomyChanged?.();
  return true;
 }
 function refresh(){
  if(!reset())return Promise.resolve(false);
  if(pending)return pending;
  const stamp=generation,actor=who;
  const job=request('r7vik_economy_read').then(x=>reset()===actor&&stamp===generation&&accept(x))
   .catch(()=>false).finally(()=>{if(pending===job)pending=null;});
  pending=job;
  return job;
 }
 w.r7vikEconomySnapshot=()=>reset()?snapshot:null;
 w.r7vikRefreshEconomy=refresh;
 async function mount(){
  const actor=reset();
  const panel=d.getElementById('r7vik-v62-adm-economy');
  const box=d.getElementById('r7vik-v62-reference-admEconomyValues');
  const save=[...(panel?.querySelectorAll('button')??[])].find(el=>el.textContent.trim()==='Сохранить экономику');
  if(!actor||!box||!save||save.dataset.r7vikEconomyMounted)return;
  save.dataset.r7vikEconomyMounted='1';
  const add=(parent,tag,text)=>{
   const el=d.createElement(tag);if(text)el.textContent=text;parent.appendChild(el);return el;
  };
  const still=()=>actor===account()&&box.isConnected&&save.isConnected;
  const status=add(box,'p','Загружаем настройки…');status.setAttribute('role','status');
  let base=null,inputs={};
  try{
   if(await request('r7vik_is_admin')!==true||!still())return;
   if(!await refresh()||!still()||!snapshot)throw Error();
   base=snapshot;
   status.remove();
   for(const k of keys){
    const l=add(box,'label',labels[k]);l.className='form-group';
    const input=add(l,'input');input.id='eco_'+k;input.type='number';input.min=String(min(k));input.max='1000000';input.step='1';input.required=true;
    input.value=String(base[k]);inputs[k]=input;
   }
   box.after(status);status.textContent='';
   save.disabled=false;save.removeAttribute('title');save.dataset.r7vikSharedSave='Пороги респекта и курс обмена';
  }catch{if(still())status.textContent='Не удалось загрузить настройки.';return;}
  save.onclick=async()=>{
   if(!still()||save.disabled||!base)return;
   const values=Object.fromEntries(keys.map(k=>[k,inputs[k].valueAsNumber]));
   if(!keys.every(k=>valid(k,values[k]))){status.textContent='Проверь целые числа и допустимый диапазон.';return;}
   save.disabled=true;for(const e of Object.values(inputs))e.disabled=true;
   status.textContent='Сохраняем на сервере…';
   try{
    const reply=await request('r7vik_economy_write',{p_values:values,p_revision:base.revision,p_dakar_revision:base.dakarRevision});
    if(!still())return;
    if(!['saved','unchanged','conflict'].includes(reply?.result)||!validRow(reply.values))throw Error();
    accept(reply.values);
    base=snapshot;
    for(const k of keys)inputs[k].value=String(base[k]);
    status.textContent=reply.result==='conflict'?'Настройки уже изменились. Загружены актуальные значения.':
     reply.result==='saved'?'Сохранено на сервере.':'Изменений нет.';
   }catch{if(still())status.textContent='Сервер не подтвердил сохранение.';}
   finally{if(still()){save.disabled=false;for(const e of Object.values(inputs))e.disabled=false;}}
  };
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 for(const event of ['r7vik-design-refresh','r7vik-catalog-view','r7vik-tuning-view','r7vik-race-settings-view','online','focus'])
  w.addEventListener(event,()=>void refresh());
 w.setInterval(()=>{if(d.visibilityState==='visible')void refresh();},15000);
 return {refresh,mount};
}
