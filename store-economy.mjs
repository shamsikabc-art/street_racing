const id=s=>typeof s==='string'&&/^[a-z0-9_]{2,64}$/.test(s);
const int=(n,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const walletOk=w=>w&&['cash','gold','vip'].every(k=>int(w[k]));
const offerOk=o=>o&&(o.id==='bnd_vip_gold'||/^bnd_[a-f0-9]{32}$/.test(o.id))&&typeof o.title==='string'&&typeof o.description==='string'&&
 int(o.revision)&&int(o.price,1,1000)&&int(o.cash,0,100000)&&int(o.gold,0,100)&&int(o.vip,0,20)&&int(o.fuel,0,25)&&
 typeof o.active==='boolean'&&(o.rim==null||id(o.rim))&&(o.prize_car==null||id(o.prize_car));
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
   const r=await call('r7vik_bank_bundle_offers_v62');
   if(!ready(host,actor,stamp))return;
   if(r?.result!=='ready'||!Array.isArray(r.offers)||r.offers.length>24||!r.offers.every(offerOk)){msg.textContent=note||issues[r?.result]||'Наборы недоступны.';return;}
   msg.textContent=note||'Покупка за игровое золото. Набор придёт в почту.';
   for(const q of r.offers){
   const card=add(host,'div','','bundle-card');card.dataset.r7vikBankDesign='';win.r7vikStyleBankDesign?.(card);
   if(typeof q.image==='string'&&q.image.length<=350000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(q.image)){
    const photo=add(card,'img');photo.src=q.image;photo.alt='';photo.loading='lazy';
   }
   const heading=add(card,'div');
   heading.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px';
   const title=add(heading,'strong');title.style.cssText='font-size:14px;color:var(--gold)';
   const badge=add(title,'span','','v56-ico v56-ico-bundle v56-ico-section');badge.setAttribute('aria-hidden','true');
   title.append(' '+q.title);
   const currency=add(heading,'span','За золото','tag');currency.style.color='var(--gold)';
   if(q.description)add(card,'p',q.description).style.cssText='font-size:11px;color:var(--muted);margin-bottom:7px';
   const tags=add(card,'div','','loc-tags');tags.style.marginBottom='9px';
   const prizes=[q.cash?'💵 +'+money(q.cash):'',q.gold?'🪙 +'+q.gold:'',q.vip?'💎 +'+q.vip+' VIP':'',q.fuel?'⛽ +'+q.fuel:'',q.rim?'🛞 '+rimName(q.rim):'',q.prize_car?'🚘 '+carName(q.prize_car):''];
   for(const text of prizes.filter(Boolean))add(tags,'span',text,'tag');
   button(card,'Купить за '+q.price+' 🪙',()=>{if(ready(host,actor,stamp))confirm(host,actor,'bundle',{p_id:q.id,p_revision:q.revision,p_price:q.price},
    'Купить «'+q.title+'» за '+q.price+' золота? Набор придёт в почту.',bundle);},'btn btn-green btn-sm').style.width='100%';
   }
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
  const panel=doc.querySelector('[data-v62-original-section="city"]'),actor=account();
  if(!panel||!actor||panel.dataset.v62BundleBound)return;
  const find=name=>panel.querySelector('#'+name+',#r7vik-v62-reference-'+name);
  const controls=Object.fromEntries(['Name','Currency','Price','Cash','Gold','Vip','Fuel','CarId','RimId','Desc','ImgUrl'].map(key=>[key,find('newBundle'+key)]));
  const list=find('adminBankBundlesList');
  const create=[...panel.querySelectorAll('button')].find(x=>x.textContent.trim()==='+ Добавить набор');
  if(!list||!create||Object.values(controls).some(x=>!x))return;
  panel.dataset.v62BundleBound='1';
  const file=controls.ImgUrl.parentElement?.querySelector('input[type=file]');
  const alive=()=>account()===actor&&panel.isConnected&&(!panel.closest('dialog')||panel.closest('dialog').open);
  create.removeAttribute('onclick');
  controls.Currency.querySelector('option[value=real]')?.setAttribute('disabled','');
  controls.Currency.value='gold';
  const fields=[...Object.values(controls),create,...(file?[file]:[])];
  let rows=[],busy=true,loaded=false;
  function lock(){
   if(!alive())return;
   for(const e of [...fields,...list.querySelectorAll('button')]){
    e.disabled=busy||!loaded;
    if(loaded)e.removeAttribute('title');
   }
  }
  function say(message){if(alive())notify(message);}
  const addOpt=(root,list,label,name)=>{
   root.replaceChildren();add(root,'option',label).value='';
   for(const x of list)add(root,'option',name(x)).value=x;
  };
  const weights=q=>'Цена: '+q.price+' 🪙 • +$'+q.cash+', +'+q.gold+'🪙, +'+q.vip+'💎, +'+q.fuel+'⛽'
   +(q.prize_car?', 🚘'+q.prize_car:'')+(q.rim?', 🛞'+q.rim:'');
  function paint(){
   if(!alive())return;
   list.replaceChildren();
   if(!rows.length)add(list,'div','Наборов пока нет.').style.cssText='font-size:11px; color:var(--muted);';
   for(const q of rows){
    const card=add(list,'div');card.style.cssText='background:#0b0d12; border:1px solid var(--border); border-radius:8px; padding:7px; margin-bottom:6px; font-size:11px;';
    const head=add(card,'div');head.style.cssText='display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;';
    add(head,'strong','🎁 '+q.title).style.color='var(--gold)';
    const remove=button(head,'✕',()=>void del(q),'btn btn-danger btn-sm');
    remove.style.cssText='padding:2px 6px; font-size:10px;';
    remove.setAttribute('aria-label','Удалить набор '+q.title);
    add(card,'div',weights(q)).style.cssText='color:var(--muted); margin-bottom:3px;';
   }
   lock();
  }
  async function load(resetOptions=false){
   const r=await call('r7vik_bank_bundle_admin_list_v62');
   if(!alive())return;
   if(!Array.isArray(r?.offers)||r.offers.length>24||!r.offers.every(offerOk)||!Array.isArray(r.rims)||!r.rims.every(id)||!Array.isArray(r.cars)||!r.cars.every(id))throw Error();
   rows=r.offers;
   if(resetOptions){
    addOpt(controls.RimId,r.rims,'Нет дисков',rimName);
    addOpt(controls.CarId,r.cars,'Нет машины',carName);
   }
   loaded=true;paint();
  }
  async function del(q){
   if(!alive()||!loaded||busy)return;
   busy=true;lock();
   try{
    const r=await call('r7vik_bank_bundle_admin_remove_v62',{p_id:q.id,p_revision:q.revision,p_request:uuid()});
    if(!alive())return;
    if(!['removed','already_removed','stale'].includes(r?.result))throw Error();
    await load();
    say(r.result==='stale'?'Набор уже менялся. Показаны текущие условия.':'Набор удалён.');
   }catch{say('Сервер не подтвердил удаление.');}
   finally{busy=false;lock();}
  }
  const memoryKey='7vik:bank:v62-form:'+actor;
  async function proof(value){
   const bytes=new TextEncoder().encode(JSON.stringify(value));
   const signature=Array.from(new Uint8Array(await win.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   try{
    const old=JSON.parse(win.sessionStorage.getItem(memoryKey)||'null');
    if(old?.signature===signature&&/^[a-f0-9-]{36}$/i.test(old.nonce||''))return old.nonce;
   }catch{}
   const nonce=uuid();
   try{win.sessionStorage.setItem(memoryKey,JSON.stringify({nonce,signature}));}catch{}
   return nonce;
  }
  file?.addEventListener('change',()=>{
   if(!alive()||busy)return;
   const picked=file.files?.[0];
   if(!picked)return;
   if(!['image/png','image/jpeg','image/webp'].includes(picked.type)||picked.size>250000){
    file.value='';say('Загрузи PNG, JPEG или WebP не больше 250 КБ.');return;
   }
   busy=true;lock();
   const reader=new win.FileReader();
   reader.onload=()=>{if(alive())controls.ImgUrl.value=typeof reader.result==='string'?reader.result:'';};
   reader.onerror=()=>say('Не удалось открыть изображение.');
   reader.onloadend=()=>{busy=false;lock();};
   reader.readAsDataURL(picked);
  });
  create.addEventListener('click',async()=>{
   if(!alive()||busy||!loaded)return;
   const v=key=>controls[key].value.trim();
   const args={p_title:v('Name'),p_description:v('Desc'),p_price:Number(v('Price')),p_cash:Number(v('Cash')),p_gold:Number(v('Gold')),
    p_vip:Number(v('Vip')),p_fuel:Number(v('Fuel')),p_car:v('CarId')||null,p_rim:v('RimId')||null,p_image:v('ImgUrl')||null};
   if(v('Currency')!=='gold'||!args.p_title||args.p_title.length>44||args.p_description.length>500
     ||!int(args.p_price,1,1000)||!int(args.p_cash,0,100000)||!int(args.p_gold,0,100)||args.p_gold>=args.p_price
     ||!int(args.p_vip,0,20)||!int(args.p_fuel,0,25)
     ||!(args.p_cash+args.p_gold+args.p_vip+args.p_fuel>0||args.p_car||args.p_rim)){
    return say('Проверь цену и награды. Цена набора должна быть больше вложенного золота.');
   }
   if(args.p_image&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(args.p_image)||args.p_image.length>350000))
    return say('Для набора загрузи PNG, JPEG или WebP до 250 КБ. Внешняя ссылка не сохраняется.');
   busy=true;lock();
   try{
    const request=await proof(args);if(!alive())return;
    const r=await call('r7vik_bank_bundle_admin_create_v62',{p_request:request,...args});
    if(!alive())return;
    if(r?.result==='capacity')return say('В банке уже 24 активных набора.');
    if(!['created','already_created'].includes(r?.result)||!offerOk(r.offer))throw Error();
    try{win.sessionStorage.removeItem(memoryKey);}catch{}
    controls.Name.value='';controls.ImgUrl.value='';if(file)file.value='';
    await load();say('🎁 Набор «'+args.p_title+'» добавлен!');
   }catch{say('Сервер не подтвердил создание. Можно повторить с теми же данными.');}
   finally{busy=false;lock();}
  });
  void load(true).catch(()=>say('Не удалось загрузить наборы.')).finally(()=>{busy=false;lock();});
 }
 if(ownerAccess)win.addEventListener('r7vik-admin-open',admin);
 return {bundle,sale};
}
