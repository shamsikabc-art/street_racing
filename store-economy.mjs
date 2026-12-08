const id=s=>typeof s==='string'&&/^[a-z0-9_]{2,64}$/.test(s);
const int=(n,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const walletOk=w=>w&&['cash','gold','vip'].every(k=>int(w[k]));
const offerOk=o=>o&&o.id==='bnd_vip_gold'&&typeof o.title==='string'&&typeof o.description==='string'&&
 int(o.revision)&&int(o.price,1,1000)&&int(o.cash,0,100000)&&int(o.gold,0,100)&&int(o.vip,0,20)&&int(o.fuel,0,25)&&
 typeof o.active==='boolean'&&(o.rim==null||id(o.rim));
const saleOk=o=>o&&id(o.car)&&int(o.cash)&&int(o.revision)&&typeof o.purchase==='string'&&Number.isFinite(Date.parse(o.purchase))&&typeof o.vip==='boolean';
const money=n=>'$'+n.toLocaleString('ru-RU');
const issues={maintenance:'Технический перерыв',insufficient_gold:'Не хватает золота.',choose_starter:'Сначала выбери стартовую машину.',
  unavailable:'Предложение пока недоступно.',price_changed:'Цена изменилась. Проверь новые условия.',not_owned:'Машины уже нет в гараже.',
  starter:'Стартовая машина не продаётся.',not_supported:'Этот лот не продаётся.',in_race:'Сначала закончи заезд на этой машине.',cash_limit:'Достигнут предел баланса.',
  different_request:'Подтверждение устарело. Открой предложение заново.'};

export function attachStoreEconomy(client,{account,ownerAccess=true,onWallet=()=>{},onSale=async()=>{},onInbox=()=>{},notify=()=>{},carName=id=>id,rimName=id=>id,doc=document,win=window,storage=localStorage,uuid=()=>crypto.randomUUID()}){
 const add=(to,tag,text='',cls='')=>{const el=doc.createElement(tag);el.className=cls;el.textContent=text;to.append(el);return el;};
 const button=(to,text,fn,cls='btn btn-sm btn-secondary')=>{const b=add(to,'button',text,cls);b.type='button';b.onclick=fn;return b;};
 const panels=new Map(),pending=new Map(),busy=new Set();
 const key=(who,which)=>'7vik-store-request:'+who+':'+which;
 function get(who,which){
  const k=key(who,which);
  if(pending.has(k))return pending.get(k);
  try{
   const p=JSON.parse(storage.getItem(k));
   if(p?.actor===who&&p.which===which&&p.args&&p.args.p_nonce) return p;
  }catch{}
  return null;
 }
 function keep(who,which,p){
  const k=key(who,which);pending.set(k,p);
  try{if(p)storage.setItem(k,JSON.stringify(p));else storage.removeItem(k);}catch{}
 }
 async function call(name,args={}){
  const controller=new AbortController(),timeout=win.setTimeout(()=>controller.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(controller.signal);
   if(error)throw Error();
   return data;
  }finally{win.clearTimeout(timeout);}
 }
 function ready(host,actor,stamp){return host?.isConnected&&account()===actor&&panels.get(host)===stamp;}
 async function apply(host,actor,which,p,again){
  const k=key(actor,which);
  if(!actor||account()!==actor||busy.has(k))return;
  busy.add(k);keep(actor,which,p);
  let note='';
  try{
   const sale=which==='sale';
   const r=await call(sale?'r7vik_car_buyback_sell':'r7vik_bank_bundle_buy',p.args);
   if(account()!==actor)return;
   if(['sold','already_sold','sent','already_sent'].includes(r?.result)&&walletOk(r.wallet)){
    keep(actor,which,null);onWallet(actor,r.wallet);
    if(sale){note='Машина продана. Наличные зачислены.';try{await onSale(actor);}catch{}}
    else{note='Набор доставлен в игровую почту.';onInbox();}
    notify(note);
   }else if(issues[r?.result]){keep(actor,which,null);note=issues[r.result];}
   else throw Error();
  }catch{if(account()===actor)note='Ответ не получен. Повтори проверку этой операции: повторного списания не будет.';}
  finally{busy.delete(k);if(account()===actor&&host?.isConnected)void again(host,note);}
 }
 function waiting(host,actor,which,note,again){
  const previous=get(actor,which);
  if(!previous)return false;
  add(host,'p',note||'Есть неподтверждённая операция.');
  button(host,'Проверить операцию',()=>void apply(host,actor,which,previous,again));
  return true;
 }
 function confirm(host,actor,which,args,detail,again){
  if(account()!==actor||!host.isConnected)return;
  host.replaceChildren();
  add(host,'p',detail);
  const a=button(host,'Подтвердить',()=>{
   a.disabled=true;cancel.disabled=true;
   const pending={actor,which,args:{...args,p_nonce:uuid()}};
   void apply(host,actor,which,pending,again);
  },'btn btn-green btn-sm');
  const cancel=button(host,'Отмена',()=>{if(!a.disabled)void again(host);});
 }
 async function bundle(host,note=''){
  const actor=account(),stamp={};panels.set(host,stamp);if(!host?.isConnected)return;
  host.replaceChildren();
  if(!actor){add(host,'p','Войди в онлайн-аккаунт, чтобы купить набор.');return;}
  if(waiting(host,actor,'bundle',note,bundle))return;
  const msg=add(host,'p',note||'Загружаем наборы…');
  msg.setAttribute('role','status');msg.style.cssText='font-size:11px;color:var(--muted);margin-bottom:7px';
  try{
   const r=await call('r7vik_bank_bundle_offer');
   if(!ready(host,actor,stamp))return;
   if(r?.result!=='ready'||!offerOk(r.offer)){msg.textContent=note||issues[r?.result]||'Наборы недоступны.';return;}
   const q=r.offer, card=add(host,'div','','bundle-card');card.dataset.r7vikBankDesign='';win.r7vikStyleBankDesign?.(card);
   msg.textContent=note||'Покупка за игровое золото. Набор придёт в почту.';
   const heading=add(card,'div');
   heading.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px';
   const title=add(heading,'strong');title.style.cssText='font-size:14px;color:var(--gold)';
   const badge=add(title,'span','','v56-ico v56-ico-bundle v56-ico-section');badge.setAttribute('aria-hidden','true');
   title.append(' '+q.title);
   const currency=add(heading,'span','За золото','tag');currency.style.color='var(--gold)';
   if(q.description)add(card,'p',q.description).style.cssText='font-size:11px;color:var(--muted);margin-bottom:7px';
   const tags=add(card,'div','','loc-tags');tags.style.marginBottom='9px';
   const prizes=[q.cash?'💵 +'+money(q.cash):'',q.gold?'🪙 +'+q.gold:'',q.vip?'💎 +'+q.vip+' VIP':'',q.fuel?'⛽ +'+q.fuel:'',q.rim?'🛞 '+rimName(q.rim):''];
   for(const text of prizes.filter(Boolean))add(tags,'span',text,'tag');
   button(card,'Купить за '+q.price+' 🪙',()=>{if(ready(host,actor,stamp))confirm(host,actor,'bundle',{p_id:q.id,p_revision:q.revision,p_price:q.price},
    'Купить «'+q.title+'» за '+q.price+' золота? Набор придёт в почту.',bundle);},'btn btn-green btn-sm').style.width='100%';
   add(host,'p','Наборы за реальные деньги пока недоступны.').style.cssText='font-size:11px;color:var(--muted)';
  }catch{if(ready(host,actor,stamp)){msg.textContent=note||'Не удалось загрузить наборы.';button(host,'Обновить',()=>void bundle(host));}}
 }
 async function sale(host,note=''){
  const actor=account(),stamp={};panels.set(host,stamp);if(!host?.isConnected||!actor)return;
  host.replaceChildren();
  if(waiting(host,actor,'sale',note,sale))return;
  const msg=add(host,'p',note||'Проверяем цены выкупа…');
  add(host,'p','Выкуп: 50% текущей цены, не больше половины уплаченного. Стартовые машины и покупки за VIP не продаются.','v62-admin-guide');
  try{
   const r=await call('r7vik_car_buyback_list');
   if(!ready(host,actor,stamp))return;
   if(!r?.rows||!Array.isArray(r.rows)||!r.rows.every(saleOk)){msg.textContent=note||'Нет машин, доступных для выкупа.';return;}
   msg.textContent=note||(r.rows.length?'Наличные поступят на игровой баланс.':'Нет машин, доступных для выкупа.');
   for(const q of r.rows){
    const row=add(host,'div','','card');
    add(row,'strong',carName(q.car));add(row,'p',q.vip?'VIP • не продаётся':'Выкуп: '+money(q.cash));
    if(q.cash>0&&!q.vip)button(row,'Продать за '+money(q.cash),()=>{
     if(ready(host,actor,stamp))confirm(host,actor,'sale',{p_car:q.car,p_cash:q.cash,p_revision:q.revision,p_purchase:q.purchase},
      'Продать «'+carName(q.car)+'» за '+money(q.cash)+'? Машина будет удалена из гаража.',sale);
    },'btn btn-danger btn-sm');
   }
  }catch{if(ready(host,actor,stamp)){msg.textContent=note||'Не удалось загрузить цены.';button(host,'Обновить',()=>void sale(host));}}
 }
 function admin(){
  const slot=doc.getElementById('r7vikAdminSlot-city'),actor=account();
  if(!slot||!actor||slot.querySelector('[data-r7vik-bundle-admin]'))return;
  const box=add(slot,'details');box.dataset.r7vikBundleAdmin='1';
  add(box,'summary','Набор за игровое золото');
  const msg=add(box,'p','Загружаем настройки…');msg.setAttribute('role','status');
  const fields={};
  for(const [key,label,tag,type] of [
   ['title','Название','input','text'],['description','Описание','input','text'],['active','В продаже','input','checkbox'],
   ['price','Цена, золото','input','number'],['cash','Наличные','input','number'],['gold','Золото в наборе','input','number'],
   ['vip','VIP','input','number'],['fuel','Топливо','input','number'],['rim','Диски','select','']
  ]){
   const b=add(box,'label',label+' ');b.style.display='block';
   const el=fields[key]=add(b,tag);if(type)el.type=type;
  }
  const save=button(box,'Сохранить для игроков',()=>void write(),'btn btn-primary btn-sm');
  save.dataset.r7vikSharedSave='Набор за игровое золото';save.disabled=true;
  let cfg=null;
  const current=()=>box.isConnected&&account()===actor;
  async function load(){
   try{
    const r=await call('r7vik_bank_bundle_admin_read');
    if(!current())return false;
    if(!offerOk(r?.offer)||!Array.isArray(r.rims)||!r.rims.every(id))throw Error();
    cfg=r.offer;
    fields.rim.replaceChildren();add(fields.rim,'option','Без дисков').value='';
    for(const rim of r.rims)add(fields.rim,'option',rimName(rim)).value=rim;
    for(const [k,el] of Object.entries(fields)){if(k==='active')el.checked=cfg.active;else el.value=cfg[k]??'';}
    return true;
   }catch{return false;}
  }
  async function write(){
   if(!current()||!cfg||save.disabled)return;
   const args={p_revision:cfg.revision,p_title:fields.title.value.trim(),p_description:fields.description.value.trim(),p_active:fields.active.checked,
    ...Object.fromEntries(['price','cash','gold','vip','fuel'].map(k=>['p_'+k,Number(fields[k].value)])),p_rim:fields.rim.value||null};
   const valid=offerOk({id:cfg.id,revision:cfg.revision,...Object.fromEntries(Object.entries(args).map(([k,v])=>[k.slice(2),v]))});
   if(!valid||!args.p_title||args.p_title.length>44||args.p_description.length>500||args.p_gold>=args.p_price){
    msg.textContent='Проверь цену и награды. Золота в наборе должно быть меньше его цены.';return;
   }
   save.disabled=true;
   try{
    const r=await call('r7vik_bank_bundle_admin_save',args);
    if(!current())return;
    if(r?.result==='saved'&&offerOk(r.offer)){cfg=r.offer;msg.textContent='Сохранено для всех игроков.';}
    else if(r?.result==='stale'){msg.textContent='Настройки уже изменились. Загружены новые условия.';if(!await load())cfg=null;}
    else throw Error();
   }catch{if(current())msg.textContent='Сервер не подтвердил сохранение.';}
   finally{if(current())save.disabled=!cfg;}
  }
  void load().then(ok=>{if(current()){save.disabled=!ok;msg.textContent=ok?'Реальные платежи выключены.':'Серверные настройки недоступны.';}});
 }
 if(ownerAccess)win.addEventListener('r7vik-admin-open',admin);
 return {bundle,sale};
}
