import {decodeWheelPng,encodeWheelPng} from './wheel-png.mjs?v=1';
export const fields=Object.freeze({
 rearWheelX:['Зад. X',-140,140],rearWheelY:['Зад. Y',-100,20],
 frontWheelX:['Пер. X',-140,140],frontWheelY:['Пер. Y',-100,20],
 wheelRadius:['Колёса (R)',10,28]
});
const ID=/^[a-z0-9_]{2,40}$/;
const RIM=/^[a-z0-9_]{2,64}$/;
const round=n=>+n.toFixed(3);
export function wheelGeometryValid(g){
 return !!g&&typeof g==='object'&&Object.keys(g).length===5&&Object.entries(fields).every(([key,[,lo,hi]])=>
  Object.hasOwn(g,key)&&Number.isFinite(g[key])&&g[key]>=lo&&g[key]<=hi&&round(g[key])===g[key])&&
  Math.abs(g.frontWheelX-g.rearWheelX)>=10;
}
export function geometryFromMounts(json,{w,h,scale=1,flip=false},baseRadius){
 const dim=json?.body_canvas_px;
 if(!Array.isArray(dim)||dim.length!==2||dim[0]!==w||dim[1]!==h||
  !((w===800&&h===284)||(w===620&&h===220)))throw Error('Размер кузова и JSON креплений не совпадает.');
 const rear=json?.axle_hubs_px?.rear,front=json?.axle_hubs_px?.front;
 const inside=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<w&&p[1]>=0&&p[1]<h;
 if(!inside(rear)||!inside(front)||rear[0]>=front[0])throw Error('Укажите rear слева от front внутри холста.');
 const x=p=>round((flip?-1:1)*scale*(-99+p[0]*198/w)),y=p=>round(scale*(-71+p[1]*70.3/h));
 const px=json.mounted_wheel_sprite_size_px;
 if(px!==undefined&&(!Number.isFinite(px)||px<=0||px>h))throw Error('Недопустимый диаметр колеса в JSON.');
 const g={rearWheelX:x(rear),rearWheelY:y(rear),frontWheelX:x(front),frontWheelY:y(front),
  wheelRadius:px===undefined?baseRadius:round(scale*px*99/w)};
 if(!wheelGeometryValid(g))throw Error('Крепления или радиус вне допустимых границ игры.');
 return g;
}
export function attachV62Wheels(client,w=window,d=document){
 const identity=()=>w.r7vikBankAdminAccount?.()??null;
 const rows=new Map(),assets=new Map(),loading=new Map(),retry=new Map();
 let who=null,epoch=0,assetScope=0,job=null;
 const notify=()=>w.r7vikRefreshMaskVisuals?.();
 function check(){
  const next=identity();
  if(next!==who){who=next;++epoch;++assetScope;job=null;assets.clear();loading.clear();retry.clear();if(rows.size){rows.clear();notify();}}
  return who;
 }
 async function rpc(name,args={}){
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw Error('Сервер не подтвердил действие.');
   return data;
  }finally{w.clearTimeout(timer);}
 }
 function sync(){
  if(!check())return Promise.resolve(false);
  if(job)return job;
  const stamp=epoch;
  const p=rpc('r7vik_car_wheel_read').then(list=>{
   if(!check()||stamp!==epoch||!Array.isArray(list)||list.length>300)return false;
   if(list.some(x=>typeof x?.id!=='string'||!ID.test(x.id)||!Number.isSafeInteger(x?.rev)||x.rev<1||!Number.isSafeInteger(x.bodyRev)||x.bodyRev<0||
     !Number.isSafeInteger(x.assetRev)||x.assetRev<0||x.assetRev>x.rev||!(x.geometry===null||wheelGeometryValid(x.geometry))||!(x.rim===null||typeof x.rim==='string'&&RIM.test(x.rim))))return false;
   const fingerprint=JSON.stringify([...rows.values()]);
   rows.clear();
   for(const row of list)rows.set(row.id,row);
   for(const [id,a] of assets)if(rows.get(id)?.assetRev!==a.rev)assets.delete(id);
   if(JSON.stringify([...rows.values()])!==fingerprint)notify();
   return true;
  }).catch(()=>false).finally(()=>{if(job===p)job=null;});
  job=p;
  return p;
 }
 function loadWheel(id){
  const revision=rows.get(id)?.assetRev,scope=assetScope;
  if(!revision||!who)return null;
  const cached=assets.get(id);
  if(cached?.rev===revision)return cached;
  const key=id+':'+revision;
  if(loading.size>=4||loading.has(key)||(retry.get(key)??0)>Date.now())return null;
  const task=(async()=>{
   try{
    const x=await rpc('r7vik_car_wheel_png',{p_id:id,p_asset_rev:revision});
    if(!check()||scope!==assetScope||rows.get(id)?.assetRev!==revision||x?.id!==id||x.assetRev!==revision)return;
    const image=await decodeWheelPng(x.png,w);
    if(!check()||scope!==assetScope||rows.get(id)?.assetRev!==revision)return;
    assets.set(id,{...image,rev:revision});
    while(assets.size>20)assets.delete(assets.keys().next().value);
    notify();w.dispatchEvent?.(new Event('r7vik-wheel-image'));
   }catch{
    if(check()&&scope===assetScope&&rows.get(id)?.assetRev===revision){
     retry.set(key,Date.now()+15000);while(retry.size>300)retry.delete(retry.keys().next().value);
    }
   }finally{if(loading.get(key)===task)loading.delete(key);}
  })();
  loading.set(key,task);
  return null;
 }
 w.r7vikSharedWheelLayout=id=>{
  if(!check())return null;
  const row=rows.get(id);if(!row)return null;
  const current=w.r7vikWheelBodyHead?.(id);
  const image=row.rim==='stock'?loadWheel(id):null;
  if(current?.revision===row.bodyRev&&(!current.custom||w.r7vikSharedCarBody?.(id)?.rev===current.revision))return {...row,image};
  return row.rim?{geometry:null,rim:row.rim,image}:null;
 };
 function add(host,tag,text){const e=d.createElement(tag);if(text)e.textContent=text;host.appendChild(e);return e;}
 function button(host,text,action){
  const e=add(host,'button',text);e.className='btn btn-sm btn-secondary';e.type='button';e.addEventListener('click',action);return e;
 }
 async function mount(){
  const slot=d.getElementById('r7vikAdminSlot-cars'),dlg=d.getElementById('r7vikServerAdmin'),owner=check();
  if(!slot||!dlg?.open||!owner||d.getElementById('r7vikCarWheelEditor'))return;
  const host=add(slot,'details');host.id='r7vikCarWheelEditor';
  // The original catalog has a 240px scroller; keep the taller editor beside it.
  const list=slot.parentElement;
  if(list?.hasAttribute('data-v62-admin-anchor'))list.after(host);
  host.style.cssText='padding:8px;margin:6px 0 10px;border:1px solid var(--border);border-radius:8px';
  const heading=add(host,'summary','🛞 Колёса и крепления');
  heading.style.cssText='font-size:13px;font-weight:800;color:var(--nitro);margin-bottom:6px';
  const intro=add(host,'p','Задай центр каждой оси. Диски, установленные игроком, не заменяются.');
  intro.style.cssText='font-size:11px;color:var(--muted);margin:4px 0 8px';
  const group=(title,tag)=>{const row=add(host,'div');row.className='form-group';return add(add(row,'label',title),tag);};
  const chooser=group('Машина ','select');
  const canvas=add(host,'canvas');canvas.width=360;canvas.height=132;canvas.style.cssText='max-width:100%;height:auto;';
  const grid=add(host,'div');grid.className='admin-grid-2';
  const inputs={};
  for(const [key,[label,min,max]] of Object.entries(fields)){
   const wrap=add(grid,'div');wrap.className='form-group';
   const elm=add(add(wrap,'label',label),'input');elm.type='number';elm.min=String(min);elm.max=String(max);elm.step='0.001';
   inputs[key]=elm;
  }
  const rim=group('🛞 Диски (заводской вид) ','select');
  const json=group('📍 JSON креплений ','input');json.type='file';json.accept='.json,application/json';
  const status=add(host,'p','Проверяем доступ…');status.setAttribute('role','status');status.style.cssText='font-size:11px;color:var(--muted);margin:6px 0';
  const save=button(host,'Сохранить для игроков',()=>void submit(false));
  save.dataset.r7vikSharedSave='Колёса и крепления автомобиля';
  const reset=button(host,'Вернуть штатные колёса',()=>void submit(true));
  const media=add(host,'div');media.className='sprite-admin-row';
  const pngFile=add(add(media,'label','🛞 Колесо 180×180 '),'input');pngFile.type='file';pngFile.accept='image/png';
  const remove=button(media,'Убрать PNG',()=>{
   if(!still()||busy||!selected)return;
   pngAction='clear';pngDraft=null;draw();status.textContent='PNG будет удалён после сохранения.';
  });
  const controls=[...Object.values(inputs),rim,json,save,reset,pngFile,remove];
  let selected=null,ready=false,busy=false,dirty=false,serial=0,pngAction='keep',pngDraft=null;
  const still=()=>identity()===owner&&dlg.open&&host.isConnected;
  const block=(locked)=>{for(const c of controls)c.disabled=locked;};
  const get=()=>Object.fromEntries(Object.entries(inputs).map(([k,x])=>[k,x.value===''?NaN:Number(x.value)]));
  const draw=()=>{
   if(!selected)return;
   const g=get();
   const image=rim.value==='stock'?(pngAction==='replace'?pngDraft?.image:pngAction==='keep'?loadWheel(selected.id):null):null;
   w.r7vikPreviewWheelLayout?.(selected.id,{geometry:wheelGeometryValid(g)?g:null,rim:rim.value||null,image},canvas);
  };
  function show(x){
   const use=x?.geometry??selected.info.geometry;
   for(const [k,e] of Object.entries(inputs))e.value=String(round(use[k]));
   rim.value=x?.rim??'';dirty=false;pngDraft=null;pngAction='keep';draw();
  }
  async function select(){
   const stamp=++serial,id=chooser.value;selected=null;block(true);
   try{
    await w.r7vikPrepareCarBody?.(id);
    const head=w.r7vikWheelBodyHead?.(id),info=w.r7vikCarWheelInfo?.(id);
    if(!head||!info||!w.r7vikCarMaskDimensions)throw Error('Кузов или его версия недоступны.');
    const dimensions=await w.r7vikCarMaskDimensions(id);
    if(!still()||serial!==stamp||w.r7vikWheelBodyHead?.(id)?.revision!==head.revision)return;
    const row=rows.get(id);
    selected={id,bodyRev:head.revision,revision:row?.rev??0,info,dimensions};
    show(row?.bodyRev===head.revision?row:row?{...row,geometry:null}:null);
    status.textContent='Положение осей и диск можно проверить на машине до сохранения.';
    block(false);
   }catch(e){if(still()&&serial===stamp)status.textContent=e.message;}
  }
  async function submit(restore){
   if(!still()||busy||!selected||!ready)return;
   const source=selected,g=get();
   if(!restore&&dirty&&!wheelGeometryValid(g)){status.textContent='Проверьте координаты и радиус 10–28. Центры осей должны быть раздельны.';return;}
   if(!restore&&pngAction==='replace'&&rim.value!=='stock'){status.textContent='Свой PNG доступен только на заводском диске. Выберите его перед сохранением.';return;}
   if(w.r7vikWheelBodyHead?.(source.id)?.revision!==source.bodyRev){status.textContent='Кузов изменился. Откройте машину снова.';return;}
   const prior=rows.get(source.id);
   const action=restore?'clear':pngAction,draft=pngDraft;
   busy=true;chooser.disabled=true;block(true);
   try{
    const reply=await rpc('r7vik_car_wheel_write',{p_id:source.id,p_revision:source.revision,p_body_rev:source.bodyRev,
     p_geometry:restore?null:dirty?g:prior?.bodyRev===source.bodyRev?prior.geometry:null,p_rim:restore?null:rim.value||null,
     p_png_action:action,p_png:action==='replace'?draft.png:null});
    if(!still())return;
    if(reply?.saved!==true||reply.revision!==source.revision+1||!Number.isSafeInteger(reply.assetRev)||reply.assetRev<0||reply.assetRev>reply.revision){
     await sync();await select();if(still())status.textContent='Данные изменились. Проверьте текущие колёса и повторите.';
     return;
    }
    const value={id:source.id,rev:reply.revision,bodyRev:source.bodyRev,assetRev:reply.assetRev,
      geometry:restore?null:dirty?g:prior?.bodyRev===source.bodyRev?prior.geometry:null,rim:restore?null:rim.value||null};
    ++epoch;job=null;rows.set(source.id,value);
    if(action==='replace'&&value.assetRev)assets.set(source.id,{...draft.image,rev:value.assetRev});
    if(action==='clear')assets.delete(source.id);
    source.revision=value.rev;notify();show(value);
    status.textContent=restore?'Штатный вид восстановлен для игроков.':'Колёса сохранены на сервере.';
   }catch(e){if(still())status.textContent=e.message;}
   finally{busy=false;if(still()){chooser.disabled=false;block(!selected);}}
  }
  for(const e of Object.values(inputs))e.addEventListener('input',()=>{dirty=true;draw();});
  rim.addEventListener('change',draw);
  chooser.addEventListener('change',()=>void select());
  json.addEventListener('change',async()=>{
   const source=selected,file=json.files?.[0];json.value='';
   if(!file||!source||!still()||busy)return;
   try{
    if(file.size>20000)throw Error('Нужен JSON креплений до 20 КБ.');
    const g=geometryFromMounts(JSON.parse((await file.text()).replace(/^\uFEFF/,'')),
      {...source.dimensions,scale:source.info.scale,flip:source.info.flip},get().wheelRadius);
    if(!still()||source!==selected||busy)return;
    for(const [k,e] of Object.entries(inputs))e.value=String(g[k]);
    dirty=true;draw();status.textContent='Крепления загружены. Проверьте и сохраните.';
   }catch(e){if(still()&&source===selected)status.textContent=e.message;}
  });
  const redraw=()=>{if(!still()){w.removeEventListener?.('r7vik-wheel-image',redraw);return;}draw();};
  w.addEventListener('r7vik-wheel-image',redraw);
  pngFile.addEventListener('change',async()=>{
   const source=selected,file=pngFile.files?.[0];pngFile.value='';
   if(!file||!source||!still()||busy)return;
   busy=true;chooser.disabled=true;block(true);
   try{
    const draft=await encodeWheelPng(file,w,d);
    if(!still()||selected!==source)return;
    pngDraft=draft;pngAction='replace';rim.value='stock';draw();
    status.textContent='PNG готов для штатного диска. Проверьте и сохраните.';
   }catch(e){if(still()&&selected===source)status.textContent=e.message;}
   finally{busy=false;if(still()){chooser.disabled=false;block(!selected);}}
  });
  block(true);chooser.disabled=true;
  try{
   const [ids,rims,ok]=await Promise.all([rpc('r7vik_car_mask_options'),rpc('r7vik_car_wheel_rims'),sync()]);
   if(!still()||!ok||!Array.isArray(ids)||ids.length>300||!Array.isArray(rims)||rims.length>300)throw Error('Не удалось загрузить колёса с сервера.');
   add(rim,'option','Исходный диск машины').value='';
   add(rim,'option','Заводские 5 спиц / штатный спрайт').value='stock';
   for(const entry of w.r7vikWheelRimOptions?.()??[]){
    if(entry.id!=='stock'&&rims.includes(entry.id))add(rim,'option',entry.name).value=entry.id;
   }
   for(const id of ids){const info=ID.test(id)&&w.r7vikCarWheelInfo?.(id);if(info)add(chooser,'option',info.name).value=id;}
   if(!chooser.value)throw Error('В списке нет доступных машин.');
   ready=true;chooser.disabled=false;await select();
  }catch(e){if(still())status.textContent=e.message;}
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 w.addEventListener('r7vik-car-created',()=>void mount());
 w.addEventListener('r7vik-design-refresh',()=>void sync());
 w.addEventListener('online',()=>void sync());
 w.setInterval(()=>{if(d.visibilityState==='visible')void sync();},15000);
 return {sync,mount,get:w.r7vikSharedWheelLayout};
}
