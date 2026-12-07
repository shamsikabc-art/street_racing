const fields=Object.freeze({
 gameTitle:['Название игры','text','7VIK Street Racing'],
 accent:['Цвет акцента','color','#ff3b30'],card:['Цвет карточек','color','#151923'],
 dark:['Цвет основного фона','color','#0b0d12'],text:['Цвет текста','color','#f3f4f6'],
 muted:['Цвет вторичного текста','color','#9ca3af'],border:['Цвет рамок','color','#2a3142'],
 bgmVolume:['Уровень фоновой музыки, %','number','35'],
 appBg:['Фон всей игры','file'],authBg:['Фон экрана входа','file'],
 authCardBg:['Фон карточки входа','file'],garageBg:['Фон гаража и тюнинга','file'],
 navBg:['Фон нижней панели','file'],shopBg:['Фон автосалона','file'],
 auctionBg:['Фон аукциона','file']
});
const palette=Object.freeze({accent:'--accent',card:'--bg-card',dark:'--bg-dark',text:'--text',muted:'--muted',border:'--border'});
const background=/^data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/;
const hex=/^#[0-9a-f]{6}$/i;
function valid(key,v){
 const spec=fields[key];
 if(!Object.hasOwn(fields,key)||typeof v!=='string')return false;
 if(spec[1]==='file')return v.length<=210000&&background.test(v);
 if(spec[1]==='color')return hex.test(v);
 if(spec[1]==='number')return /^(0|[1-9][0-9]?|100)$/.test(v);
 return [...v].length>=1&&[...v].length<=45&&v.trim()===v&&!/[\x00-\x1f\x7f<>&"'`]/u.test(v);
}
export function attachDesignControls(client,w=window,d=document){
 let values={},revision=null,actor=null,pending=null,generation=0;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const request=async(name,args)=>{
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{w.clearTimeout(timer);}
 };
 function apply(){
  for(const [key,property] of Object.entries(palette)){
   const value=values[key];
   if(value)d.documentElement.style.setProperty(property,value);
   else d.documentElement.style.removeProperty(property);
  }
  w.r7vikDesignRefreshed?.();
 }
 function checkActor(){
  if(actor===account())return;
  const changed=Object.keys(values).length>0;
  actor=account();pending=null;revision=null;values={};++generation;
  if(changed)apply();
 }
 async function sync(){
  checkActor();
  if(!actor)return false;
  if(pending)return pending;
  const who=actor,epoch=generation;
  const task=request('r7vik_design_read',{p_revision:revision}).then(view=>{
   if(who!==account()||epoch!==generation||!Number.isSafeInteger(view?.revision)||view.revision<0)return false;
   if(view.slots&&typeof view.slots==='object'&&!Array.isArray(view.slots)){
    values=Object.fromEntries(Object.entries(view.slots).filter(([k,v])=>valid(k,v)));
    revision=view.revision;apply();
   }
   return revision!==null;
  }).catch(()=>false);
  pending=task;
  try{return await task;}finally{if(pending===task)pending=null;}
 }
 async function upload(file){
  if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>12*1024*1024)throw Error('Выбери PNG, JPEG или WebP до 12 МБ.');
  const url=URL.createObjectURL(file);
  try{
   const img=new w.Image();
   await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('Не удалось прочитать изображение.'));img.src=url;});
   const c=d.createElement('canvas'),s=Math.min(1,960/img.naturalWidth,560/img.naturalHeight);
   c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);
   for(const q of [.84,.73,.60,.48]){
    const image=c.toDataURL('image/webp',q);
    if(valid('appBg',image))return image;
   }
   throw Error('Фон слишком большой после сжатия. Попробуй меньшее изображение.');
  }finally{URL.revokeObjectURL(url);}
 }
 const node=(parent,tag,text)=>{
  const el=d.createElement(tag);if(text!=null)el.textContent=text;parent.appendChild(el);return el;
 };
 async function panel(kind='design'){
  const audio=kind==='sounds';
  const slot=d.getElementById('r7vikAdminSlot-'+kind);
  if(audio&&!slot)return;
  const target=slot||d.getElementById('r7vikSharedAdminConfig');if(!target)return;
  const hostId=audio?'r7vikSoundControls':'r7vikDesignControls';
  target.parentElement?.querySelector('#'+hostId)?.remove();
  const host=d.createElement('details');host.id=hostId;if(slot){slot.appendChild(host);host.open=true;}else target.after(host);
  node(host,'summary',audio?'Фоновая музыка':'Дизайн игры');
  const msg=node(host,'p','Загружаем настройки оформления…');msg.setAttribute('role','status');
  if(!await sync()){msg.textContent='Настройки оформления сейчас недоступны.';return;}
  if(!host.isConnected)return;
  msg.textContent='Общий стиль обновляется у вошедших игроков. Личная громкость и выключение звука не меняются.';
  const form=node(host,'form');
  const pick=node(node(form,'label','Настройка '),'select');
  for(const [key,[label]] of Object.entries(fields))if(!slot||(key==='bgmVolume')===audio)node(pick,'option',label).value=key;
  const field=node(form,'label','Значение ');
  const b=node(form,'button','Сохранить для игроков');
      b.dataset.r7vikSharedSave='Общее оформление или громкость';
  b.type='submit';b.className='btn btn-primary btn-sm';
  const reset=node(form,'button','Вернуть стандартное');reset.type='button';reset.className='btn btn-secondary btn-sm';
  const status=node(form,'p','');status.setAttribute('role','status');
  let input;
  function show(){
   field.replaceChildren(d.createTextNode(fields[pick.value]?.[0]+' '));
   const [label,type,fallback]=fields[pick.value];
   input=node(field,'input');input.type=type;input.setAttribute('aria-label',label);
   if(type==='file'){
    input.accept='image/png,image/jpeg,image/webp';
    if(values[pick.value])node(field,'span',' Свой фон загружен.');
   }else{
    input.value=values[pick.value]??fallback;
    if(type==='number'){input.min='0';input.max='100';input.step='1';}
    if(type==='text')input.maxLength=45;
   }
  }
  show();pick.addEventListener('change',()=>{status.textContent='';show();});
  async function save(restore){
   if(b.disabled)return;
   const who=account(),key=pick.value;
   if(!who||revision===null)return;
   b.disabled=reset.disabled=pick.disabled=true;
   try{
    const v=restore?null:fields[key][1]==='file'?await upload(input.files?.[0]):input.value.trim();
    if(v!==null&&!valid(key,v))throw Error('Проверь значение настройки.');
    const reply=await request('r7vik_design_write',{p_slot:key,p_value:v,p_revision:revision});
    if(who!==account())return;
    if(reply?.saved!==true){await sync();show();status.textContent='Настройка изменилась в другом сеансе. Показано текущее значение.';return;}
    // Ensure an old concurrent read cannot overwrite what the server just committed.
    ++generation;pending=null;
    if(v===null){delete values[key];}else{values[key]=v;}
    revision=null;apply();await sync();show();
    status.textContent='Сохранено на сервере.';
   }catch(error){status.textContent=error instanceof Error?error.message:'Сервер не сохранил изменение.';}
   finally{b.disabled=reset.disabled=pick.disabled=false;}
  }
  form.addEventListener('submit',e=>{e.preventDefault();void save(false);});
  reset.addEventListener('click',()=>void save(true));
 }
 w.r7vikSharedDesignValue=(key,fallback)=>account()===actor&&Object.hasOwn(values,key)?values[key]:fallback;
 w.addEventListener('r7vik-admin-open',()=>{void panel();void panel('sounds');});
 w.addEventListener('r7vik-design-refresh',()=>void sync());
 w.addEventListener('online',()=>void sync());
 d.addEventListener('visibilitychange',()=>{if(d.visibilityState==='visible')void sync();});
 w.setInterval(()=>{if(d.visibilityState==='visible')void sync();},15000);
 return {sync};
}
