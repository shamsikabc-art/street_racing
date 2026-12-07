export function attachSharedCatalog(client,w=window,d=document){
 let rows=null, owner=null, pending=null, sig='', requestSeq=0;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const request=async(name,args={})=>{
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),6500);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{clearTimeout(t);}
 };
 function reset(){
  if(owner===account())return;
  owner=account();rows=null;pending=null;sig='';++requestSeq;
 }
 function status(){
  reset();
  return rows?{ready:true,offers:rows}:null;
 }
 function sync(){
  reset();
  if(!owner)return Promise.resolve(false);
  if(pending)return pending;
  const revision=++requestSeq, who=owner;
  pending=request('r7vik_car_catalog_read').then(list=>{
   if(account()!==who||requestSeq!==revision)return false;
   if(!Array.isArray(list))throw Error('Invalid catalog');
   const map=new Map(list.map(row=>{
    const known=rows?.get(row.car_id);
    return [row.car_id,known?.revision>row.revision?known:row];
   }));
   const nextSig=JSON.stringify([...map.values()]);
   rows=map;
   if(nextSig!==sig){sig=nextSig;w.r7vikCatalogRefreshed?.();}
   return true;
  }).catch(()=>false).finally(()=>{if(requestSeq===revision)pending=null;});
  return pending;
 }
 w.r7vikCatalogSnapshot=status;
 w.r7vikRefreshCatalog=sync;
 const add=(p,tag,text)=>{
  const el=d.createElement(tag);if(text!=null)el.textContent=text;p.appendChild(el);return el;
 };
 async function panel(){
  const slot=d.getElementById('r7vikAdminSlot-cars');
  const target=slot||d.getElementById('r7vikSharedAdminConfig');if(!target)return;
  // Separate sibling: the race panel can replace its own children without removing this one.
  target.parentElement?.querySelector('#r7vikCatalogControls')?.remove();
  const host=d.createElement('details');host.id='r7vikCatalogControls';if(slot){slot.appendChild(host);host.open=true;}else target.after(host);
  add(host,'summary','Автосалон и аукцион');
  const msg=add(host,'p','Загружаем серверный каталог…');msg.setAttribute('role','status');
  if(!await sync()){msg.textContent='Каталог сейчас недоступен.';return;}
  if(!host.isConnected)return;
  msg.textContent='Цена, валюта, Респект и наличие меняются у всех игроков. Уже купленные машины остаются в гараже.';
  const form=add(host,'form');
  const labeled=(text,tag)=>{
   const label=add(form,'label',text+' ');const el=add(label,tag);
   label.style.cssText='display:flex;align-items:center;gap:8px;margin:6px 0;';return el;
  };
  const chooser=labeled('Машина','select');
  const price=labeled('Цена','input'),rep=labeled('Респект','input'),currency=labeled('Валюта','select'),active=labeled('В продаже','input');
  active.type='checkbox';
  for(const [el,min] of [[price,1],[rep,0]]){el.type='number';el.min=String(min);el.max='1000000000';el.step='1';el.required=true;el.style.width='9em';}
  for(const [id,row] of rows){
   const label=(w.r7vikCatalogCarName?.(id)||id)+' · '+(row.section==='auction'?'Аукцион':'Автосалон');
   add(chooser,'option',label).value=id;
  }
  const b=add(form,'button','Сохранить для игроков');
      b.dataset.r7vikSharedSave='Предложение автосалона или аукциона';
  b.type='submit';b.className='btn btn-primary btn-sm';
  const notice=add(form,'p','');notice.setAttribute('role','status');
  let selected=null;
  function show(){
   selected=status()?.offers.get(chooser.value)??null;
   if(!selected){b.disabled=true;return;}
   b.disabled=false;
   price.value=String(selected.price);rep.value=String(selected.respect_required);active.checked=selected.active;
   currency.replaceChildren();
   const allowed=selected.section==='dealer'?[['cash','Наличка']]:[['gold','Золото'],['vip','VIP']];
   for(const [key,name] of allowed)add(currency,'option',name).value=key;
   currency.value=selected.currency;
  }
  chooser.addEventListener('change',()=>{notice.textContent='';show();});show();
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!selected||!form.checkValidity()||b.disabled)return;
   const who=account(),old=selected;
   const data={p_id:old.car_id,p_price:Number(price.value),p_currency:currency.value,p_respect:Number(rep.value),p_active:active.checked,p_revision:old.revision};
   b.disabled=true;chooser.disabled=true;
   try{
    const reply=await request('r7vik_car_offer_update',data);
    if(who!==account())return;
    if(reply?.saved&&reply.offer?.car_id===old.car_id){
      rows.set(old.car_id,reply.offer);w.r7vikCatalogRefreshed?.();
      notice.textContent='Сохранено на сервере.';
    }else notice.textContent='Другой сеанс уже изменил это предложение. Сверяем новые данные.';
    await sync();show();
   }catch{notice.textContent='Изменение не сохранено. Проверь вход в админку и интернет.';}
   finally{b.disabled=false;chooser.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void panel());
 w.addEventListener('r7vik-catalog-view',()=>void sync());
 w.addEventListener('online',()=>void sync());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&account()&&w.r7vikCatalogVisible?.())void sync();},15000);
 return {sync,status};
}
