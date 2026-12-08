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
   w.r7vikParseCreatedCars?.(map.values());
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
  const statusList=d.getElementById('r7vik-v62-reference-adminCarsList');
  let statusBusy=false;
  const panelActor=account();
  const statusSupported=[...rows.values()].some(row=>Object.hasOwn(row,'archive_stock'));
  const current=()=>host.isConnected&&account()===panelActor;
  function paintStatus(){
   if(statusSupported&&statusList&&current())w.r7vikRenderCarStatus?.(rows,changeStatus,statusBusy);
  }
  async function changeStatus(id,kind,value){
   if(!current()||statusBusy||(b.disabled&&Boolean(selected)))return;
   const old=status()?.offers.get(id);
   const retiring=kind==='retire',moving=kind==='section',editing=typeof value==='string'&&!moving;
   if(!old||(retiring?(!Object.hasOwn(old,'retired_listing_state')||typeof value!=='boolean'):
      old.retired_listing_state||(moving?old.transfer_ready!==true:editing?old.spec_ready!==true:!Object.hasOwn(old,'archive_stock'))))return;
   if(moving&&(!['dealer','auction'].includes(value)||value===old.section))return;
   if(editing&&(kind==='brand'?(!value||[...value].length>32||/[\x00-\x1f\x7f<>&"'\x60]/u.test(value)):
      kind==='cls'?!['D','C','B','A','S','X'].includes(value):!/^\d{2,4}$/.test(value)||+value<50||+value>2500)){
    notice.textContent='Проверь марку, класс и мощность (50–2500 л.с.).';paintStatus();return;
   }
   statusBusy=true;chooser.disabled=b.disabled=true;
   if(brand)brand.disabled=true;if(carClass)carClass.disabled=true;
   paintStatus();notice.textContent='Сохраняем…';
   try{
    const reply=await (retiring?request('r7vik_owner_car_retirement',{p_id:id,p_revision:old.revision,p_retired:value}):moving?request('r7vik_owner_car_move',{p_id:id,p_revision:old.revision,p_section:value}):
      request(editing?'r7vik_owner_car_spec':'r7vik_owner_car_status',{p_id:id,p_revision:old.revision,p_kind:kind,p_value:value}));
    if(!current())return;
    if((moving||retiring?reply?.result==='saved':reply?.saved)&&reply.offer?.car_id===id){
     rows.set(id,{...old,...reply.offer});w.r7vikCatalogRefreshed?.();
     notice.textContent=retiring?(value?'Машина убрана из каталога. Гаражи игроков не изменены.':'Машина возвращена в каталог.'):moving?(value==='auction'?'Лот перенесён на аукцион за 80 золота.':'Лот перенесён в автосалон за 65 000 наличными.'):
       editing?'Характеристика сохранена для игроков.':'Статус машины сохранён для игроков.';
    }else notice.textContent=reply?.result==='last_dealer_offer'?'В автосалоне должна остаться хотя бы одна машина.':
      'Предложение уже изменилось в другом сеансе. Проверь новое состояние.';
    await sync();if(current()){if(editing)refreshBrands();if(editing||moving||retiring)fillChooser();show();}
   }catch{if(current())notice.textContent='Не удалось подтвердить сохранение статуса. Обнови каталог и проверь состояние.';}
   finally{
    statusBusy=false;
    if(current()){chooser.disabled=false;b.disabled=!selected;if(brand)brand.disabled=false;if(carClass)carClass.disabled=false;paintStatus();}
   }
  }
  const price=labeled('Цена','input'),rep=labeled('Респект','input'),currency=labeled('Валюта','select'),active=labeled('В продаже','input');
  active.type='checkbox';
  for(const [el,min] of [[price,1],[rep,0]]){el.type='number';el.min=String(min);el.max='1000000000';el.step='1';el.required=true;el.style.width='9em';}
  const brand=d.getElementById('r7vik-v62-reference-admCarsFilterBrand');
  const carClass=d.getElementById('r7vik-v62-reference-admCarsFilterClass');
  function refreshBrands(){
   if(!brand)return;
   const previous=brand.value||'ALL';
   const brands=[...new Set([...rows.keys()].map(id=>w.r7vikCatalogCarTags?.(id)?.brand).filter(Boolean))]
    .sort((a,b)=>a.localeCompare(b,'ru'));
   brand.replaceChildren();
   add(brand,'option','Все марки ('+brands.length+')').value='ALL';
   for(const name of brands)add(brand,'option',name).value=name;
   brand.value=brands.includes(previous)?previous:'ALL';brand.disabled=false;brand.removeAttribute('title');
  }
  refreshBrands();
  if(carClass){carClass.disabled=false;carClass.removeAttribute('title');}
  function fillChooser(){
   const current=chooser.value,b=brand?.value||'ALL',cls=carClass?.value||'ALL';
   chooser.replaceChildren();
   for(const [id,row] of rows){
    if(row.spec_only||row.retired_listing_state)continue;
    const tags=w.r7vikCatalogCarTags?.(id);
    if(b!=='ALL'&&tags?.brand?.toLowerCase()!==b.toLowerCase())continue;
    if(cls!=='ALL'&&(tags?.cls||'D')!==cls)continue;
    const label=(w.r7vikCatalogCarName?.(id)||id)+' · '+(row.section==='auction'?'Аукцион':'Автосалон');
    add(chooser,'option',label).value=id;
   }
   if([...chooser.options].some(o=>o.value===current))chooser.value=current;
  }
  const b=add(form,'button','Сохранить для игроков');
      b.dataset.r7vikSharedSave='Предложение автосалона или аукциона';
  b.type='submit';b.className='btn btn-primary btn-sm';
  const notice=add(form,'p','');notice.setAttribute('role','status');
  let selected=null;
  function show(){
   selected=status()?.offers.get(chooser.value)??null;
   if(!selected){b.disabled=true;price.disabled=rep.disabled=currency.disabled=active.disabled=true;notice.textContent='Нет машин по выбранным фильтрам.';return;}
   price.disabled=rep.disabled=currency.disabled=active.disabled=false;
   b.disabled=statusBusy;
   price.value=String(selected.price);rep.value=String(selected.respect_required);active.checked=selected.active;active.disabled=typeof selected.archive_stock==='boolean';
   currency.replaceChildren();
   const allowed=selected.section==='dealer'?[['cash','Наличка']]:[['gold','Золото'],['vip','VIP']];
   for(const [key,name] of allowed)add(currency,'option',name).value=key;
   currency.value=selected.currency;
  }
  function filter(){if(!host.isConnected)return;notice.textContent='';fillChooser();show();paintStatus();}
  if(brand)brand.onchange=filter;
  if(carClass)carClass.onchange=filter;
  chooser.addEventListener('change',()=>{notice.textContent='';show();});filter();
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!selected||!form.checkValidity()||b.disabled||statusBusy)return;
   const who=account(),old=selected;
   const data={p_id:old.car_id,p_price:Number(price.value),p_currency:currency.value,p_respect:Number(rep.value),p_active:active.checked,p_revision:old.revision};
   b.disabled=true;chooser.disabled=true;if(brand)brand.disabled=true;if(carClass)carClass.disabled=true;
   try{
    const reply=await request('r7vik_car_offer_update',data);
    if(who!==account())return;
    if(reply?.saved&&reply.offer?.car_id===old.car_id){
      rows.set(old.car_id,{...old,...reply.offer});w.r7vikCatalogRefreshed?.();
      notice.textContent='Сохранено на сервере.';
    }else notice.textContent='Другой сеанс уже изменил это предложение. Сверяем новые данные.';
    await sync();show();paintStatus();
   }catch{notice.textContent='Изменение не сохранено. Проверь вход в админку и интернет.';}
   finally{b.disabled=!selected;chooser.disabled=false;if(brand)brand.disabled=false;if(carClass)carClass.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void panel());
 w.addEventListener('r7vik-catalog-view',()=>void sync());
 w.addEventListener('r7vik-design-refresh',()=>void sync());
 w.addEventListener('r7vik-car-created',()=>void panel());
 w.addEventListener('online',()=>void sync());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&account())void sync();},15000);
 return {sync,status};
}
