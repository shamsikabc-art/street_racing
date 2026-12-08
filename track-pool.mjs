const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validImage=val=>typeof val==='string'&&val.length<=125000&&/^data:image\/(webp;base64,UklGR|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/.test(val);
const validName=val=>typeof val==='string'&&[...val].length>=1&&[...val].length<=48&&!/[\x00-\x1f\x7f<>&"'\x60]/u.test(val);
export function attachTrackPool(client,w=window,d=document){
 let actor=null,rows=[],revision=null,inflight=null,admin=null;
 const owns=()=>w.r7vikArenaAccount?.()??null;
 const reset=()=>{
  const next=owns();if(actor!==next){actor=next;rows=[];revision=null;inflight=null;admin=null;}
  return next;
 };
 async function call(name,args){
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7500);
  try{const x=await client.rpc(name,args).abortSignal(ac.signal);if(x.error)throw x.error;return x.data;}
  finally{w.clearTimeout(timer);}
 }
 async function refresh(){
  const session=reset();if(!session)return false;if(inflight)return inflight;
  const task=(async()=>{
   try{
    const reply=await call('r7vik_street_background_pool_read',{p_known:revision});
    if(reset()!==session||!reply||typeof reply.revision!=='string')return false;
    if(reply.revision===revision)return true;
    if(!Array.isArray(reply.rows)||reply.rows.length>8||!reply.rows.every(o=>uuid.test(o.id)&&validName(o.name)&&validImage(o.image)))return false;
    rows=reply.rows;revision=reply.revision;
    admin?.paint();w.r7vikRefreshRaceSettings?.();return true;
   }catch{return false;}
  })();
  inflight=task;try{return await task;}finally{if(inflight===task)inflight=null;}
 }
 w.r7vikRefreshStreetPool=refresh;
 w.r7vikStreetPoolArt=key=>{
  if(!reset()||!rows.length)return '';
  let h=0;for(const digit of String(key??''))h=(Math.imul(h,31)+digit.charCodeAt(0))>>>0;
  return rows[h%rows.length].image;
 };
 function mount(){
  const session=reset(),list=d.getElementById('r7vik-v62-reference-adminTrackBgPoolList');
  const name=d.getElementById('r7vik-v62-reference-newPoolTrackName');
  const file=name?.parentElement?.querySelector('input[type=file]');
  if(!session||!list||!name||!file)return;
  if(admin?.list===list)return;
  const note=d.createElement('p');note.setAttribute('role','status');list.after(note);
  let busy=false,pending=null;
  const still=()=>reset()===session&&list.isConnected;
  function paint(){
   if(!still())return;
   list.replaceChildren();
   if(!rows.length&&revision!==null)list.textContent='Загруженных резервных фонов пока нет.';
   name.disabled=file.disabled=busy||revision===null;
   for(const o of rows){
    const row=d.createElement('div'),lab=d.createElement('span'),del=d.createElement('button');
    row.style.cssText='display:flex;justify-content:space-between;align-items:center;background:#151923;padding:4px 7px;border-radius:5px;margin-bottom:4px;font-size:11px;';
    lab.textContent='🖼️ '+o.name;
    del.type='button';del.className='btn btn-danger btn-sm';del.textContent='✕';del.ariaLabel='Убрать фон '+o.name;del.disabled=busy;
    del.onclick=()=>void write({p_action:'remove',p_id:o.id,p_name:null,p_image:null});
    row.append(lab,del);list.appendChild(row);
   }
  }
  async function write(args){
   if(!still()||busy)return;
   busy=true;paint();
   try{
    const reply=await call('r7vik_street_background_pool_write',args);
    if(!still())return;
    if(reply?.result==='saved'){pending=null;name.value='';note.textContent='Фон добавлен на сервере.';}
    else if(reply?.result==='removed'){pending=null;note.textContent='Фона больше нет в резервном пуле.';}
    else if(reply?.result==='limit')note.textContent='В пуле уже восемь фонов.';
    else note.textContent='Изменение не сохранено. Обнови раздел.';
    await refresh();
   }catch{if(still())note.textContent='Сервер не подтвердил изменение. Можно повторить.';}
   finally{busy=false;if(still())paint();}
  }
  admin={list,paint};
  file.accept='image/png,image/jpeg,image/webp';file.removeAttribute('title');name.removeAttribute('title');
  name.maxLength=48;
  file.onchange=async()=>{
   const selected=file.files?.[0];file.value='';
   if(!selected||!still()||busy)return;
   const title=name.value.trim()||'Резервный фон '+(rows.length+1);
   if(!validName(title)){note.textContent='Проверь название фона.';return;}
   busy=true;paint();
   try{
    const image=await w.r7vikPackRouteBackground(selected,125000);
    if(!still())return;
    if(!validImage(image))throw Error('Не удалось подготовить фон.');
    const id=pending?.title===title&&pending?.image===image?pending.id:w.crypto.randomUUID();
    pending={id,title,image};busy=false;
    await write({p_action:'add',p_id:id,p_name:title,p_image:image});
   }catch(err){if(still())note.textContent=err.message||'Фон не обработан.';}
   finally{busy=false;if(still())paint();}
  };
  paint();void refresh().then(ok=>{if(!ok&&still())note.textContent='Пул фонов недоступен. Открой админку снова.';});
 }
 w.addEventListener('r7vik-admin-open',mount);
 w.addEventListener('r7vik-design-refresh',()=>void refresh());
 w.addEventListener('online',()=>void refresh());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&reset())void refresh();},30000);
}
