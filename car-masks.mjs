const ID=/^[a-z0-9_]{2,40}$/;
const KEY=/^\d{1,8}:\d{1,10}$/;
const shape=(w,h)=>w===800&&h===284||w===620&&h===220;
export function encodeCarMask(pixels,w,h){
 if(!shape(w,h)||!pixels||pixels.length!==w*h)throw Error('Размер маски не совпадает с кузовом.');
 let raw='';
 for(let i=0;i<pixels.length;i+=8192)raw+=String.fromCharCode(...pixels.subarray(i,i+8192));
 return btoa(raw);
}
export function decodeCarMask(data,d=document){
 const {w,h,pixels}=data;
 if(!shape(w,h)||typeof pixels!=='string'||pixels.length!==4*Math.ceil(w*h/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(pixels))throw Error('Сервер вернул неверную маску.');
 const raw=atob(pixels);
 if(raw.length!==w*h)throw Error('Сервер вернул неверный размер маски.');
 const c=d.createElement('canvas');c.width=w;c.height=h;c.naturalWidth=w;c.naturalHeight=h;
 const ctx=c.getContext('2d'),image=ctx.createImageData(w,h);
 for(let i=0;i<raw.length;i++){
  const n=raw.charCodeAt(i),j=i*4;
  image.data[j]=image.data[j+1]=image.data[j+2]=n;image.data[j+3]=255;
 }
 ctx.putImageData(image,0,0);
 return c;
}
export function attachV62Masks(client,w=window,d=document){
 const account=()=>w.r7vikBankAdminAccount?.()||null;
 let owner=null,voice=0,reading=null,lastRead=0,admission=0;
 const versions=new Map(),canvas=new Map(),queued=new Map(),retries=new Map();
 function reset(){
  const cur=account();
  if(cur!==owner){owner=cur;voice++;admission++;reading=null;lastRead=0;versions.clear();canvas.clear();queued.clear();retries.clear();}
  return owner;
 }
 async function rpc(name,args={}){
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw Error('Сервер не подтвердил запрос.');
   return data;
  }finally{w.clearTimeout(timer);}
 }
 async function read(force=false){
  const who=reset(),token=voice;
  if(!who)return false;
  if(reading)return reading;
  if(!force&&Date.now()-lastRead<15000)return true;
  lastRead=Date.now();
  const task=(async()=>{
   try{
    const rows=await rpc('r7vik_car_mask_versions');
    if(reset()!==who||voice!==token||!Array.isArray(rows)||rows.length>300)return false;
    let touched=false;
    const updated=new Map();
    for(const row of rows){
      if(!ID.test(row?.id)||!KEY.test(row?.key)||!Number.isSafeInteger(row?.rev)||row.rev<1||typeof row?.painted!=='boolean')continue;
      updated.set(row.id,row);
      if(versions.get(row.id)?.rev!==row.rev||versions.get(row.id)?.key!==row.key){canvas.delete(row.id);retries.delete(row.id);touched=true;}
    }
    for(const id of versions.keys())if(!updated.has(id)){canvas.delete(id);retries.delete(id);touched=true;}
    versions.clear();for(const [id,row] of updated)versions.set(id,row);
    if(touched)w.r7vikRefreshMaskVisuals?.();
    return true;
   }catch{return false;}
  })();
  reading=task;
  try{return await task;}finally{if(reading===task)reading=null;}
 }
 async function fetchMask(id,key,rev){
  const who=reset(),token=voice;
  if(!who)return null;
  const old=canvas.get(id);
  if(old?.key===key&&old.rev===rev)return old.img;
  const queueKey=id+':'+key+':'+rev;
  if(queued.has(queueKey))return queued.get(queueKey);
  if(queued.size>=6||(retries.get(id)||0)>Date.now())return null;
  const task=(async()=>{
    try{
     const row=await rpc('r7vik_car_mask_get',{p_id:id,p_key:key});
     if(reset()!==who||voice!==token||row?.id!==id||row.key!==key||row.rev!==rev||versions.get(id)?.rev!==rev||versions.get(id)?.key!==key)return null;
     const img=decodeCarMask(row,d);
     canvas.delete(id); canvas.set(id,{key,rev,img});
     while(canvas.size>18)canvas.delete(canvas.keys().next().value);
     w.r7vikRefreshMaskVisuals?.();
     return img;
    }catch{if(reset()===who&&voice===token)retries.set(id,Date.now()+15000);return null;}
  })();
  queued.set(queueKey,task);
  try{return await task;}finally{if(queued.get(queueKey)===task)queued.delete(queueKey);}
 }
 function get(car,entry){
  if(!reset()||!car||!entry?.src||!versions.size)return null;
  const row=versions.get(car.id);
  if(!row?.painted)return null;
  const key=entry.paintEditorSourceKey||=(w.r7vikCarMaskKey?.(entry.src)||'');
  if(row.key!==key)return null;
  const existing=canvas.get(car.id);
  if(existing?.key===key&&existing.rev===row.rev&&existing.img.width===entry.img?.naturalWidth&&existing.img.height===entry.img?.naturalHeight){
   return {img:existing.img,loaded:true};
  }
  if(!existing||existing.rev!==row.rev||existing.key!==key)void fetchMask(car.id,key,row.rev);
  return null;
 }
 function isOpen(){return !!d.getElementById('r7vikServerAdmin')?.open;}
 function owns(who,t){return !!who&&reset()===who&&admission===t&&isOpen();}
 async function panel(){
  const who=reset();
  if(!who||!isOpen())return;
  const slot=d.getElementById('r7vikAdminSlot-cars');
  if(!slot)return;
  const t=++admission;
  const put=(p,tag,text)=>{const a=d.createElement(tag);if(text)a.textContent=text;p.appendChild(a);return a;};
  slot.querySelector?.('#r7vikCarMaskControls')?.remove();
  const box=put(slot,'details');box.id='r7vikCarMaskControls';box.open=true;
  put(box,'summary','Редактор масок кузова · 1500%');
  put(box,'p','Маска применяется у игроков к этому кузову. Кузов и диски не меняются.');
  const msg=put(box,'p','Проверяем доступ…');msg.setAttribute('role','status');
  const label=put(box,'label','Машина '),select=put(label,'select');
  const button=(text,action)=>{const b=put(box,'button',text);b.type='button';b.className='btn btn-sm btn-secondary';b.addEventListener('click',action);b.disabled=true;return b;};
  function enable(){const open=owns(who,t)&&box.isConnected&&ID.test(select.value);edit.disabled=restore.disabled=!open;}
  async function chosen(){
   const id=select.value;
   if(!owns(who,t)||!ID.test(id)||!box.isConnected)return null;
   if(await rpc('r7vik_is_admin')!==true)throw Error('Доступ владельца не подтверждён.');
   if(!owns(who,t)||select.value!==id)return null;
   if(!await read(true))throw Error('Список масок пока недоступен.');
   if(!owns(who,t)||select.value!==id)return null;
   await w.r7vikPrepareCarBody?.(id);
   if(!owns(who,t)||select.value!==id)return null;
   const info=w.r7vikCarMaskInfo?.(id);
   if(!info||!KEY.test(info.key))throw Error('Кузов этой машины пока недоступен.');
   const v=versions.get(id);
   return {id,key:info.key,rev:v?.rev??0,row:v};
  }
  const edit=button('Открыть редактор',async()=>{
   edit.disabled=restore.disabled=true;
   try{
    const target=await chosen();if(!target)return;
    const img=target.row?.painted&&target.row.key===target.key?await fetchMask(target.id,target.key,target.rev):null;
    if(target.row?.painted&&target.row.key===target.key&&!img)throw Error('Не удалось загрузить текущую маску.');
    if(!owns(who,t))return;
    if(!await w.r7vikOpenVerifiedMask?.(target.id,{
     key:target.key,initial:img?.toDataURL('image/png')||'',
     canUse:()=>owns(who,t)&&box.isConnected,
     async save(pixels,width,height){
      if(!owns(who,t)||!box.isConnected||w.r7vikCarMaskInfo?.(target.id)?.key!==target.key)throw Error('Кузов или аккаунт изменился. Открой редактор заново.');
      const res=await rpc('r7vik_car_mask_write',{p_id:target.id,p_key:target.key,p_width:width,p_height:height,p_revision:target.rev,p_pixels:encodeCarMask(pixels,width,height)});
      if(res?.saved!==true)throw Error('Маска изменилась в другом окне. Скачай черновик PNG и открой редактор заново.');
      if(owns(who,t)){msg.textContent='Маска сохранена на сервере.';await read(true);}
      return true;
     }
    }))throw Error('Редактор не открылся.');
   }catch(e){if(owns(who,t))msg.textContent=e.message;}
   finally{enable();}
  });
  const restore=button('Сбросить опубликованную маску',async()=>{
   edit.disabled=restore.disabled=true;
   try{
    const target=await chosen();
    if(!target||!target.row?.painted){msg.textContent='Уже используется заводская маска.';return;}
    if(!w.confirm('Сбросить опубликованную маску у всех игроков?'))return;
    const sz=await w.r7vikCarMaskDimensions?.(target.id);
    if(!owns(who,t)||!shape(sz?.w,sz?.h))throw Error('Размер кузова не подтверждён.');
    const res=await rpc('r7vik_car_mask_write',{p_id:target.id,p_key:target.key,p_width:sz.w,p_height:sz.h,p_revision:target.rev,p_pixels:null});
    if(res?.saved!==true)throw Error('Другой сеанс изменил маску. Обнови панель.');
    if(owns(who,t)){msg.textContent='Опубликованная маска сброшена.';await read(true);}
   }catch(e){if(owns(who,t))msg.textContent=e.message;}
   finally{enable();}
  });
  select.addEventListener('change',enable);
  try{
    const ids=await rpc('r7vik_car_mask_options');
    if(!owns(who,t)||!box.isConnected)return;
    if(!Array.isArray(ids)||ids.length>300)throw Error('Сервер не подтвердил список машин.');
    for(const id of ids){
     if(!ID.test(id))continue;
     const info=w.r7vikCarMaskInfo?.(id);
     if(info)put(select,'option',info.name).value=id;
    }
    msg.textContent=select.value?'Выбери машину и открой редактор.':'Нет подходящих кузовов.';
    enable();
  }catch(e){if(owns(who,t))msg.textContent=e.message;}
 }
 d.getElementById('r7vikServerAdmin')?.addEventListener('close',()=>{admission++;w.r7vikCloseVerifiedMask?.();});
 w.r7vikSharedMask=get;
 w.addEventListener('r7vik-admin-open',()=>void panel());
 w.addEventListener('r7vik-car-created',()=>void panel());
 w.addEventListener('r7vik-design-refresh',()=>void read(true));
 w.addEventListener('online',()=>void read(true));
 w.setInterval(()=>{if(d.visibilityState==='visible'&&account())void read();},15000);
 return {get,read};
}
