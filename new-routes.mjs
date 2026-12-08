const number=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const safe=x=>typeof x==='string'&&x===x.trim()&&[...x].length>=1&&[...x].length<=48&&!/[\x00-\x1f\x7f<>&"'\x60]/u.test(x);
export const dakarID=id=>/^dak(?:[1-9]|[12]\d|3[0-2])$/.test(id??'');
const checkDakar=x=>dakarID(x?.id)&&safe(x.name)&&safe(x.rival)&&/^[a-z0-9_]{1,64}$/.test(x.rivalCarId)&&number(x.aiPower,100,2500)
 &&number(x.distance,400,1500)&&Number.isFinite(x.duneRoughness)&&x.duneRoughness>=.4&&x.duneRoughness<=2.5
 &&x.fuelCost===2&&['prize','rep','rewardGold','rewardVip'].every(k=>number(x[k],0,1000000000));
export function attachNewRoutes(client,w=window,d=document){
 let meta=[],account=null,busy=false,pending=new Map(),fetching=null;
 const owner=()=>w.r7vikArenaAccount?.()??null;
 const request=async(name,args={})=>{
  const c=new AbortController(),timer=w.setTimeout(()=>c.abort(),8500);
  try{const x=await client.rpc(name,args).abortSignal(c.signal);if(x.error)throw Error();return x.data;}
  finally{w.clearTimeout(timer);}
 };
 function reset(){
  const next=owner();if(account!==next){meta=[];account=next;fetching=null;pending.clear();}
  return next;
 }
 async function refresh(){
  const actor=reset();if(!actor)return false;
  if(fetching)return fetching;
  const task=(async()=>{
   try{
    const out=await request('r7vik_dakar_route_meta');
    if(reset()!==actor||!Array.isArray(out)||out.length>24||new Set(out.map(x=>x.id)).size!==out.length||!out.every(checkDakar))return false;
    const changed=JSON.stringify(out)!==JSON.stringify(meta);
    meta=out;
    if(changed)w.r7vikRefreshRaceSettings?.();
    return true;
   }catch{return false;}
  })();
  fetching=task;try{return await task;}finally{if(fetching===task)fetching=null;}
 }
 w.r7vikAddedDakarRoutes=()=>reset()?meta:[];
 const id=name=>d.getElementById('r7vik-v62-reference-'+name);
 const opts={
  street:{panel:'tracks',label:'Добавить трассу',prefix:'newTrack',fields:['Name','Rival','Power','Prize']},
  dakar:{panel:'dakar',label:'+ Добавить этап Дакара',prefix:'newDakar',fields:['Name','Rival','Power','Prize','Rep','Gold','Vip','Dist','Dunes','Landmark','BgUrl']}
 };
 function mount(){
  const actor=reset();if(!actor)return;
  void refresh();
  for(const [kind,o] of Object.entries(opts)){
   const panel=d.getElementById('r7vik-v62-adm-'+o.panel);
   const button=[...(panel?.querySelectorAll('button')??[])].find(el=>el.textContent.trim()===o.label);
   const fields=Object.fromEntries(o.fields.map(f=>[f,id(o.prefix+f)]));
   if(!button||Object.values(fields).some(x=>!x))continue;
   const file=fields.BgUrl?.parentElement?.querySelector('input[type=file]');
   const controls=[button,...Object.values(fields),...(file?[file]:[])];
   for(const node of controls){node.disabled=false;node.removeAttribute('title');}
   button.onclick=async()=>{
    if(busy||owner()!==actor||!button.isConnected)return;
    const read=n=>fields[n]?.value.trim()??'';
    const name=read('Name'),rival=read('Rival')||(kind==='dakar'?'Mercedes-AMG G 63':'Стритрейсер');
    const power=Number(read('Power'))||(kind==='dakar'?500:400);
    const cash=read('Prize')===''?(kind==='dakar'?4800:2000):Number(read('Prize'));
    if(!safe(name)||!safe(rival)||!number(power,100,2500)||!number(cash,kind==='dakar'?0:1,kind==='dakar'?1000000000:1000000)){
     w.showToast?.('Проверь название, соперника, мощность и сумму приза.');return;
    }
    busy=true;for(const node of controls)node.disabled=true;
    try{
     const payload={name,rival,power,cash};
     if(kind==='dakar'){
      let image=read('BgUrl');
      if(file?.files?.[0])image=await w.r7vikPackRouteBackground(file.files[0],125000);
      if(image&&(image.length>125000||!/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))){
       w.showToast?.('Для фона загрузи файл PNG, JPEG или WebP. Внешние ссылки пока не поддерживаются.');return;
      }
      Object.assign(payload,{image,rep:Number(read('Rep')||40),gold:Number(read('Gold')||0),vip:Number(read('Vip')||0),
       distance:Number(read('Dist')||600),rough:Number(read('Dunes')||1.2),landmark:read('Landmark')||'dubai'});
      if(!['rep','gold','vip'].every(k=>number(payload[k],0,1000000000))||!number(payload.distance,400,1500)||
       !Number.isFinite(payload.rough)||payload.rough<.4||payload.rough>2.5||Math.abs(payload.rough*100-Math.round(payload.rough*100))>.00001){
       w.showToast?.('Проверь награды, дистанцию и высоту барханов.');return;
      }
     }
     if(owner()!==actor||!button.isConnected)return;
     // Keep a nonce when confirmation arrives late, including across reloads.
     const fingerprint=Array.from(new Uint8Array(await w.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload))))).map(b=>b.toString(16).padStart(2,'0')).join('');
     const key='7vik-route-draft:'+actor+':'+kind;
     let prev=pending.get(key);
     try{prev=prev??JSON.parse(w.sessionStorage.getItem(key)??'null');}catch{}
     const nonce=prev?.fingerprint===fingerprint?prev.nonce:w.crypto.randomUUID();
     const entry={fingerprint,nonce};pending.set(key,entry);
     try{w.sessionStorage.setItem(key,JSON.stringify(entry));}catch{}
     if(owner()!==actor||!button.isConnected)return;
     const r=await request('r7vik_owner_route_create',{p_kind:kind,p_data:payload,p_nonce:nonce});
     if(owner()!==actor||!button.isConnected)return;
     if(r?.result==='limit'){w.showToast?.('Достигнут лимит трасс или этапов.');return;}
     if(r?.result!=='saved'||!(kind==='dakar'?dakarID(r.id):/^loc(?:[5-9]|[12]\d|3[0-2])$/.test(r.id)))throw Error();
     pending.delete(key);try{w.sessionStorage.removeItem(key);}catch{}
     fields.Name.value='';if(fields.BgUrl)fields.BgUrl.value='';if(file)file.value='';
     if(kind==='dakar'){await refresh();await w.r7vikDakarRefresh?.();}
     else await w.r7vikRefreshStreetRules?.();
     w.dispatchEvent(new w.Event('r7vik-route-added'));
     w.showToast?.(kind==='dakar'?'Этап Дакара добавлен.':'Трасса добавлена.');
    }catch{if(owner()===actor)w.showToast?.('Сервер не подтвердил добавление. Повтори с теми же данными: дубля не будет.');}
    finally{busy=false;if(owner()===actor&&button.isConnected)for(const node of controls)node.disabled=false;}
   };
  }
 }
 w.addEventListener('r7vik-admin-open',mount);
 w.addEventListener('r7vik-race-settings-view',()=>void refresh());
 w.addEventListener('r7vik-design-refresh',()=>void refresh());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&owner())void refresh();},15000);
 return {mount,refresh};
}
