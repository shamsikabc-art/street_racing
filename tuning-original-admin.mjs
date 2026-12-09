import {encodePartIcon} from './street-parts.mjs?v=1-parity-parts-1-arena-garage-1-admin-v51-extended';
const parts=['engine','turbo','transmission','weight','tires','nitro'];
const key=(kind,id)=>kind+':'+id;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const id=x=>typeof x==='string'&&/^[a-z0-9_]{2,64}$/.test(x);
const nameOk=s=>typeof s==='string'&&[...s].length>=1&&[...s].length<=48&&s.trim()===s&&!/[\x00-\x1f\x7f-\x9f<>&"'\x60\u202a-\u202e\u2066-\u2069]/u.test(s);
const hexOk=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
const urlOk=s=>typeof s==='string'&&(s===''||
 (s.length<=300&&/^(\.\/)?assets\/([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(png|webp|jpg|jpeg)$/.test(s))||
 (s.length>=100&&s.length<=185000&&s.length%4===2&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(s)));
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function rimPng(file,w,d){
 if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>8*1024*1024||!file.size)
  throw Error('Выбери PNG, JPEG или WebP до 8 МБ.');
 const url=w.URL.createObjectURL(file);
 try{
  const im=new w.Image();
  await new Promise((resolve,reject)=>{
   const t=w.setTimeout(()=>reject(Error('Не удалось загрузить диск.')),8000);
   im.onload=()=>{w.clearTimeout(t);resolve();};im.onerror=()=>{w.clearTimeout(t);reject(Error('Не удалось прочитать диск.'));};
   im.src=url;
  });
  const x=im.naturalWidth,y=im.naturalHeight;
  if(!x||!y||x>4096||y>4096||x*y>12000000)throw Error('Выбери изображение меньшего размера.');
  const c=d.createElement('canvas');c.height=c.width=180;
  const s=180/Math.max(x,y),a=Math.max(1,Math.round(x*s)),b=Math.max(1,Math.round(y*s));
  c.getContext('2d').drawImage(im,Math.floor((180-a)/2),Math.floor((180-b)/2),a,b);
  const value=c.toDataURL('image/png');
  if(!urlOk(value))throw Error('Не удалось подготовить PNG диска.');
  return value;
 }finally{w.URL.revokeObjectURL(url);}
}
export function attachOriginalTuningAdmin(client,w=window,d=document){
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const rpc=async(name,args={})=>{
  const ac=new AbortController(),timeout=setTimeout(()=>ac.abort(),8000);
  try{
   const req=client.rpc(name,args),{data,error}=await (req.abortSignal?.(ac.signal)??req);
   if(error)throw Error('Сервер не подтвердил действие.');
   return data;
  }finally{clearTimeout(timeout);}
 };
 let actor=null,rows=new Map(),revision=null,flight=null,generation=0,stamp=0,needsPaint=false;
 function align(){
  const who=account();
  if(actor!==who){actor=who;rows=new Map();revision=null;flight=null;needsPaint=false;generation++;}
  return who;
 }
 function appearance(kind,base){
  if(!align()||revision===null)return base;
  const byId=new Map(base.map(item=>[item.id,item]));
  for(const row of rows.values()){
   if(row.kind!==kind)continue;
   const original=byId.get(row.item);
   if(!original&&!row.custom)continue;
   byId.set(row.item,{...(original??{id:row.item,price:0}),
    ...(row.name!=null?{name:row.name}:{}),...(row.hex!=null?{hex:row.hex}:{}),...(row.art!=null?{url:row.art}:{})});
  }
  return [...byId.values()];
 }
 function repaint(){
  if(needsPaint&&w.r7vikCanRefreshOwnResources?.()!==false){
   needsPaint=false;w.r7vikTuningAppearanceRefreshed?.();
  }
 }
 async function sync(force=false){
  const who=align();
  if(!who)return false;
  repaint();
  if(flight&&!force)return flight;
  const serial=++generation,reqRevision=force?null:revision;
  const task=rpc('r7vik_tuning_appearance_read_v62',{p_revision:reqRevision}).then(res=>{
   if(align()!==who||generation!==serial||!integer(res?.revision,0,Number.MAX_SAFE_INTEGER)||
      (revision!==null&&res.revision<revision))return false;
   if(res.revision===revision&&res.rows===undefined)return true;
   if(!Array.isArray(res.rows)||!res.rows.every(row=>
      ['color','rim'].includes(row?.kind)&&id(row.item)&&typeof row.custom==='boolean'&&
      (row.name==null||nameOk(row.name))&&(row.hex==null||row.kind==='color'&&hexOk(row.hex))&&
      (row.art==null||row.kind==='rim'&&urlOk(row.art))))return false;
   const changed=revision!==res.revision;
   revision=res.revision;rows=new Map(res.rows.map(row=>[key(row.kind,row.item),row]));
   if(changed)needsPaint=true;
   repaint();
   return true;
  }).catch(()=>false).finally(()=>{if(flight===task)flight=null;});
  flight=task;
  return task;
 }
 w.r7vikTuningAppearance={items:appearance,sync};

 async function mount(){
  const who=align(),panel=d.getElementById('r7vik-v62-adm-tuning'),serial=++stamp;
  if(!who||!panel)return;
  const by=s=>panel.querySelector('#r7vik-v62-reference-'+s),
   boxes=[by('adminPartIconsList'),by('adminColorsList'),by('adminRimsList')];
  if(boxes.some(x=>!x))return;
  const alive=()=>stamp===serial&&who===account()&&panel.isConnected;
  const toast=m=>{if(alive())w.showToast?.(m);};
  const controls=Array.from(panel.querySelectorAll('input,button'));
  for(const field of controls)field.disabled=true;
  const drafts=new Map(),rims=new Map();
  let pendingArt='',partCfg=null,loaded=false,busy=false,pendingUpload=0;
  let offerSet=null,baseAppearanceRevision=null;
  const getOffer=(kind,id)=>offerSet?.get(key(kind,id));
  const lists=()=>['color','rim'].map(kind=>w.r7vikTuningAdminItems?.(kind)??[]);
  const legacyRemove='<button type="button" class="btn btn-danger btn-sm" style="padding:2px 6px; font-size:10px;">✕</button>';
  function paintParts(){
   const frag=d.createDocumentFragment();
   for(const k of parts){
    const c=partCfg?.[k],u=w.r7vikOriginalPartDefinition?.(k);
    if(!c||!u)continue;
    const draft=drafts.get(k)??{};
    const icon=Object.hasOwn(draft,'icon')?draft.icon:c.icon;
    const item=d.createElement('div');
    item.style.cssText='background:#0b0d12; border:1px solid var(--border); border-radius:8px; padding:7px; margin-bottom:7px;';
    item.innerHTML=`
      <div style="display:flex; align-items:center; gap:5px; margin-bottom:5px;">
        ${w.r7vikOriginalPartMarkup?.(k,icon||'')??''}
        <input type="text" value="${html(draft.name??c.label??u.name)}" style="flex:1; background:#151923; border:1px solid var(--border); color:#fff; padding:4px 6px; border-radius:5px; font-size:11px; font-weight:700;" />
        <input type="number" value="${html(draft.price??c.price)}" style="width:74px; background:#151923; border:1px solid var(--green); color:#6ee7b7; padding:4px 6px; border-radius:5px; font-size:11px; font-weight:700;" />
      </div>
      <div class="sprite-admin-row" style="margin-top:0;">
        <label class="file-upload-label" style="padding:4px 7px; font-size:10px;">📁 Свой ассет<input type="file" accept="image/*" /></label>
        ${icon?`<button type="button" class="btn btn-secondary btn-sm" style="padding:3px 6px;">Стандартный</button>`:''}
      </div>`;
    const [name,price,upload]=item.querySelectorAll('input');
    const put=change=>drafts.set(k,{...drafts.get(k),...change});
    name.addEventListener('input',()=>put({name:name.value}));
    price.addEventListener('input',()=>put({price:price.value}));
    item.querySelector('button')?.addEventListener('click',()=>{if(!busy&&!pendingUpload){put({icon:null});paintParts();}});
    upload.addEventListener('change',async()=>{
     const file=upload.files?.[0];if(!file||busy||pendingUpload)return;
     pendingUpload++;
     try{const value=await encodePartIcon(file,w,d);if(alive()){put({icon:value});paintParts();toast('Иконка готова. Нажми «Сохранить раздел».');}}
     catch(e){toast(e.message);}
     finally{pendingUpload--;}
    });
    frag.append(item);
   }
   boxes[0].replaceChildren(frag);
  }
  function paintOfferLists(){
   const [colors,currentRims]=lists();
   const cFrag=d.createDocumentFragment(),rFrag=d.createDocumentFragment();
   for(const c of colors){
    const offer=getOffer('color',c.id);
    if(offer&&!offer.active)continue;
    const row=d.createElement('div');
    row.style.cssText='display:flex; justify-content:space-between; align-items:center; background:#0b0d12; padding:5px 8px; border-radius:6px; margin-bottom:4px; font-size:11px;';
    row.innerHTML=`<div style="display:flex; align-items:center; gap:6px;"><span style="width:14px; height:14px; border-radius:50%; background:${hexOk(c.hex)?c.hex:'#000000'}; display:inline-block; border:1px solid #fff;"></span> ${html(c.name)} (${priceText(offer,c)})</div>${legacyRemove}`;
    remove(row.querySelector('button'),'color',c.id,offer);
    cFrag.append(row);
   }
   for(const r of currentRims){
    const offer=getOffer('rim',r.id),draft=rims.get(r.id)??{};
    if(offer&&!offer.active)continue;
    const row=d.createElement('div');
    row.style.cssText='display:flex; flex-direction:column; gap:5px; background:#0b0d12; padding:6px 8px; border-radius:6px; margin-bottom:5px; font-size:11px;';
    row.innerHTML=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:5px;">
        <input type="text" value="${html(draft.name??r.name)}" style="flex:1; background:#151923; border:1px solid var(--border); color:#fff; padding:4px 6px; border-radius:5px; font-size:11px; font-weight:700;" />
        <input type="number" value="${html(draft.price??offer?.price??r.price??0)}" min="0" style="width:72px; background:#151923; border:1px solid var(--green); color:#6ee7b7; padding:4px 6px; border-radius:5px; font-size:11px; font-weight:700;" />
        <label class="file-upload-label" style="padding:4px 6px; font-size:10px;">📁 PNG<input type="file" accept="image/*" /></label>
        ${r.id!=='stock'?legacyRemove:''}
      </div>
      <input type="text" value="${html(draft.art??r.url)}" placeholder="URL или data:image/..." style="width:100%; background:#151923; border:1px solid var(--border); color:#9ca3af; padding:3px 6px; border-radius:5px; font-size:10px;" />`;
    const [name,price,upload,art]=row.querySelectorAll('input'),enabled=r.id==='stock'||!!offer;
    const put=change=>rims.set(r.id,{...rims.get(r.id),...change});
    for(const input of [name,upload,art])input.disabled=!enabled;
    price.disabled=!offer;
    name.addEventListener('input',()=>put({name:name.value}));
    price.addEventListener('input',()=>put({price:price.value}));
    art.addEventListener('input',()=>put({art:art.value}));
    upload.addEventListener('change',()=>{void takeRim(upload,val=>{put({art:val});art.value=val;});});
    const del=row.querySelector('button');
    if(del)remove(del,'rim',r.id,offer);
    rFrag.append(row);
   }
   boxes[1].replaceChildren(cFrag);boxes[2].replaceChildren(rFrag);
  }
  const priceText=(offer,c)=>html(offer?.currency==='gold'?offer.price+' 🪙':offer?.currency==='vip'?offer.price+' 💎':'$'+(offer?.price??c.price??0));
  async function takeRim(input,set){
   const file=input.files?.[0];if(!file||busy||pendingUpload)return;
   pendingUpload++;
   try{const png=await rimPng(file,w,d);if(alive()){set(png);toast('PNG диска готов');}}
   catch(e){toast(e.message);}
   finally{pendingUpload--;input.value='';}
  }
  async function saveAsset(action,kind,item,draft={}){
   const amount=draft.price==null?null:Number(draft.price);
   const name=draft.name==null?null:draft.name.trim();
   const art=draft.art==null?null:draft.art.trim();
   if(name!==null&&!nameOk(name))throw Error('Введи корректное название до 48 символов.');
   if(amount!==null&&!integer(amount,0,1000000000))throw Error('Введи целую неотрицательную цену.');
   if(art!==null&&!urlOk(art))throw Error('Загрузи изображение диска или укажи безопасный путь assets/…');
   const res=await rpc('r7vik_tuning_appearance_write_v62',{
    p_action:action,p_kind:kind,p_item:item,p_name:name,p_hex:draft.hex??null,p_art:art,
    p_price:amount,p_offer_revision:getOffer(kind,item)?.revision??null,p_appearance_revision:baseAppearanceRevision
   });
   if(!alive())return false;
   if(res?.saved!==true){loaded=false;throw Error('Настройки уже изменены. Открой админку заново.');}
   if(res.offer?.item===item){offerSet.set(key(kind,item),res.offer);w.r7vikTuning?.acceptOffer?.(who,res.offer);}
   baseAppearanceRevision=res.revision;
   if(!await sync(true)||!await w.r7vikTuning?.sync()){
    loaded=false;throw Error('Сервер записал изменение, но список не обновился. Открой админку заново.');
   }
   return alive();
  }
  function remove(button,kind,item,offer){
   button.disabled=!offer;
   if(button.disabled)button.title='Исходная бесплатная позиция или не продаётся отдельно';
   button.addEventListener('click',()=>void action(async()=>{
    if(await saveAsset('hide',kind,item)){rims.delete(item);paintOfferLists();toast('Позиция убрана из продажи. Купленные позиции сохранены.');}
   }));
  }
  async function action(fn){
   if(!alive()||!loaded||busy||pendingUpload)return false;
   busy=true;try{await fn();return true;}catch(e){toast(e.message||'Изменения не сохранены.');return false;}
   finally{busy=false;}
  }
  const add=(kind,prefix)=>panel.querySelector('[data-v62-tuning-action="add-'+kind+'"]')?.addEventListener('click',()=>void action(async()=>{
   const name=by(prefix+'Name'),price=by(prefix+'Price');
   if(!name.value.trim())return toast(kind==='rim'?'Введи название диска.':'Введи название цвета.');
   if(!price.value.trim())return toast('Введи цену.');
   const id='tuning_'+kind+'_'+Array.from(w.crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
   const extra=kind==='rim'?{art:pendingArt||by('newRimUrl').value}:{hex:by('newColorHex').value};
   if(await saveAsset('create',kind,id,{name:name.value,price:price.value,...extra})){
    name.value='';if(kind==='rim'){by('newRimUrl').value='';pendingArt='';}
    paintOfferLists();toast(kind==='rim'?'Диск добавлен!':'Цвет добавлен!');
   }
  }));
  function preflight(){
   for(const draft of drafts.values()){
    if(draft.name!==undefined&&draft.name.trim()&&!nameOk(draft.name.trim()))throw Error('Проверь названия запчастей.');
    if(draft.price!==undefined&&!integer(Number(draft.price),10,100000))throw Error('Цена запчасти: от 10 до 100 000.');
   }
   for(const draft of rims.values()){
    if(draft.name!==undefined&&!nameOk(draft.name.trim()))throw Error('Проверь названия дисков.');
    if(draft.price!==undefined&&(!draft.price.trim()||!integer(Number(draft.price),0,1000000000)))throw Error('Проверь цены дисков.');
    if(draft.art!==undefined&&!urlOk(draft.art.trim()))throw Error('Загрузи изображение диска или укажи безопасный путь assets/…');
   }
  }
  panel.r7vikSaveOriginalTuning=()=>action(async()=>{
   if(!drafts.size&&!rims.size){toast('Нет новых изменений.');return;}
   preflight();
   for(const [part,draft] of [...drafts]){
    const c=partCfg[part],res=await rpc('r7vik_street_parts_admin_write',{
     p_part:part,p_price:draft.price===undefined?c.price:Number(draft.price),
     p_label:draft.name===undefined?c.label:draft.name.trim()||null,p_enabled:c.enabled,
     p_revision:c.revision,p_icon:Object.hasOwn(draft,'icon')?draft.icon:''
    });
    if(!alive())return;
    if(res?.saved!==true){loaded=false;throw Error('Запчасть уже изменена. Открой админку заново.');}
    partCfg[part]={...c,revision:res.revision,
     ...(draft.name!==undefined?{label:draft.name.trim()||null}:{}),
     ...(draft.price!==undefined?{price:Number(draft.price)}:{}),
     ...(Object.hasOwn(draft,'icon')?{icon:draft.icon}:{})};
    drafts.delete(part);
   }
   for(const [item,draft] of [...rims]){
    if(!await saveAsset('edit','rim',item,draft))return;
    rims.delete(item);
   }
   paintParts();paintOfferLists();void w.r7vikRefreshPartIconCatalog?.();void w.r7vikStreetParts?.refresh();
   toast('Изменения сохранены.');
  });
  try{
   const [appearanceOk,offerOk,config]=await Promise.all([sync(true),w.r7vikTuning?.sync(),rpc('r7vik_street_parts_admin_read')]);
   if(!alive())return;
   if(!appearanceOk||!offerOk||!parts.every(part=>config?.[part]&&integer(config[part].revision,0,2147483647)))throw Error();
   partCfg=config;offerSet=new Map(w.r7vikTuning.status().offers);baseAppearanceRevision=revision;loaded=true;
   for(const field of controls)field.disabled=false;
   add('color','newColor');add('rim','newRim');
   panel.querySelector('[data-v62-tuning-action="upload-new-rim"]')?.addEventListener('change',e=>void takeRim(e.currentTarget,val=>{pendingArt=val;}));
   paintParts();paintOfferLists();
  }catch{toast('Настройки тюнинга недоступны.');}
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 const warm=()=>{if(!d.hidden&&align()&&w.r7vikCanRefreshOwnResources?.()!==false)void sync();};
 w.addEventListener('r7vik-tuning-view',warm);w.addEventListener('online',warm);w.addEventListener('focus',warm);
 w.setInterval(warm,15000);
}
