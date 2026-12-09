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
 let mounted=null;
 async function panel(){
  const owner=account(),section=d.getElementById('r7vik-v62-adm-cars'),dlg=d.getElementById('r7vikServerAdmin');
  const list=d.getElementById('r7vik-v62-reference-adminCarsList');
  const brand=d.getElementById('r7vik-v62-reference-admCarsFilterBrand'),carClass=d.getElementById('r7vik-v62-reference-admCarsFilterClass');
  if(!owner||!section||!list||!dlg?.open)return;
  // A catalog repaint clears the original scroll area. Keep the trusted
  // asset-editor mount outside it so uploads and mask actions survive.
  const assetMount=d.getElementById('r7vikAdminSlot-cars');
  if(assetMount?.parentElement===list)list.after(assetMount);
  if(mounted?.section===section&&mounted.refresh){await mounted.refresh();return;}
  let busy=false;
  const token={section,refresh:null};
  mounted=token;
  const current=()=>mounted===token&&dlg.open&&section.isConnected&&account()===owner;
  const notice=text=>{if(current())w.showToast?.(text);};
  function refreshBrands(){
   if(!brand||!rows||!current())return;
   const previous=brand.value||'ALL';
   const brands=[...new Set([...rows.keys()].map(id=>w.r7vikCatalogCarTags?.(id)?.brand).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
   const values=[['ALL','Все марки ('+brands.length+')'],...brands.map(x=>[x,x])];
   brand.replaceChildren(...values.map(([key,text])=>{const e=d.createElement('option');e.value=key;e.textContent=text;return e;}));
   brand.value=brands.includes(previous)?previous:'ALL';brand.disabled=busy;
   brand.removeAttribute('title');
   if(carClass){carClass.disabled=busy;carClass.removeAttribute('title');}
  }
  function paint(){
   if(!rows||!current())return;
   const top=list.scrollTop;
   w.r7vikRenderCarStatus?.(rows,change,busy);
   list.scrollTop=top;
  }
  async function change(id,kind,value,revision){
   if(!current()||busy)return;
   const old=status()?.offers.get(id);
   if(!old||old.revision!==revision){notice('Предложение изменилось. Проверь текущие данные.');refreshBrands();paint();return;}
   const retiring=kind==='retire',moving=kind==='section',spec=['brand','cls','hp'].includes(kind);
   const market=['price','respect','currency'].includes(kind),statusControl=['stock','archive'].includes(kind);
   if(!retiring&&!moving&&!spec&&!market&&!statusControl)return;
   if(retiring){
    if(!Object.hasOwn(old,'retired_listing_state')||typeof value!=='boolean')return;
   }else if(old.retired_listing_state||moving&&old.transfer_ready!==true||spec&&old.spec_ready!==true||
     statusControl&&(!Object.hasOwn(old,'archive_stock')||typeof value!=='boolean')||market&&old.spec_only)return;
   if(moving&&(!['dealer','auction'].includes(value)||value===old.section))return;
   if(spec&&(kind==='brand'?(!value||[...value].length>32||/[\x00-\x1f\x7f<>&"'\x60]/u.test(value)):
      kind==='cls'?!['D','C','B','A','S','X'].includes(value):!/^[0-9]{2,4}$/.test(value)||+value<50||+value>2500)){
    notice('Проверь марку, класс и мощность (50–2500 л.с.).');paint();return;
   }
   if(market&&(kind==='currency'?!(old.section==='dealer'?['cash']:['gold','vip']).includes(value):
      typeof value!=='string'||!/^\d{1,10}$/.test(value)||+value<(kind==='price'?1:0)||+value>1000000000)){
    notice('Проверь цену, валюту и Респект.');paint();return;
   }
   const base={p_id:id,p_revision:revision};
   busy=true;
   // Suspend only actual row inputs, not the adjacent working asset editors.
   for(const e of section.querySelectorAll('[data-car-status-id] input,[data-car-status-id] button,[data-car-status-id] select'))e.disabled=true;
   if(brand)brand.disabled=true;if(carClass)carClass.disabled=true;
   try{
    const reply=await (retiring?request('r7vik_owner_car_retirement',{...base,p_retired:value}):
     moving?request('r7vik_owner_car_move',{...base,p_section:value}):
     spec||statusControl?request(spec?'r7vik_owner_car_spec':'r7vik_owner_car_status',{...base,p_kind:kind,p_value:value}):
     request('r7vik_car_offer_update',{...base,
      p_price:kind==='price'?Number(value):old.price,p_respect:kind==='respect'?Number(value):old.respect_required,
      p_currency:kind==='currency'?value:old.currency,p_active:old.active}));
    if(!current())return;
    if((retiring||moving?reply?.result==='saved':reply?.saved===true)&&reply.offer?.car_id===id){
     rows.set(id,{...old,...reply.offer});w.r7vikCatalogRefreshed?.();
     notice(retiring?(value?'Машина убрана из каталога. Гаражи игроков не изменены.':'Машина возвращена в каталог.'):
      'Изменения сохранены для игроков.');
    }else notice(reply?.result==='last_dealer_offer'?'В автосалоне должна остаться хотя бы одна машина.':
      'Предложение уже изменилось. Проверь текущее состояние.');
    await sync();
   }catch{notice('Изменение не подтверждено. Проверь текущее состояние.');await sync();}
   finally{busy=false;if(current()){refreshBrands();paint();}}
  }
  token.refresh=async()=>{if(await sync()&&current()&&!busy){refreshBrands();paint();}};
  const filter=()=>{if(current()&&!busy)paint();};
  if(brand)brand.onchange=filter;
  if(carClass)carClass.onchange=filter;
  await token.refresh();
  if(!rows)notice('Каталог сейчас недоступен.');
 }
 w.addEventListener('r7vik-admin-open',()=>void panel());
 w.addEventListener('r7vik-catalog-view',()=>void sync());
 w.addEventListener('r7vik-design-refresh',()=>void sync());
 w.addEventListener('r7vik-car-created',()=>void panel());
 w.addEventListener('online',()=>void sync());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&account())void sync();},15000);
 return {sync,status};
}
