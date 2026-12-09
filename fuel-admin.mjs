const currencies=[['cash','💵 Наличные ($)'],['gold','🪙 Золото'],['vip','💎 VIP']];
const currencyOK=value=>currencies.some(([id])=>id===value);
const idOK=id=>/^(f[1-4]|f_[a-f0-9]{32})$/.test(id);
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const safeTitle=s=>typeof s==='string'&&s.length>=1&&s.length<=60&&s.trim()===s&&!/[\x00-\x1f\x7f]/u.test(s);
const valid=row=>idOK(row?.id)&&safeTitle(row.title)&&integer(row.fuel,1,100)&&currencyOK(row.currency)&&integer(row.price,0,1e9)&&typeof row.enabled==='boolean'&&integer(row.revision,0,2147483647);
export function attachV62FuelAdmin(client,w=window,d=document) {
 let current=null;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 function add(parent,tag,text,style){
  const el=d.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(style)el.style.cssText=style;
  parent.append(el);
  return el;
 }
 async function call(name,args={}){
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw Error(error.message||'Сервер заправки не подтвердил действие.');
   return data;
  }finally{w.clearTimeout(timer);}
 }
 async function mount(){
  const who=account();
  const panel=d.querySelector('[data-v62-original-section="city"]');
  if(!panel||!who||panel.dataset.v62FuelBound)return;
  const lookup=name=>panel.querySelector('#'+name+',#r7vik-v62-reference-'+name);
  const name=lookup('newFuelName'),amount=lookup('newFuelAmt'),mode=lookup('newFuelCurrency'),price=lookup('newFuelPrice'),list=lookup('adminStoreList');
  const create=[...panel.querySelectorAll('button')].find(x=>x.textContent.trim()==='+ Добавить товар бензина');
  if(!name||!amount||!mode||!price||!list||!create)return;
  panel.dataset.v62FuelBound='1';create.removeAttribute('onclick');current=panel;
  const active=()=>current===panel&&panel.isConnected&&account()===who&&
   (!panel.closest('dialog')||panel.closest('dialog').open);
  const notify=t=>{if(active())w.showToast?.(t);};
  const fields=[name,amount,mode,price,create];
  const busyFields=()=>[...fields,...list.querySelectorAll('button,input,select')];
  let busy=true,ready=false,rows=[];
  function lock(){
   if(!active())return;
   for(const e of busyFields()){
    e.disabled=busy||!ready;
    if(ready)e.removeAttribute('title');
   }
  }
  const inputStyle='background:#151923; border:1px solid var(--border); color:#fff; padding:4px 6px; border-radius:5px; font-size:11px;';
  function paint(){
   if(!active())return;
   const frag=d.createDocumentFragment();
   for(const row of rows){
    const box=add(frag,'div',undefined,'background:#0b0d12; border:1px solid var(--border); padding:6px 8px; border-radius:6px; margin-bottom:5px; font-size:11px;');
    const head=add(box,'div',undefined,'display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;');
    const item=add(head,'div','⛽ ');add(item,'strong',row.title);item.append(' (+'+row.fuel+' ⛽)');
    const remove=add(head,'button','✕','padding:2px 6px; font-size:10px;');
    remove.type='button';remove.className='btn btn-danger btn-sm';remove.setAttribute('aria-label','Удалить '+row.title);
    const grid=add(box,'div',undefined,'display:grid; grid-template-columns:1fr 1fr; gap:5px;');
    const currency=add(grid,'select',undefined,inputStyle);
    for(const [id,label] of currencies)add(currency,'option',label).value=id;
    currency.value=row.currency;currency.setAttribute('aria-label','Валюта '+row.title);
    const cost=add(grid,'input',undefined,inputStyle);cost.type='number';cost.min='0';cost.value=String(row.price);cost.setAttribute('aria-label','Цена '+row.title);
    const save=enabled=>void edit(row,{enabled,currency:enabled?currency.value:row.currency,price:enabled&&cost.value!==''?Number(cost.value):row.price});
    cost.addEventListener('change',()=>save(true));currency.addEventListener('change',()=>save(true));
    remove.addEventListener('click',()=>save(false));
   }
   list.replaceChildren(frag);lock();
  }
  async function load(){
   const data=await call('r7vik_fuel_admin_list_v62');
   if(!active())return;
   if(!Array.isArray(data?.offers)||data.offers.length>100||data.offers.some(x=>!valid(x)||!x.enabled)
     ||new Set(data.offers.map(r=>r.id)).size!==data.offers.length)throw Error('Invalid fuel offers');
   rows=data.offers;ready=true;paint();
  }
  async function edit(row,change){
   if(!active()||busy||!ready)return;
   const next={...row,...change};
   if(!valid(next)){notify('Проверь валюту и цену.');paint();return;}
   busy=true;lock();
   try{
    const reply=await call('r7vik_fuel_admin_write',{p_id:row.id,p_title:row.title,p_fuel:row.fuel,p_currency:next.currency,p_price:next.price,p_enabled:next.enabled,p_revision:row.revision});
    if(!active())return;
    if(!['saved','unchanged','conflict'].includes(reply?.result)||!valid(reply.offer)||reply.offer.id!==row.id)throw Error();
    rows=rows.map(x=>x.id===row.id?reply.offer:x).filter(x=>x.enabled);paint();
    if(reply.result==='conflict')notify('Условия изменились в другой вкладке. Проверь новые значения.');
    if(reply.result==='saved'){
     notify(next.enabled?'Условия заправки сохранены.':'Товар удалён.');
     void w.r7vikSharedTank?.refresh(true);
    }
   }catch{notify('Сервер не подтвердил изменение.');paint();}
   finally{busy=false;lock();}
  }
  const createKey='7vik:pending:fuel-admin-create:'+who;
  function request(value){
   const fingerprint=JSON.stringify(value);
   try{
    const memo=JSON.parse(w.sessionStorage.getItem(createKey)||'null');
    if(memo?.fingerprint===fingerprint&&/^[a-f0-9-]{36}$/i.test(memo?.nonce||''))return memo.nonce;
   }catch{}
   const nonce=w.crypto.randomUUID();
   try{w.sessionStorage.setItem(createKey,JSON.stringify({nonce,fingerprint}));}catch{}
   return nonce;
  }
  create.addEventListener('click',async()=>{
   if(!active()||busy||!ready)return;
   const input={p_title:name.value.trim(),p_fuel:amount.value===''?5:Number(amount.value),p_currency:mode.value,p_price:price.value===''?0:Number(price.value)};
   if(!safeTitle(input.p_title)||!integer(input.p_fuel,1,100)||!currencyOK(input.p_currency)||!integer(input.p_price,0,1e9)){
    return notify('Проверь название, количество бензина (1–100), валюту и цену.');
   }
   const p_request=request(input);busy=true;lock();
   try{
    const r=await call('r7vik_fuel_admin_create_v62',{p_request,...input});
    if(!active())return;
    if(r?.result==='capacity')return notify('Уже добавлено 100 активных товаров.');
    if(!['created','already_created'].includes(r?.result)||!valid(r.offer))throw Error();
    try{w.sessionStorage.removeItem(createKey);}catch{}
    if(r.offer.enabled&&!rows.some(x=>x.id===r.offer.id))rows.push(r.offer);
    name.value='';notify('Товар добавлен!');paint();
    void w.r7vikSharedTank?.refresh(true);
   }catch{notify('Сервер не подтвердил создание. Повтор с теми же условиями безопасен.');}
   finally{busy=false;lock();}
  });
  try{await load();}catch{notify('Не удалось открыть список товаров. Открой админку ещё раз.');}
  finally{busy=false;lock();}
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount};
}
