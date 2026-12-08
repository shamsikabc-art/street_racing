import {pack} from './custom-audio.mjs?v=car-engine-v62';
const idOK=id=>typeof id==='string'&&/^[a-z0-9_]{2,40}$/.test(id);
const wavOK=x=>typeof x==='string'&&x.length>=5940&&x.length<=705660&&/^UklGR[A-Za-z0-9+/]+={0,2}$/.test(x);
export function attachCarAudio(client,w=window,d=document){
 let who=null,scope=0;
 const cache=new Map(),reads=new Map(),writes=new Set(),retry=new Map();
 const identity=()=>w.r7vikBankAdminAccount?.()??null;
 const now=()=>Date.now();
 function session(){
  const cur=identity();
  if(cur!==who){who=cur;++scope;cache.clear();reads.clear();writes.clear();retry.clear();}
  return who;
 }
 async function rpc(name,args={}){
  const c=new AbortController(),timer=w.setTimeout(()=>c.abort(),8000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(c.signal);
   if(error)throw error;
   return data;
  }finally{w.clearTimeout(timer);}
 }
 function store(id,asset){
  cache.delete(id);cache.set(id,{...asset,at:now()});
  while(cache.size>8)cache.delete(cache.keys().next().value);
 }
 const stateOK=(x,id)=>x?.id===id&&Number.isSafeInteger(x?.rev)&&x.rev>=0&&typeof x.custom==='boolean';
 function fetchSample(id,force=false){
  if(!session()||!idOK(id))return Promise.resolve(null);
  const old=cache.get(id),same=scope;
  if(writes.has(id))return Promise.resolve(old??null);
  if(reads.has(id))return reads.get(id);
  if(!force&&((old&&now()-old.at<15000)||(retry.get(id)??0)>now()))return Promise.resolve(old??null);
  const p=rpc('r7vik_car_engine_read',{p_id:id,p_known_rev:old?.rev??-1}).then(x=>{
   if(!session()||scope!==same||reads.get(id)!==p||writes.has(id)||!stateOK(x,id))return null;
   const url=x.custom?(wavOK(x.wav)?'data:audio/wav;base64,'+x.wav:x.rev===old?.rev?old.url:null):'';
   if(url===null)throw Error('Missing matching sound');
   store(id,{rev:x.rev,custom:x.custom,url});retry.delete(id);return cache.get(id);
  }).catch(()=>{
   if(session()&&same===scope&&reads.get(id)===p){retry.set(id,now()+5000);while(retry.size>12)retry.delete(retry.keys().next().value);}
   return null;
  }).finally(()=>{if(reads.get(id)===p)reads.delete(id);});
  reads.set(id,p);return p;
 }
 w.r7vikPrepareCarEngine=(id,force=false)=>fetchSample(id,force);
 w.r7vikCarEngineUrl=id=>session()?cache.get(id)?.url??'':'';
 // Existing playback can start as soon as the sample is warmed; a slow
 // connection never gates the countdown or the race.
 w.r7vikCarEngineForStart=async id=>{
  if(!session()||!idOK(id))return '';
  const old=cache.get(id);
  const job=fetchSample(id);
  if(old)return old.url;
  let timer;
  const sample=await Promise.race([job,new Promise(resolve=>{timer=w.setTimeout(()=>resolve(null),650);})]);
  w.clearTimeout(timer);return sample?.url??'';
 };
 const observe=()=>{const id=w.r7vikSelectedEngineCar?.();if(d.visibilityState==='visible'&&idOK(id))void fetchSample(id);};
 for(const e of ['online','focus','r7vik-design-refresh'])w.addEventListener(e,observe);
 w.setInterval(observe,15000);
 function add(host,tag,label){const el=d.createElement(tag);if(label)el.textContent=label;host.appendChild(el);return el;}
 async function mount(){
  const owner=session(),panel=d.getElementById('r7vik-v62-adm-cars'),dlg=d.getElementById('r7vikServerAdmin');
  if(!owner||!panel||!dlg?.open||d.getElementById('r7vikCarEngineEditor'))return;
  const list=d.getElementById('r7vik-v62-reference-adminCarsList');
  if(!list)return;
  const box=add(panel,'details');box.id='r7vikCarEngineEditor';list.after(box);
  box.style.cssText='padding:8px;margin:6px 0 10px;border:1px solid var(--border);border-radius:8px;';
  const title=add(box,'summary','🏎️ Звук двигателя автомобиля');
  title.style.cssText='font-size:13px;font-weight:800;color:var(--nitro);';
  const form=add(box,'div');form.className='form-group';
  const select=add(add(form,'label','Машина '),'select');select.setAttribute('aria-label','Машина для звука двигателя');
  const media=add(form,'div');media.className='sprite-admin-row';
  const picker=add(media,'label','🎵 Загрузить сэмпл мотора');picker.className='file-upload-label';
  const file=add(picker,'input');file.type='file';file.accept='audio/*,.wav,.mp3,.ogg';file.setAttribute('aria-label','Файл звука двигателя');
  const button=(label,style)=>{const b=add(media,'button',label);b.type='button';b.className='btn btn-sm btn-'+style;return b;};
  const preview=button('▶ Тест','secondary'), save=button('Сохранить звук','green'), clear=button('Вернуть общий звук','danger');
  save.dataset.r7vikSharedSave='Звук двигателя';
  const status=add(box,'p','');status.setAttribute('role','status');
  add(box,'p','Сэмпл до 12 секунд. Сброс вернёт исходный звук машины или общий, если исходного нет.').style.cssText='font-size:11px;color:var(--muted);';
  const still=()=>identity()===owner&&dlg.open&&box.isConnected;
  let ready=false,busy=false,serial=0,draft=null,current=null,init=null;
  function paint(){
   select.disabled=!ready||busy;file.disabled=preview.disabled=!ready||busy||!current;
   save.disabled=!ready||busy||!current||!draft;
   clear.disabled=!ready||busy||!current?.custom;
  }
  async function load(){
   const my=++serial,id=select.value;
   draft=null;current=null;paint();
   const asset=await fetchSample(id,true);
   if(!still()||my!==serial)return;
   current=asset;status.textContent=asset?(asset.custom?'Индивидуальный звук сохранён.':'Используется исходный или общий звук.'):'Не удалось загрузить звук. Выбери машину заново.';
   paint();
  }
  async function start(){
   if(init)return init;
   init=(async()=>{
    try{
     if(await rpc('r7vik_is_admin')!==true||!still())return;
     const ids=await rpc('r7vik_car_mask_options');
     if(!still()||!Array.isArray(ids)||ids.length>300)return;
     select.replaceChildren();
     for(const id of ids)if(idOK(id)){
      const car=w.r7vikCarWheelInfo?.(id);
      if(car)add(select,'option',car.name).value=id;
     }
     if(!select.value)throw Error();
     ready=true;await load();
    }catch{if(still())status.textContent='Не удалось загрузить список машин.';}
   })();
   return init;
  }
  box.addEventListener('toggle',()=>{if(box.open&&still())void start();});
  select.addEventListener('change',()=>void load());
  preview.addEventListener('click',()=>{if(still()&&current)w.r7vikPreviewCarEngine?.(select.value);});
  file.addEventListener('change',async()=>{
   const f=file.files?.[0];file.value='';if(!f||!current||busy||!still())return;
   const id=select.value;busy=true;draft=null;paint();
   try{
    const wav=await pack(f,'engine',w);
    if(still()&&id===select.value){draft=wav;status.textContent='Файл готов. Нажми «Сохранить звук».';}
   }catch(e){if(still())status.textContent=e.message;}
   finally{busy=false;if(still())paint();}
  });
  async function commit(reset){
   if(!still()||busy||!current||(!reset&&!draft))return;
   const id=select.value, rev=current.rev,same=scope, wav=reset?null:draft;
   busy=true;writes.add(id);reads.delete(id);paint();status.textContent='Сохраняем…';
   try{
    const x=await rpc('r7vik_car_engine_write',{p_id:id,p_revision:rev,p_wav:wav});
    if(!session()||scope!==same)return;
    if(x?.result==='conflict'){
     writes.delete(id);await load();if(still())status.textContent='Звук уже изменили. Проверь актуальный файл.';return;
    }
    if(!stateOK(x,id)||!['saved','unchanged'].includes(x?.result)||x.custom!==Boolean(wav))throw Error();
    const asset={rev:x.rev,custom:x.custom,url:wav?'data:audio/wav;base64,'+wav:''};
    store(id,asset);current=asset;draft=null;
    if(still())status.textContent=reset?'Исходный звук восстановлен.':'Звук сохранён для игроков.';
   }catch{if(still())status.textContent='Сервер не подтвердил сохранение.';}
   finally{if(same===scope)writes.delete(id);busy=false;if(still())paint();}
  }
  save.addEventListener('click',()=>void commit(false));clear.addEventListener('click',()=>void commit(true));
  paint();
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount,fetchSample};
}
