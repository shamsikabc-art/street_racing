const key=(kind,item)=>kind+':'+item;
export function attachSharedTuning(client,w=window,d=document){
 let current=null, seq=0, inflight=null,snapshot=null,sig='';
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 async function call(name,args={}){
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),6500);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw new Error('Сервер не подтвердил операцию.');
   return data;
  }finally{clearTimeout(timer);}
 }
 function reset(){const next=account();if(current!==next){current=next;seq++;snapshot=null;inflight=null;sig='';}}
 function status(){reset();return snapshot;}
 function sync(){
  reset();if(!current)return Promise.resolve(false);
  if(inflight)return inflight;
  const mine=++seq,who=current;
  inflight=call('r7vik_tuning_catalog_read').then(res=>{
   if(mine!==seq||who!==account())return false;
   if(!Array.isArray(res?.offers)||!Array.isArray(res?.owned))return false;
   const offers=new Map(res.offers.map(o=>{
    const k=key(o.kind,o.item),known=snapshot?.offers.get(k);
    return [k,known?.revision>o.revision?known:o];
   }));
   const owned=new Set([...(snapshot?.owned||[]),...res.owned.map(o=>key(o.kind,o.item))]);
   const next=JSON.stringify([[...offers.values()],[...owned]]);
   snapshot={offers,owned};
   if(next!==sig){sig=next;w.r7vikTuningRefreshed?.();}
   return true;
  }).catch(()=>false).finally(()=>{if(mine===seq)inflight=null;});
  return inflight;
 }
 async function buy(kind,item){
  const s=status(),o=s?.offers.get(key(kind,item)), who=account();
  if(!who||!o)return {result:'unavailable'};
  const r=await call('r7vik_tuning_buy',{p_kind:kind,p_item:item,p_price:o.price,p_currency:o.currency,p_revision:o.revision});
  if(account()!==who)return {result:'unavailable'};
  if(r.kind===kind&&r.item===item&&['purchased','already_owned'].includes(r.result)){
   status()?.owned.add(key(kind,item));w.r7vikTuningRefreshed?.();
  }else if(['price_changed','unavailable'].includes(r.result))void sync();
  return r;
 }
 const add=(p,tag,text)=>{const el=d.createElement(tag);if(text!=null)el.textContent=text;p.appendChild(el);return el;};
 async function admin(){
  const slot=d.getElementById('r7vikAdminSlot-tuning');
  const target=slot||d.getElementById('r7vikSharedAdminConfig');if(!target)return;
  target.parentElement?.querySelector('#r7vikTuningControls')?.remove();
  const box=d.createElement('details');box.id='r7vikTuningControls';if(slot){slot.appendChild(box);box.open=true;}else target.after(box);
  add(box,'summary','Тюнинг: краски и диски');
  const msg=add(box,'p','Загружаем настройки…');msg.setAttribute('role','status');
  if(!await sync()){msg.textContent='Каталог тюнинга недоступен.';return;}
  if(!box.isConnected)return;
  msg.textContent='Цена, валюта, Респект и наличие действуют для всех игроков. Уже купленные краски и диски остаются доступными.';
  const form=add(box,'form');
  const labeled=(text,tag)=>{
   const label=add(form,'label',text+' ');label.style.cssText='display:flex;align-items:center;gap:8px;margin:6px 0;';
   return add(label,tag);
  };
  const chooser=labeled('Позиция','select'),price=labeled('Цена','input'),rep=labeled('Респект','input'),currency=labeled('Валюта','select'),active=labeled('В продаже','input');
  active.type='checkbox';
  for(const [el,min] of [[price,1],[rep,0]]){el.type='number';el.min=String(min);el.max='1000000000';el.step='1';el.required=true;el.style.width='9em';}
  for(const [k,o] of status().offers)add(chooser,'option',(o.kind==='rim'?'Диски · ':'Цвет · ')+(w.r7vikTuningItemName?.(o.kind,o.item)||o.item)).value=k;
  for(const [v,t] of [['cash','Наличка'],['gold','Золото'],['vip','VIP']])add(currency,'option',t).value=v;
  const save=add(form,'button','Сохранить для игроков');
      save.dataset.r7vikSharedSave='Выбранный цвет или диск';save.type='submit';save.className='btn btn-primary btn-sm';
  const notice=add(form,'p','');notice.setAttribute('role','status');
  let chosen=null;
  function show(){
   chosen=status()?.offers.get(chooser.value)??null;
   save.disabled=!chosen;
   if(!chosen)return;
   price.value=String(chosen.price);rep.value=String(chosen.respect);currency.value=chosen.currency;active.checked=chosen.active;
  }
  chooser.addEventListener('change',()=>{notice.textContent='';show();});show();
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!chosen||!form.checkValidity()||save.disabled)return;
   const was=chosen,who=account();
   save.disabled=true;chooser.disabled=true;
   try{
    const reply=await call('r7vik_tuning_offer_update',{p_kind:was.kind,p_item:was.item,p_price:Number(price.value),p_currency:currency.value,p_respect:Number(rep.value),p_active:active.checked,p_revision:was.revision});
    if(who!==account())return;
    if(reply.saved&&reply.offer?.kind===was.kind&&reply.offer?.item===was.item){
      status()?.offers.set(key(was.kind,was.item),reply.offer);w.r7vikTuningRefreshed?.();
      notice.textContent='Сохранено на сервере.';
    }else notice.textContent='Настройки уже изменились. Загружаем актуальные условия.';
    await sync();show();
   }catch{notice.textContent='Изменение не сохранено. Проверь вход в админку и интернет.';}
   finally{save.disabled=false;chooser.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void admin());
 w.addEventListener('r7vik-tuning-view',()=>void sync());
 w.addEventListener('online',()=>void sync());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&account()&&w.r7vikTuningVisible?.())void sync();},15000);
 return {sync,status,buy};
}
