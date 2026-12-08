const ID=/^[a-z0-9_]{2,40}$/;
const SIG=[137,80,78,71,13,10,26,10];
const W=800,H=284,MAX=1_000_000;
const bytesAt=(b,p,x)=>x.every((n,i)=>b[p+i]===n);
const tag=(b,p)=>String.fromCharCode(...b.subarray(p,p+4));

export function verifyUploadHeader(bytes){
 const b=new Uint8Array(bytes),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length<33||b.length>4_000_000)throw Error('Размер файла должен быть до 4 МБ.');
 let mime='';
 if(bytesAt(b,0,SIG)&&dv.getUint32(8)===13&&tag(b,12)==='IHDR'&&dv.getUint32(16)===W&&dv.getUint32(20)===H)mime='image/png';
 if(tag(b,0)==='RIFF'&&tag(b,8)==='WEBP'&&dv.getUint32(4,true)===b.length-8){
   if(tag(b,12)==='VP8X'&&dv.getUint32(16,true)===10&&!(b[20]&2)){
      const uint24=p=>b[p]+(b[p+1]<<8)+(b[p+2]<<16);
      if(uint24(24)===W-1&&uint24(27)===H-1)mime='image/webp';
   }
   if(tag(b,12)==='VP8L'&&b[20]===47){
      const size=dv.getUint32(21,true);
      if((size&16383)===W-1&&((size>>>14)&16383)===H-1)mime='image/webp';
   }
 }
 if(!mime)throw Error('Нужен статичный PNG или WebP 800 × 284 с прозрачным фоном.');
 return mime;
}
export function normalizePng(b){
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(verifyUploadHeader(b)!=='image/png'||!bytesAt(b,24,[8,6,0,0,0]))throw Error('Не удалось создать PNG с прозрачностью.');
 const parts=[b.subarray(0,33)];let i=33,seen=0,total=33;
 while(i+12<=b.length){
  const n=dv.getUint32(i),t=tag(b,i+4),end=i+n+12;
  if(end>b.length)break;
  if(t==='IEND'&&end===b.length&&n===0&&seen>0&&seen<=300&&total+12<=MAX){
    parts.push(b.subarray(i,end));const out=new Uint8Array(total+12);
    let at=0;for(const p of parts){out.set(p,at);at+=p.length;}
    return out;
  }
  if(t==='IDAT'&&n>0){parts.push(b.subarray(i,end));total+=end-i;seen++;}
  else if(!(b[i+4]&32)||['acTL','fdAT','fcTL'].includes(t))break;
  i=end;
 }
 throw Error('Некорректный или слишком большой PNG.');
}
function encode(b){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
async function openImage(src,w){
 return new Promise((ok,no)=>{
  const img=new w.Image();
  const t=w.setTimeout(()=>no(Error('Не удалось открыть изображение.')),5000);
  img.onerror=()=>{w.clearTimeout(t);no(Error('Не удалось открыть изображение.'));};
  img.onload=()=>{w.clearTimeout(t);if(img.naturalWidth===W&&img.naturalHeight===H)ok(img);else no(Error('Размер изображения изменился.'));};
  img.src=src;
 });
}
export async function packV62Body(file,w,d){
 if(!file||file.size>4_000_000)throw Error('Выбери PNG или WebP до 4 МБ.');
 const bytes=await file.arrayBuffer(),mime=verifyUploadHeader(bytes);
 const objectUrl=w.URL.createObjectURL(new Blob([bytes],{type:mime}));
 try{
  const img=await openImage(objectUrl,w),c=d.createElement('canvas');c.width=W;c.height=H;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
  const a=ctx.getImageData(0,0,W,H).data;
  let transparent=0,painted=0;
  for(let i=3;i<a.length;i+=4){if(a[i]===0)transparent++;if(a[i]>200)painted++;}
  if(transparent<W*H/100||painted<W*H/100)throw Error('У кузова должен быть прозрачный фон и видимый силуэт.');
  const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
  if(!blob)throw Error('Не удалось создать PNG.');
  return 'data:image/png;base64,'+encode(normalizePng(new Uint8Array(await blob.arrayBuffer())));
 }finally{w.URL.revokeObjectURL(objectUrl);}
}
export function attachV62Bodies(client,w=window,d=document){
 const account=()=>w.r7vikBankAdminAccount?.()||null;
 let who=null,scope=0,last=0,scan=null;
 const heads=new Map(),assets=new Map(),jobs=new Map(),retry=new Map();
 function reset(){
  const cur=account();
  if(cur!==who){who=cur;scope++;scan=null;last=0;heads.clear();assets.clear();jobs.clear();retry.clear();}
  return who;
 }
 async function rpc(name,args={}){
  const ac=new AbortController(),t=w.setTimeout(()=>ac.abort(),12000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw Error('Сервер не подтвердил запрос.');
   return data;
  }finally{w.clearTimeout(t);}
 }
 async function read(force=false){
  if(!reset())return false;
  const stamp=scope;
  if(scan)return scan;
  if(!force&&Date.now()-last<15000)return true;
  last=Date.now();
  const task=(async()=>{
   try{
    const rows=await rpc('r7vik_car_body_versions');
    if(!reset()||scope!==stamp||!Array.isArray(rows)||rows.length>300)return false;
    const updated=new Map();
    for(const r of rows)if(ID.test(r?.id)&&Number.isSafeInteger(r.rev)&&r.rev>0&&typeof r.custom==='boolean')updated.set(r.id,r);
    let changed=false;
    for(const [id,r] of updated)if(heads.get(id)?.rev!==r.rev){assets.delete(id);retry.delete(id);changed=true;}
    for(const id of heads.keys())if(!updated.has(id)){assets.delete(id);retry.delete(id);changed=true;}
    heads.clear();for(const [id,r] of updated)heads.set(id,r);
    if(changed)w.r7vikRefreshMaskVisuals?.();
    return true;
   }catch{return false;}
  })();
  scan=task;
  try{return await task;}finally{if(scan===task)scan=null;}
 }
 async function load(id){
  if(!reset())return null;
  const head=heads.get(id),stamp=scope;
  if(!head?.custom)return null;
  const old=assets.get(id);
  if(old?.rev===head.rev)return old;
  const j=id+':'+head.rev;
  if(jobs.has(j))return jobs.get(j);
  if(jobs.size>=4||(retry.get(id)||0)>Date.now())return null;
  const task=(async()=>{
   try{
    const r=await rpc('r7vik_car_body_get',{p_id:id,p_revision:head.rev});
    if(!reset()||scope!==stamp||heads.get(id)?.rev!==head.rev||r?.id!==id||r.rev!==head.rev)throw Error('Кузов обновился.');
    if(typeof r.png!=='string'||r.png.length>1333336||!/^[A-Za-z0-9+/]+={0,2}$/.test(r.png))throw Error('Некорректный кузов.');
    const src='data:image/png;base64,'+r.png,img=await openImage(src,w);
    if(!reset()||scope!==stamp||heads.get(id)?.rev!==head.rev)return null;
    const result={img,src,loaded:true,rev:head.rev,paintEditorSourceKey:'0:'+head.rev};
    assets.set(id,result);
    while(assets.size>24)assets.delete(assets.keys().next().value);
    w.r7vikRefreshMaskVisuals?.();
    return result;
   }catch{if(reset()&&scope===stamp)retry.set(id,Date.now()+15000);return null;}
  })();
  jobs.set(j,task);
  try{return await task;}finally{if(jobs.get(j)===task)jobs.delete(j);}
 }
 function get(id){
  if(!reset()||!heads.get(id)?.custom)return null;
  const v=assets.get(id);
  if(!v){void load(id);return null;}
  assets.delete(id);assets.set(id,v);return v;
 }
 async function prepare(id){
  if(!await read(true))throw Error('Список кузовов пока недоступен.');
  if(heads.get(id)?.custom&&!await load(id))throw Error('Новый кузов ещё загружается. Попробуй снова.');
 }
 async function panel(){
  const current=reset(),stamp=scope;
  const slot=d.getElementById('r7vikAdminSlot-cars'),dlg=d.getElementById('r7vikServerAdmin');
  if(!slot||!dlg?.open||!current)return;
  slot.querySelector('#r7vikCarBodyControls')?.remove();
  const put=(p,tag,text)=>{const a=d.createElement(tag);if(text)a.textContent=text;p.appendChild(a);return a;};
  const box=put(slot,'details');box.id='r7vikCarBodyControls';
  put(box,'summary','Замена изображения кузова');
  put(box,'p','PNG / WebP 800 × 284, прозрачный фон, кузов без колёс. Совмести арки или поправь оси через «Колёса и крепления» после замены кузова. Для нового кузова сделай отдельную маску.');
  const select=put(put(box,'label','Машина '),'select');
  const input=put(put(box,'label',' Файл '),'input');input.type='file';input.accept='image/png,image/webp';
  const preview=put(box,'img');preview.alt='Проверка расположения кузова';preview.style.cssText='max-width:100%;height:auto';preview.hidden=true;
  const hint=put(box,'p','Проверяем доступ…');hint.setAttribute('role','status');
  const save=put(box,'button','Опубликовать кузов'),restore=put(box,'button','Вернуть оригинальный кузов');
  for(const b of [save,restore]){b.type='button';b.className='btn btn-sm btn-secondary';b.disabled=true;}
  const alive=()=>reset()===current&&scope===stamp&&dlg.open&&box.isConnected;
  let ready=false,pending=false,draft=null;
  function refresh(){save.disabled=!ready||pending||!draft||!select.value;restore.disabled=!ready||pending||!heads.get(select.value)?.custom;}
  select.addEventListener('change',()=>{draft=null;preview.hidden=true;input.value='';hint.textContent='Выбери новый файл или верни оригинал.';refresh();});
  input.addEventListener('change',async()=>{
   if(!alive()||!ready||pending)return;
   const id=select.value;draft=null;preview.hidden=true;pending=true;refresh();
   try{
    const o=await packV62Body(input.files?.[0],w,d);
    if(alive()&&id===select.value){draft=o;preview.src=o;preview.hidden=false;hint.textContent='Проверь кузов перед публикацией.';}
   }catch(e){if(alive())hint.textContent=e.message;}finally{pending=false;refresh();}
  });
  async function submit(resetBody){
   if(!alive()||!ready||pending||!resetBody&&!draft)return;
   const id=select.value,rev=heads.get(id)?.rev??0,png=resetBody?null:draft.split(',')[1];
   if(!ID.test(id)||!w.confirm(resetBody?'Вернуть оригинальный кузов у всех игроков?':'Заменить кузов у всех игроков? Новый кузов не будет краситься, пока не настроена маска.'))return;
   pending=true;refresh();select.disabled=input.disabled=true;
   try{
    if(await rpc('r7vik_is_admin')!==true)throw Error('Доступ владельца не подтверждён.');
    if(!alive())return;
    const res=await rpc('r7vik_car_body_write',{p_id:id,p_revision:rev,p_png:png});
    const synced=await read(true);
    if(!alive())return;
    if(res?.saved!==true)throw Error('Кузов уже изменился в другом окне. Проверь его и повтори.');
    draft=null;input.value='';preview.hidden=true;
    if(!resetBody&&synced)await load(id);
    hint.textContent=!synced?'Сервер принял изменение, но список ещё не обновился.':resetBody?'Оригинал восстановлен.':'Кузов опубликован. Теперь можно настроить маску.';
    w.dispatchEvent(new Event('r7vik-design-refresh'));
   }catch(e){if(alive())hint.textContent=e.message;}finally{pending=false;select.disabled=input.disabled=false;refresh();}
  }
  save.addEventListener('click',()=>void submit(false));restore.addEventListener('click',()=>void submit(true));
  try{
   const [admin,ids,ok]=await Promise.all([rpc('r7vik_is_admin'),rpc('r7vik_car_mask_options'),read(true)]);
   if(!alive())return;
   if(admin!==true||!ok||!Array.isArray(ids)||ids.length>300)throw Error('Сервер не подтвердил доступ или список.');
   for(const id of ids){const info=ID.test(id)&&w.r7vikCarMaskInfo?.(id);if(info)put(select,'option',info.name).value=id;}
   ready=true;hint.textContent='Выбери машину и файл.';refresh();
  }catch(e){if(alive())hint.textContent=e.message;}
 }
 w.r7vikSharedCarBody=get;w.r7vikPrepareCarBody=prepare;
 w.r7vikWheelBodyHead=id=>{
  if(!reset())return null;
  const h=heads.get(id);return {revision:h?.rev??0,custom:h?.custom??false};
 };
 w.addEventListener('r7vik-admin-open',()=>void panel());
 w.addEventListener('r7vik-car-created',()=>void panel());
 w.addEventListener('r7vik-design-refresh',()=>void read(true));
 w.addEventListener('online',()=>void read(true));
 w.setInterval(()=>{if(d.visibilityState==='visible'&&account())void read();},15000);
 return {get,read,prepare};
}
