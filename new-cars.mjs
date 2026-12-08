import {packV62Body} from './car-bodies.mjs?v=1-wheel-layout-2-add-cars-v62';
import {encodeCarMask} from './car-masks.mjs?v=1-bodies-1-add-cars-v62';
import {encodeWheelPng} from './wheel-png.mjs?v=1';
import {geometryFromMounts} from './car-wheels.mjs?v=1-add-cars-v62';

const modelID=/^(?:car|auc)_[a-f0-9]{32}$/;
const clean=(x,n)=>typeof x==='string'&&x.trim()===x&&[...x].length>=1&&[...x].length<=n&&!/[\x00-\x1f\x7f<>&"'\x60]/u.test(x);
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
export function getCreatedCars(offers){
 const models=new Map();
 for(const row of offers){
  const m=row?.model;if(!m)continue;
  const id=row.car_id;
  if(!modelID.test(id)||models.has(id)||!['auction','dealer'].includes(row.section)||
   !clean(m.name,70)||!clean(m.brand,32)||!['D','C','B','A','S','X'].includes(m.cls)||
   !int(m.hp,50,2500)||!Number.isFinite(m.radius)||m.radius<10||m.radius>28||
   !int(row.price,1,1e9)||!int(row.respect_required,0,1e9)||
   !(row.section==='dealer'?row.currency==='cash':['gold','vip'].includes(row.currency)))throw Error('Не удалось проверить новые машины.');
  models.set(id,{id,brand:m.brand,name:m.name,cls:m.cls,basePower:m.hp,baseWeight:1550,baseGrip:78,
    price:row.price,reqRep:row.respect_required,currency:row.currency,color:'#00e5ff',rimId:'stock',
    spriteUrl:'',flipSprite:false,exactWheelAnchors:true,rearWheelX:-48,frontWheelX:50,wheelY:-7,
    rearWheelY:-7,frontWheelY:-7,wheelRadius:m.radius});
 }
 return models;
}
async function maskRaster(file,w,d){
 if(file.size<33||file.size>4000000)throw Error('Нужна маска PNG 800 × 284 до 4 МБ.');
 const header=new Uint8Array(await file.slice(0,24).arrayBuffer());
 const view=new DataView(header.buffer);
 if(header.length!==24||[137,80,78,71,13,10,26,10].some((v,i)=>header[i]!==v)||
    view.getUint32(12)!==0x49484452||view.getUint32(16)!==800||view.getUint32(20)!==284)throw Error('Маска должна быть PNG 800 × 284.');
 const url=w.URL.createObjectURL(file);
 try{
  const img=await new Promise((ok,no)=>{
   const im=new w.Image(),ref=w.setTimeout(()=>no(Error('Маска не открылась.')),5000);
   im.onload=()=>{w.clearTimeout(ref);ok(im);};im.onerror=()=>{w.clearTimeout(ref);no(Error('Маска не открылась.'));};
   im.src=url;
  });
  if(img.naturalWidth!==800||img.naturalHeight!==284)throw Error('Маска должна быть PNG 800 × 284.');
  const c=d.createElement('canvas');c.width=800;c.height=284;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
  const rgba=ctx.getImageData(0,0,800,284).data,pix=new Uint8ClampedArray(800*284);
  for(let i=0;i<pix.length;i++){
   const j=i*4;
   pix[i]=rgba[j]*rgba[j+3]/255;
  }
  return encodeCarMask(pix,800,284);
 }finally{w.URL.revokeObjectURL(url);}
}

export function attachNewCars(client,w=window,d=document,packBody=packV62Body,packWheel=encodeWheelPng,packMask=maskRaster){
 const owner=()=>w.r7vikArenaAccount?.()??null;
 const request=async(name,args={})=>{
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),12000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }catch{throw Error('Сервер не подтвердил добавление. Проверь данные и повтори без изменений: дубля не будет.');}
  finally{w.clearTimeout(timer);}
 };
 w.r7vikParseCreatedCars=getCreatedCars;
 w.r7vikFetchCreatedCars=async()=>{
  const rows=await request('r7vik_car_catalog_read');
  if(!Array.isArray(rows)||rows.filter(row=>!row.spec_only).length>299)throw Error('Каталог машин не загрузился. Повтори вход.');
  return getCreatedCars(rows);
 };
 const field=name=>d.getElementById('r7vik-v62-reference-newCar'+name);
 let busy=false,last=null;
 async function mount(){
  const actor=owner(),panel=d.getElementById('r7vik-v62-adm-cars');
  if(!actor||!panel)return;
  const button=[...panel.querySelectorAll('button')].find(x=>x.textContent.trim().endsWith('Добавить машину'));
  const keys=['Dest','Brand','Name','Class','Power','Currency','Price','ReqRep','RimId','WheelRadius','SpriteUrl','BodyFile','WheelFile','MaskFile','MountFile'];
  const f=Object.fromEntries(keys.map(k=>[k,field(k)]));
  if(!button||keys.some(k=>!f[k]))return;
  const still=()=>owner()===actor&&button.isConnected;
  if(button.dataset.r7vikCarCreate===actor)return;
  button.dataset.r7vikCarCreate=actor;
  const controls=[button,...Object.values(f)];
  try{
   if(await request('r7vik_is_admin')!==true||!still())return;
   const rims=await request('r7vik_car_wheel_rims');
   if(!still()||!Array.isArray(rims))return;
   const option=(id,label)=>{const node=d.createElement('option');node.value=id;node.textContent=label;return node;};
   f.RimId.replaceChildren(option('stock','Стоковые диски'));
   for(const rim of w.r7vikWheelRimOptions?.()??[])if(rim.id!=='stock'&&rims.includes(rim.id))f.RimId.appendChild(option(rim.id,rim.name));
   for(const el of controls){el.disabled=false;el.removeAttribute('title');}
  }catch{if(still())delete button.dataset.r7vikCarCreate;return;}
  button.onclick=async()=>{
   if(!still()||busy)return;
   const val=k=>f[k].value.trim(),file=k=>f[k].files?.[0]??null;
   const rawName=val('Name'),br=val('Brand'),dst=val('Dest'),picked=val('Currency');
   const name=br&&!rawName.toLowerCase().startsWith(br.toLowerCase())?br+' '+rawName:rawName;
   const payload={section:dst,currency:dst==='auction'?(picked==='vip'?'vip':'gold'):'cash',brand:br||rawName.split(' ')[0],
     name,cls:val('Class'),power:Math.max(50,Number(val('Power'))||300),respect:Math.max(0,Number(val('ReqRep'))||0),
     radius:Math.min(28,Math.max(10,Number(val('WheelRadius'))||15)),rim:val('RimId')||'stock',geometry:null,body:null,mask:null,wheel:null};
   payload.radius=+payload.radius.toFixed(3);
   payload.price=dst==='auction'&&picked==='cash'?80:Math.max(1,Number(val('Price'))||({gold:80,vip:8,cash:15000}[payload.currency]));
   if(!clean(rawName,70)||!clean(name,70)||!clean(payload.brand,32)||!int(payload.price,1,1e9)||
     !int(payload.respect,0,1e9)||!int(payload.power,50,2500)){
    w.showToast?.('Проверь название, марку, цену, респект и мощность.');return;
   }
   busy=true;for(const el of controls)el.disabled=true;
   try{
    let body=file('BodyFile');
    if(!body&&val('SpriteUrl')){
     const url=new URL(val('SpriteUrl'),d.baseURI),base=new URL('.',d.baseURI);
     if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname)||!url.pathname.toLowerCase().endsWith('.png')||url.search||url.hash||url.username||url.password)
      throw Error('Укажи путь к PNG внутри игры или загрузи файл кузова.');
     const res=await w.fetch(url,{redirect:'error',signal:AbortSignal.timeout(6000)});
     if(!res.ok||Number(res.headers.get('content-length'))>4e6)throw Error('Не удалось открыть PNG по этому пути.');
     body=await res.blob();
    }
    const mask=file('MaskFile'),wheel=file('WheelFile'),mounts=file('MountFile');
    if(!body&&(mask||mounts))throw Error('Для маски и креплений сначала загрузи кузов 800 × 284.');
    if(body)payload.body=(await packBody(body,w,d)).split(',')[1];
    if(mask)payload.mask=await packMask(mask,w,d);
    if(wheel){payload.wheel=(await packWheel(wheel,w,d)).png;payload.rim='stock';}
    if(mounts){
     if(mounts.size>20000)throw Error('Нужен JSON креплений до 20 КБ.');
     let data;
     try{data=JSON.parse((await mounts.text()).replace(/^\uFEFF/,''));}catch{throw Error('Неверный JSON креплений.');}
     payload.geometry=geometryFromMounts(data,{w:800,h:284},payload.radius);
     payload.radius=payload.geometry.wheelRadius;
    }
    if(!still())return;
    const hash=await w.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload)));
    const fingerprint=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
    const key='7vik-car-create:'+actor;
    let prev=last?.key===key?last:null;
    try{prev=prev??JSON.parse(w.sessionStorage.getItem(key)??'null');}catch{}
    const nonce=prev?.fingerprint===fingerprint?prev.nonce:w.crypto.randomUUID();
    last={key,fingerprint,nonce};try{w.sessionStorage.setItem(key,JSON.stringify(last));}catch{}
    if(!still())return;
    const r=await request('r7vik_owner_car_create',{p_nonce:nonce,p_data:payload});
    if(!still())return;
    if(r?.result==='limit')throw Error('Достигнут лимит машин в каталоге.');
    if(r?.result!=='saved'||!modelID.test(r.id))throw Error('Машину не удалось добавить.');
    last=null;try{w.sessionStorage.removeItem(key);}catch{}
    for(const k of ['Name','SpriteUrl','BodyFile','WheelFile','MaskFile','MountFile'])f[k].value='';
    const visible=await w.r7vikRefreshCatalog?.();
    if(still()){
     w.dispatchEvent(new w.Event('r7vik-design-refresh'));
     w.dispatchEvent(new w.Event('r7vik-car-created'));
     w.showToast?.((dst==='auction'?'Машина добавлена на аукцион.':'Машина добавлена в автосалон.')+(visible?'':' Каталог обновится при восстановлении связи.'));
    }
   }catch(e){if(still())w.showToast?.(e.message||'Не удалось сохранить машину.');}
   finally{busy=false;if(still())for(const el of controls)el.disabled=false;}
  };
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount};
}
