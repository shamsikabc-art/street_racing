const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const quote=x=>integer(x?.price,1,100)&&integer(x?.revision,0,2147483647);
const offer=x=>quote(x)&&integer(x.reels,1,3)&&integer(x.cash_small,1,100000)&&integer(x.cash_large,x.cash_small,1000000)&&integer(x.chance,1,99);
const ticket=x=>quote(x)&&typeof x.id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x.id);
const okayWallet=w=>['cash','gold','vip'].every(k=>Number.isSafeInteger(w?.[k])&&w[k]>=0);
const writeResults=['spun','already_applied','unavailable','price_changed','choose_starter','insufficient_vip','cash_limit','different_request'];
export function createVipCase(client,{get,updateWallet,storage=localStorage,uuid=()=>globalThis.crypto.randomUUID()}){
 const key=u=>'7vik-vip-case:'+u;
 let busy=false;
 function pending(u=get()){
  if(!u)return null;
  try{const x=JSON.parse(storage.getItem(key(u)));return ticket(x)?x:null;}catch{return null;}
 }
 async function call(name,args={}){
  const {data,error}=await client.rpc(name,args);
  if(error||!data)throw Error('VIP-кейс недоступен');
  return data;
 }
 return {
  pending,call,
  async spin(value,owner){
   if(busy||!owner||owner!==get()||!quote(value))return {result:'not_ready'};
   busy=true;
   try{
    const old=pending(owner);
    if(ticket(value)&&old&&value.id!==old.id)return {result:'not_ready'};
    const req=ticket(value)?value:old??{id:uuid(),price:value.price,revision:value.revision};
    if(!ticket(req))throw Error('Некорректная попытка');
    storage.setItem(key(owner),JSON.stringify(req));
    const data=await call('r7vik_vip_case_spin',{p_ticket:req.id,p_price:req.price,p_revision:req.revision});
    if(!writeResults.includes(data.result))throw Error('Нет подтверждения результата');
    const won=['spun','already_applied'].includes(data.result);
    if(won&&(!okayWallet(data.wallet)||!Array.isArray(data.prizes)||!integer(data.prizes.length,1,3)||!data.prizes.every(x=>integer(x,1,1000000))))throw Error('Нет подтверждения приза');
    if(pending(owner)?.id===req.id)storage.removeItem(key(owner));
    if(won&&owner===get())updateWallet(owner,data.wallet);
    return {...data,paid:req.price};
   }finally{busy=false;}
  }
 };
}
export function attachVipCase(client,w=window,d=document){
 const get=()=>w.r7vikBankAdminAccount?.()??null;
 const api=createVipCase(client,{get,updateWallet:(u,bal)=>w.r7vikCloudQuestWallet?.(u,bal)});
 const add=(parent,tag,text)=>{
  const e=d.createElement(tag);if(text!==undefined)e.textContent=text;parent.appendChild(e);return e;
 };
 const id=x=>d.getElementById(x);
 const money=n=>'$'+n.toLocaleString('ru-RU');
 let mounting=null;
 let countMemo=null;
 w.r7vikReadBankCounts=async box=>{
  const owner=get();if(!owner||!box)return;
  const nodes=[...box.querySelectorAll('[data-r7vik-bank-count]')];
  if(!nodes.length)return;
  const request=(name,expected)=>api.call(name).then(x=>x?.result==='ready'&&expected(x.offer)?1:0).catch(()=>null);
  if(countMemo?.owner!==owner||Date.now()-countMemo?.at>12000){
   countMemo={owner,at:Date.now(),work:Promise.all([request('r7vik_vip_case_read',offer),
    request('r7vik_bank_bundle_offer',q=>q?.active===true)])};
  }
  const [cases,bundles]=await countMemo.work;
  if(get()!==owner)return;
  for(const node of nodes){
   const count=node.dataset.r7vikBankCount==='cases'?cases:bundles;
   if(node.isConnected&&count!==null)node.textContent=String(count);
  }
 };
 function result(data){
  const modal=id('caseSpinModal'),reels=id('caseReelsContainer'),list=id('caseSpinRewardsList'),close=id('caseSpinCloseBtn');
  if(!modal||!reels||!list||!close)return;
  id('caseSpinTitle').textContent='🎰 VIP-кейс';
  id('caseSpinCostBadge').textContent=data.paid+' VIP';
  id('caseSpinSub').textContent=data.result==='already_applied'?'Ранее подтверждённый результат. Повторного списания нет.':(data.mail_id?'Выигрыш в игровой почте.':'Призы зачислены на баланс.');
  reels.replaceChildren();
  list.replaceChildren();
  data.prizes.forEach((v,i)=>{
   const row=add(reels,'div');row.className='case-reel-viewport';
   row.style.cssText='height:104px;margin:7px 0;display:grid;place-items:center';
   const card=add(row,'div','💵 '+money(v));card.className='case-reel-item rarity-cash winner';
   if(data.result==='spun'&&!w.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    card.animate?.([{transform:'translateX(-150px)',opacity:0},{transform:'translateX(10px)',opacity:1},{transform:'translateX(0)',opacity:1}],{duration:420+i*120,easing:'ease-out'});
   }
   add(list,'span','Барабан '+(i+1)+': '+money(v));
  });
  id('caseSpinResultBox').style.display='block';
  close.disabled=false;close.textContent='Готово';
  modal.classList.add('active');
 }
 async function mount(host){
  const owner=get();
  if(!host||mounting?.host===host)return;
  const token={host};mounting=token;
  host.replaceChildren();
  const card=add(host,'div');card.className='bundle-card';card.style.borderColor='var(--gold)';card.dataset.r7vikBankDesign='';w.r7vikStyleBankDesign?.(card);
  const heading=add(card,'div');heading.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px';
  const title=add(heading,'strong');title.style.cssText='font-size:14px;color:var(--gold)';
  const badge=add(title,'span');badge.className='v56-ico v56-ico-case v56-ico-section';badge.setAttribute('aria-hidden','true');
  title.append(' VIP-кейс');
  const status=add(card,'p','Проверяем условия…');status.setAttribute('role','status');status.style.cssText='font-size:11px;color:var(--muted);margin-bottom:7px';
  const active=()=>host.isConnected&&get()===owner&&mounting===token;
  if(!owner){status.textContent='Войди через Google, чтобы открыть VIP-кейс.';return;}
  let x=api.pending(owner);
  try{
   if(!x){
    const r=await api.call('r7vik_vip_case_read');
    if(r?.result==='ready'&&offer(r.offer))x=r.offer;
   }
   if(!active())return;
   if(!x){status.textContent='VIP-кейс пока закрыт.';return;}
   status.textContent=ticket(x)?'Можно восстановить результат без повторного списания.':'Призы на каждом барабане:';
   if(!ticket(x)){
    const count=add(heading,'span');count.className='tag';count.style.color='var(--nitro)';
    const dial=add(count,'span');dial.className='v56-ico v56-ico-roulette';dial.setAttribute('aria-hidden','true');
    count.append(' '+x.reels+(x.reels===1?' награда':' награды'));
    const tags=add(card,'div');tags.className='loc-tags';tags.style.marginBottom='8px';
    for(const [amount,chance] of [[x.cash_small,100-x.chance],[x.cash_large,x.chance]]){
     const prize=add(tags,'span','💵 '+money(amount)+' ('+chance+'%)');prize.className='tag';prize.style.color='var(--green)';
    }
   }
   const button=add(card,'button',ticket(x)?'Проверить прошлое открытие':'Открыть кейс за '+x.price+' 💎');
   button.type='button';button.className='btn btn-primary btn-sm';button.style.width='100%';
   if(!ticket(x)){
    const bIcon=d.createElement('span');bIcon.className='v56-ico v56-ico-case v56-ico-section';bIcon.setAttribute('aria-hidden','true');
    button.prepend(bIcon,' ');
   }
   button.addEventListener('click',async()=>{
    if(!active()||button.disabled)return;
    const pending=api.pending(owner);
    // One explicit click spends the quoted earned VIP; retry never creates a new draw.
    button.disabled=true;button.textContent='Проверяем…';
    try{
     const data=await api.spin(pending??x,owner);
     if(get()!==owner)return;
     if(['spun','already_applied'].includes(data.result)){if(data.mail_id)void w.r7vikRefreshServerMail?.(true);if(typeof w.r7vikShowOriginalVipReels==='function')w.r7vikShowOriginalVipReels(data,offer(x)?x:null,owner);
      else result(data);
      return;}
     if(!active())return;
     status.textContent=({unavailable:'Кейс сейчас закрыт.',price_changed:'Цена или призы изменились. Обнови условия.',choose_starter:'Сначала выбери стартовую машину.',insufficient_vip:'Не хватает VIP.',cash_limit:'Достигнут лимит наличных.'})[data.result]||'Открытие не подтверждено.';
     button.replaceWith(Object.assign(d.createElement('button'),{type:'button',className:'btn btn-secondary btn-sm',textContent:'Обновить условия',onclick:()=>{mounting=null;void mount(host);}}));
    }catch{
     if(!active())return;
     status.textContent=api.pending(owner)?'Ответ не получен. Проверь прошлое открытие, чтобы не списать VIP повторно.':'Не удалось начать открытие.';
     button.textContent=api.pending(owner)?'Проверить прошлое открытие':'Повторить';button.disabled=false;
    }
   });
  }catch{if(active()){status.textContent='Не удалось получить условия. Открой раздел заново.';mounting=null;}}
 }
 async function admin(){
  const target=(d.querySelector?.('#r7vik-v62-adm-city [data-v62-service-anchor=vip]')??id('r7vikAdminSlot-city')),owner=get();
  if(!target||!owner)return;
  target.querySelector('#r7vikVipCaseAdmin')?.remove();
  const host=add(target,'details');host.id='r7vikVipCaseAdmin';
  add(host,'summary','Рулетка: VIP-кейс');
  add(host,'p','Цена только в игровых VIP. Вероятность указана для одного барабана. Для игроков должны быть включены «Весь банк» и «Кейсы».');
  const status=add(host,'p','Загружаем настройки…');status.setAttribute('role','status');
  const alive=()=>host.isConnected&&get()===owner;
  let row;
  try{row=await api.call('r7vik_vip_case_admin_read');if(!alive())return;if(!offer(row)||typeof row.enabled!=='boolean')throw Error();}
  catch{if(alive())status.textContent='Не удалось получить настройки.';return;}
  status.textContent='';
  const form=add(host,'form'),inputs={};
  for(const [k,label,min,max] of [['price','Цена, VIP',1,100],['reels','Барабанов',1,3],['cash_small','Обычный приз, наличные',1,100000],['cash_large','Крупный приз, наличные',1,1000000],['chance','Шанс крупного приза, %',1,99]]){
   const b=add(form,'label',label+' ');b.style.cssText='display:flex;align-items:center;gap:6px;margin:7px 0';
   const field=add(b,'input');field.type='number';field.min=String(min);field.max=String(max);field.step='1';field.required=true;field.style.maxWidth='100px';inputs[k]=field;
  }
  const enabled=add(add(form,'label','Кейс включён '),'input');enabled.type='checkbox';
  const save=add(form,'button','Сохранить настройки');
      save.dataset.r7vikSharedSave='Настройки VIP-кейса';save.type='submit';save.className='btn btn-primary btn-sm';
  const paint=()=>{for(const [k,f] of Object.entries(inputs))f.value=String(row[k]);enabled.checked=row.enabled;};
  paint();
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!alive()||save.disabled||!form.checkValidity())return;
   const val=k=>Number(inputs[k].value);
   if(val('cash_large')<val('cash_small')){status.textContent='Крупный приз не должен быть меньше обычного.';return;}
   save.disabled=true;status.textContent='Сохраняем…';
   try{
    const x=await api.call('r7vik_vip_case_admin_save',{p_enabled:enabled.checked,p_price:val('price'),p_reels:val('reels'),p_small:val('cash_small'),p_large:val('cash_large'),p_chance:val('chance'),p_revision:row.revision});
    if(!alive())return;
    if(!['saved','stale'].includes(x.result)||!offer(x.offer)||typeof x.offer.enabled!=='boolean')throw Error();
    row=x.offer;paint();
    status.textContent=x.result==='saved'?'Сохранено на сервере.':'Другая сессия уже изменила настройки. Загружены новые значения.';
    if(x.result==='saved')w.r7vikRefreshVipCasePanel?.();
   }catch{if(alive())status.textContent='Сервер не подтвердил сохранение.';}
   finally{if(alive())save.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void admin());
 w.r7vikMountVipCase=()=>void mount(id('r7vikVipCasePanel'));
}
