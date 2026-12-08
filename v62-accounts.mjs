const originalProfile={"source_sha256":"190a15ef8153bde4b1981917562f6737ff649d27217a0494fd8b5b17079f3b3e","selector":{"container":"background:#0b0d12; border:1px solid var(--gold); border-radius:8px; padding:8px; margin-bottom:10px;","label":["display:block; font-size:11px; font-weight:700; color:var(--gold); margin-bottom:5px;","👤 Выбранный аккаунт для улучшения и открытия:"],"style":"width:100%; background:#151923; border:1px solid var(--border); color:#fff; padding:7px 9px; border-radius:8px; font-size:12px;"},"grid":"display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;","actions":[{"className":"btn btn-green btn-sm","style":"","label":"+$50,000"},{"className":"btn btn-secondary btn-sm","style":"color:var(--gold);","label":"+100 Золота"},{"className":"btn btn-secondary btn-sm","style":"","label":"Макс. тюнинг"},{"className":"btn btn-secondary btn-sm","style":"","label":"Открыть все авто"},{"className":"btn btn-secondary btn-sm","style":"color:var(--gold);","label":"🔄 Обновить контракты"},{"className":"btn btn-secondary btn-sm","style":"color:var(--nitro);","label":"⚙️ АКПП: —"},{"className":"btn btn-secondary btn-sm","style":"color:#38bdf8;","label":"🔧 Открыть все запчасти"},{"className":"btn btn-secondary btn-sm","style":"color:#c084fc;","label":"🔓 Открыть весь прогресс"},{"className":"btn btn-danger btn-sm","style":"","label":"🔄 Полный сброс аккаунта"}],"unlock":{"container":"background:#0b0d12; border:1px solid var(--border); border-radius:8px; padding:8px; margin-bottom:10px;","headings":[["font-size:11px; font-weight:700; color:#38bdf8; margin-bottom:6px;","🔧 Открыть запчасти по отдельности"],["font-size:11px; font-weight:700; color:#c084fc; margin:8px 0 6px;","🔓 Открыть разделы по отдельности"]],"grids":["display:grid; grid-template-columns:1fr 1fr; gap:5px;","display:grid; grid-template-columns:1fr 1fr; gap:5px;"],"buttonStyle":"font-size:10px; padding:5px 6px;","parts":["Чип тюнинг","Турбина","Трансмиссия","Карбоновые запчасти","Полуслики","Баллон закиси N2O"],"features":["Тюнинг","Заправка","Цвет и диски","Нитро (N2O)","Банк / Золото","АКПП"]},"fields":[["cash","Наличные ($)"],["gold","Золото (🪙)"],["vip","Валюта VIP (💎)"],["fuel","Бензин (⛽)"],["respect","Респект (★)"]]};
const unlockPartKeys=['part:engine','part:turbo','part:transmission','part:weight','part:tires','part:nitro'];
const unlockFeatureKeys=['tuning','fuel','style','nitro','gold','autoGearbox'];
const unlockKeys=[...unlockPartKeys,...unlockFeatureKeys];
const unlockReady=x=>Number.isSafeInteger(x?.revision)&&x.revision>=0&&unlockKeys.every(k=>typeof x.flags?.[k]==='boolean');
function mountOriginalProfile(host,add){
 const style=(node,css)=>(node.style.cssText=css,node);
 const id=(node,s)=>(node.id='r7vik-v62-profile-'+s,node);
 const selection=style(id(add(host,'div'),'selection'),originalProfile.selector.container);
 const label=style(add(selection,'label',originalProfile.selector.label[1]),originalProfile.selector.label[0]);
 const select=style(id(add(selection,'select'),'player'),originalProfile.selector.style);
 label.setAttribute('for',select.id);
 const options=new Set();
 const option=(value,title)=>{if(options.has(value))return;options.add(value);add(select,'option',title).value=value;};
 option('','Выбери аккаунт');select.disabled=true;
 const grid=style(id(add(host,'div'),'quick'),originalProfile.grid);
 const unavailable='Действие пока недоступно в сетевой версии.';
 const fast=originalProfile.actions.map((meta,i)=>{
  const b=style(id(add(grid,'button',meta.label),'action-'+i),meta.style);
  b.className=meta.className;b.type='button';b.disabled=true;
  if(i>=2)b.title=unavailable;
  if(i===8)b.title='Только проверка: сброс недоступен, данные не удаляются.';
  return b;
 });
 const locks=style(id(add(host,'div'),'locks'),originalProfile.unlock.container);
 const unlockButtons={};
 [originalProfile.unlock.parts,originalProfile.unlock.features].forEach((list,i)=>{
  const [css,heading]=originalProfile.unlock.headings[i];
  style(add(locks,'div',heading+':'),css);
  const panel=style(add(locks,'div'),originalProfile.unlock.grids[i]);
  for(let n=0;n<list.length;n++){
   const name=list[n],key=(i===0?unlockPartKeys:unlockFeatureKeys)[n];
   const b=style(add(panel,'button','🔒 '+name),originalProfile.unlock.buttonStyle);
   b.type='button';b.className='btn btn-secondary btn-sm';b.disabled=true;b.title=unavailable;
   unlockButtons[key]={b,name};
  }
 });
 const form=id(add(host,'form'),'resources');
 const fields=add(form,'div');fields.className='admin-grid-2';
 const inputs={};
 for(const [key,title] of originalProfile.fields){
  const field=add(fields,'div');field.className='form-group';
  const l=add(field,'label',title);
  const x=id(add(field,'input'),key);
  l.setAttribute('for',x.id);x.type='number';x.min='0';x.step='1';x.disabled=true;
  if(key==='fuel')x.title=unavailable;
  inputs[key]=x;
 }
 const save=id(add(form,'button','Проверить изменение'),'check');
 save.className='btn btn-primary btn-sm';save.type='submit';save.disabled=true;
 const support=['cash','gold','vip','fuel','respect'];
 function setReady(player,busy){
  select.disabled=options.size<=1||busy;
  for(const b of fast.slice(0,2))b.disabled=!player||busy;
  fast[8].disabled=!player||busy;
  const flags=player?.unlockState?.flags;
  for(const [key,{b,name}] of Object.entries(unlockButtons)){
   const on=flags?.[key]===true;
   b.textContent=(on?'✅ ':'🔒 ')+name;
   b.className='btn '+(on?'btn-green':'btn-secondary')+' btn-sm';
   b.disabled=!flags||busy;b.title=flags?'':unavailable;
  }
  for(const i of [2,3,5,6,7]){fast[i].disabled=!flags||busy;fast[i].title=flags?'':unavailable;}
  const contractsReady=Number.isSafeInteger(player?.contractRevision)&&player.contractRevision>=0;
  fast[4].disabled=!contractsReady||busy;fast[4].title=contractsReady?'':unavailable;
  fast[5].textContent='⚙️ АКПП: '+(flags?(flags.autoGearbox?'ВКЛ':'ВЫКЛ'):'—');
  for(const k of support){
   inputs[k].disabled=!player||!amount(player[k])||busy;
   if(k==='fuel')inputs[k].title=amount(player?.fuel)?'До 250 единиц общего бака.':'Общий бак недоступен.';
  }
  save.disabled=!player||busy;
 }
 function fill(player){
  if(player){option(player.id,player.nick);select.value=player.id;}
  for(const k of support)inputs[k].value=amount(player?.[k])?String(player[k]):'';
 }
 function changes(player){
  return support.filter(k=>amount(player[k])&&inputs[k].value!==String(player[k]))
   .map(k=>[k,/^[0-9]+$/.test(inputs[k].value)?Number(inputs[k].value)-player[k]:NaN]);
 }
 return {select,option,fast,form,setReady,fill,changes,unlockButtons};
}

const labels=Object.freeze({cash:'Наличные',gold:'Золото',vip:'VIP',fuel:'Бензин',respect:'Респект'});
const maxDelta=Object.freeze({cash:1000000,gold:10000,vip:10000,fuel:250,respect:100000});
const nickPattern=/^[A-Za-z0-9_]{3,24}$/;
const uuidPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const amount=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const format=n=>Number(n).toLocaleString('ru-RU');
const isRow=x=>x&&typeof x.id==='string'&&typeof x.nick==='string'&&uuidPattern.test(x.id)&&nickPattern.test(x.nick);
const isPlayer=x=>isRow(x)&&Object.keys(labels).every(k=>k==='fuel'?(x[k]==null||(amount(x[k])&&x[k]<=250)):amount(x[k]));
export function attachV62Accounts(client,w=window,d=document){
 let recovery=null;
 function mount(){
  const accounts=d.getElementById('r7vikAdminSlot-accounts'), profile=d.getElementById('r7vikAdminSlot-player');
  const actor=w.r7vikBankAdminAccount?.();
  if(!actor||!accounts||!profile||d.getElementById('r7vikV62PlayerList'))return;
  if(recovery?.actor!==actor)recovery=null;
  const make=(tag,label)=>{const e=d.createElement(tag);if(label)e.textContent=label;return e;};
  const add=(parent,tag,label)=>parent.appendChild(make(tag,label));
  const status=(parent,label)=>{const p=add(parent,'p',label);p.setAttribute('role','status');return p;};
  const button=(parent,label,fn,primary=false)=>{
   const b=add(parent,'button',label);b.type='button';b.className='btn btn-sm '+(primary?'btn-primary':'btn-secondary');
   b.addEventListener('click',fn);return b;
  };
  const lookup=add(accounts,'div');lookup.id='r7vikV62PlayerList';
  const edit=add(profile,'div');edit.id='r7vikV62PlayerEditor';
  const active=()=>lookup.isConnected&&edit.isConnected&&w.r7vikBankAdminAccount?.()===actor;
  const listForm=add(lookup,'form');
  const label=add(listForm,'label','Ник игрока ');
  const search=add(label,'input');search.maxLength=24;search.pattern='[A-Za-z0-9_]{0,24}';search.autocomplete='off';
  const submit=add(listForm,'button','Найти');submit.type='submit';submit.className='btn btn-sm btn-primary';
  const listStatus=status(lookup,'Загружаем игроков…');
  const results=add(lookup,'ul');
  const more=button(lookup,'Показать ещё',()=>void list(false));more.hidden=true;
  const patch=add(edit,'form');patch.hidden=true;patch.style.display='none';
  const resource=add(add(patch,'label','Ресурс '),'select');
  for(const [k,v] of Object.entries(labels))add(resource,'option',v).value=k;
  const delta=add(add(patch,'label','Изменение (+ или −) '),'input');delta.type='number';delta.step='1';delta.required=true;
  const preview=add(patch,'button','Проверить изменение');preview.type='submit';preview.className='btn btn-sm btn-primary';
  const view=mountOriginalProfile(edit,add);
  const playerStatus=status(edit,'Выбери игрока. Остальные настройки пока недоступны на сервере.');
  playerStatus.style.cssText='font-size:11px;color:var(--muted);margin:7px 0;';
  const values=add(edit,'div');values.style.display='none';
  const resetPreview=add(edit,'section');resetPreview.id='r7vik-v62-reset-preview';resetPreview.hidden=true;
  const closeResetPreview=()=>{resetPreview.hidden=true;resetPreview.replaceChildren();};

  const review=add(edit,'div');review.hidden=true;
  const reviewLabel=status(review,'');
  const confirm=button(review,'Подтвердить изменение',()=>void apply(),true);
  const cancel=button(review,'Отмена',()=>{if(!recovery&&!saving)closeReview();});
  let pending=null,saving=false,listing=0,loading=0,selected=null,next=null,term='';
  function closeReview(){pending=null;review.hidden=true;patch.hidden=!selected;view.setReady(selected,false);}
  async function rpc(name,args={}){
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),7500);
   try{
    const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
    if(error)throw Error('Сервер не подтвердил операцию.');
    return data;
   }finally{clearTimeout(timer);}
  }
  async function list(reset){
   if(reset){term=search.value.trim();next=null;results.replaceChildren();more.hidden=true;}
   if(!/^[A-Za-z0-9_]{0,24}$/.test(term)){listStatus.textContent='Используй латиницу, цифры и подчёркивание.';return;}
   const serial=++listing,oldNext=next;
   listStatus.textContent='Загружаем игроков…';more.disabled=true;
   try{
    const x=await rpc('r7vik_admin_player_list',{p_search:term,p_after:oldNext||''});
    if(!active()||serial!==listing)return;
    if(!Array.isArray(x?.players)||!x.players.every(isRow))throw Error();
    next=nickPattern.test(x.next||'')?x.next:null;
    for(const row of x.players){
     view.option(row.id,row.nick);
     const li=add(results,'li');
     add(li,'span',row.nick+' ');
     button(li,'Открыть профиль',()=>{
      if(saving||recovery){listStatus.textContent='Сначала проверь результат предыдущего изменения.';return;}
      d.getElementById('r7vik-v62-adm-tab-player')?.click();
      void select(row.id);
     });
    }
    const own=actor.startsWith('online_')?actor.slice(7):actor;
    if(reset&&!term&&!selected&&!loading&&!pending&&!recovery&&x.players.some(row=>row.id===own))void select(own);
    view.setReady(selected,!!(pending||recovery||saving));
    more.hidden=!next;
    listStatus.textContent=results.children.length?'':'Игроки не найдены.';
   }catch{if(active()&&serial===listing)listStatus.textContent='Не удалось загрузить список игроков.';}
   finally{if(active()&&serial===listing)more.disabled=false;}
  }
  async function select(id){
   const serial=++loading;
   closeResetPreview();
   selected=null;patch.hidden=true;closeReview();values.replaceChildren();view.fill(null);view.setReady(null,true);
   playerStatus.textContent='Читаем профиль с сервера…';
   try{
    const [x,unlocks,contractRevision]=await Promise.all([
     rpc('r7vik_admin_player_get',{p_target:id}),
     rpc('r7vik_admin_player_unlocks_get',{p_target:id}).catch(()=>null),
     rpc('r7vik_admin_contract_refresh_revision',{p_target:id}).catch(()=>null)
    ]);
    if(!active()||serial!==loading)return;
    if(!isPlayer(x)||x.id!==id)throw Error();
    selected={...x,contractRevision,unlockState:unlockReady(unlocks)?unlocks:null};delta.value='';patch.hidden=false;view.fill(selected);view.setReady(selected,false);
    playerStatus.textContent='Игрок: '+x.nick;
    values.replaceChildren(...Object.entries(labels).map(([k,v])=>make('p',v+': '+(amount(x[k])?format(x[k]):'недоступно'))));
   }catch{if(active()&&serial===loading){playerStatus.textContent='Профиль недоступен.';view.setReady(null,false);}}
  }
  function showReview(request,retry){
   patch.hidden=true;review.hidden=false;cancel.disabled=retry;view.setReady(selected,true);
   confirm.textContent=retry?'Проверить результат ещё раз':'Подтвердить изменение';
   reviewLabel.textContent=request.nick+' · '+labels[request.args.p_resource]+': '+format(request.args.p_expected)+' → '+format(request.args.p_expected+request.args.p_delta)
    +(retry?' · повторяем тот же запрос, без нового начисления.':'');
   review.scrollIntoView?.({block:'nearest'});confirm.focus?.({preventScroll:true});
  }
  function makeReview(e){
   e.preventDefault();
   const text=delta.value;
   if(!/^-?[0-9]+$/.test(text))return;
   makeReviewFor(resource.value,Number(text));
  }
  function makeReviewFor(k,n){
   if(!active()||saving||pending||recovery||!selected||!Object.hasOwn(labels,k)||!amount(selected[k]))return;
   if(k==='fuel'&&Number.isSafeInteger(n)&&(selected[k]+n<0||selected[k]+n>250)){
    playerStatus.textContent='Укажи от 0 до 250 единиц бензина.';return;
   }
   if(!Number.isSafeInteger(n)||n===0||Math.abs(n)>maxDelta[k]||!amount(selected[k]+n)){
    playerStatus.textContent='Введи ненулевое целое изменение в пределах '+format(maxDelta[k])+', без ухода в минус.';
    return;
   }
   if(!w.crypto?.randomUUID){playerStatus.textContent='Изменения требуют защищённого соединения.';return;}
   pending={actor,nick:selected.nick,args:{p_target:selected.id,p_resource:k,p_delta:n,p_expected:selected[k],p_request:w.crypto.randomUUID(),p_epoch:selected.resetEpoch}};
   showReview(pending,false);
  }
  async function apply(){
   const request=pending||recovery;
   if(!active()||!request||request.actor!==actor||saving)return;
   saving=true;confirm.disabled=true;cancel.disabled=true;recovery=request;
   let outcome;
   try{
    const x=await rpc('r7vik_admin_player_adjust_epoch',request.args);
    outcome=x?.status;
    if(!['applied','already_applied','stale','out_of_range','request_conflict','not_found','disabled','stale_profile','busy'].includes(outcome))throw Error();
    if(recovery===request)recovery=null;
   }catch{
    if(active()){
     showReview(request,true);
     playerStatus.textContent='Неясно, дошло ли подтверждение. Проверь тот же запрос; новый не создаём.';
    }
    return;
   }finally{
    saving=false;
    if(active())confirm.disabled=false;
   }
   if(!active())return;
   await select(request.args.p_target);
   if(!active())return;
   const committed=outcome==='applied'||outcome==='already_applied';
   if(committed)w.dispatchEvent(new Event('r7vik-player-resources-updated'));
   if(selected?.id!==request.args.p_target)return;
   if(committed){
    playerStatus.textContent='Сохранено на сервере · '+request.nick+'.';
   }else if(outcome==='stale_profile'){
    playerStatus.textContent='Профиль изменился после сброса. Проверь данные и подтверди изменение заново.';
   }else if(outcome==='busy'){
    playerStatus.textContent='Профиль занят. Открой обновлённый профиль и повтори при необходимости.';
   }else if(outcome==='stale'){
    playerStatus.textContent='Значение уже изменилось. Проверь обновлённые данные.';
   }else if(outcome==='disabled'){
    playerStatus.textContent='Общий бак сейчас недоступен.';
   }else if(outcome==='out_of_range'){
    playerStatus.textContent='Изменение выходит за допустимые пределы.';
   }else{
    playerStatus.textContent='Изменение не сохранено.';
   }
  }
  view.select.addEventListener('change',()=>{
   if(!active()||saving||pending||recovery)return;
   const target=view.select.value;
   if(uuidPattern.test(target))void select(target);
   else{loading++;selected=null;closeResetPreview();closeReview();view.fill(null);playerStatus.textContent='Выбери игрока.';}
  });
  async function changeUnlock(operation,feature=null){
   const profile=selected, current=profile?.unlockState;
   if(!active()||!current||saving||pending||recovery)return;
   saving=true;view.setReady(profile,true);
   const p={p_target:profile.id,p_operation:operation,p_feature:feature,
     p_enabled:feature===null?null:!current.flags[feature],p_revision:current.revision};
   try{
    const result=await rpc('r7vik_admin_player_unlocks_write',p);
    if(!['saved','conflict'].includes(result?.result)||!unlockReady(result.state))throw Error();
    if(!active()||selected!==profile)return;
    const committed=result.result==='saved';
    if(committed)w.dispatchEvent(new Event('r7vik-player-resources-updated'));
    // Re-read respect after the original bulk progress action sets a 500 floor.
    if(committed&&operation==='all_progress')await select(profile.id);
    else profile.unlockState=result.state;
    if(active())playerStatus.textContent=committed?'Сохранено на сервере · '+profile.nick+'.':'Настройки изменились в другом окне. Обновил значения.';
   }catch{
    if(active()&&selected===profile){
     await select(profile.id);
     if(active())playerStatus.textContent='Не удалось подтвердить изменение. Показаны данные сервера.';
    }
   }finally{saving=false;if(active())view.setReady(selected,false);}
  }
  for(const [key,{b}] of Object.entries(view.unlockButtons))b.addEventListener('click',()=>void changeUnlock('single',key));
  view.fast[2].addEventListener('click',()=>void changeUnlock('max_tune'));
  view.fast[3].addEventListener('click',async()=>{
   const p=selected;
   if(!active()||!p?.unlockState||saving||pending||recovery||!w.crypto?.randomUUID)return;
   if(!w.confirm('Открыть все доступные модели для «'+p.nick+'»? Баланс и покупки не изменятся.'))return;
   saving=true;view.setReady(p,true);
   const request={p_target:p.id,p_revision:p.unlockState.revision,p_request:w.crypto.randomUUID()};
   try{
    const x=await rpc('r7vik_admin_player_grant_cars',request);
    if(!['saved','already_saved','unchanged','conflict'].includes(x?.result)||!unlockReady(x.state))throw Error();
    if(!active()||selected!==p)return;
    p.unlockState=x.state;
    const committed=['saved','already_saved'].includes(x.result)&&Number.isSafeInteger(x.count)&&x.count>0;
    if(committed)w.dispatchEvent(new Event('r7vik-player-resources-updated'));
    playerStatus.textContent=committed?p.nick+' · добавлено машин: '+x.count+'.':
      x.result==='conflict'?'Настройки изменились в другом окне. Обновил значения.':'Все доступные модели уже есть у игрока.';
   }catch{
    if(active()&&selected===p){
     await select(p.id);
     if(active())playerStatus.textContent='Не удалось подтвердить выдачу. Повторное нажатие не добавит дубликаты.';
    }
   }finally{saving=false;if(active())view.setReady(selected,false);}
  });

  let retryContract=null;
  view.fast[4].addEventListener('click',async()=>{
   const p=selected;
   if(!active()||!Number.isSafeInteger(p?.contractRevision)||p.contractRevision<0||saving||pending||recovery||!w.crypto?.randomUUID)return;
   const request=retryContract?.p_target===p.id?retryContract:
    {p_target:p.id,p_revision:p.contractRevision,p_request:w.crypto.randomUUID()};
   retryContract=request;saving=true;view.setReady(p,true);
   try{
    const x=await rpc('r7vik_admin_contract_refresh',request);
    if(!['refreshed','already_refreshed','conflict'].includes(x?.result)||!Number.isSafeInteger(x.revision)||x.revision<0)throw Error();
    if(!active()||selected!==p)return;
    retryContract=null;p.contractRevision=x.revision;
    if(x.result==='conflict'){
     playerStatus.textContent='Контракты уже обновлялись в другом окне. Можно повторить.';
    }else{
     playerStatus.textContent='Контракты сверены с сервером · '+p.nick+'. Принятые задания и прогресс сохранены.';
     if(actor===p.id||actor==='online_'+p.id)w.dispatchEvent(new Event('r7vik-live-quests-saved'));
    }
   }catch{
    if(active()&&selected===p)playerStatus.textContent='Сервер не подтвердил обновление. Повтори тот же запрос.';
   }finally{saving=false;if(active())view.setReady(selected,false);}
  });
  view.fast[5].addEventListener('click',()=>void changeUnlock('single','autoGearbox'));
  view.fast[6].addEventListener('click',()=>void changeUnlock('all_parts'));
  view.fast[7].addEventListener('click',()=>void changeUnlock('all_progress'));
  view.fast[8].addEventListener('click',async()=>{
   const p=selected;
   if(!active()||!p||pending||saving||recovery||view.fast[8].disabled)return;
   view.fast[8].disabled=true;
   closeResetPreview();
   resetPreview.hidden=false;
   status(resetPreview,'Проверяем профиль: '+p.nick+'…');
   try{
    const x=await rpc('r7vik_admin_reset_preview',{p_target:p.id});
    if(!active()||selected!==p)return;
    const counts=['purchases','awarded','accepted','claimed','unclaimedMail'];
    const flags=['checkpoint','openStreet','openDakar','openCup','openArena'];
    if(x?.result!=='preview'||x.target!==p.id||counts.some(k=>!Number.isSafeInteger(x[k])||x[k]<0)||flags.some(k=>typeof x[k]!=='boolean'))throw Error();
    resetPreview.replaceChildren();
    add(resetPreview,'strong','Проверка перед сбросом: '+p.nick);
    status(resetPreview,'Только просмотр. Ничего не изменено. Сам сброс недоступен.');
    const list=add(resetPreview,'ul');
    add(list,'li','Покупки авто: '+x.purchases+'; призовые и выданные авто: '+x.awarded+'.');
    add(list,'li','Контракты Вики без полученной награды: '+x.accepted+'; с полученной наградой: '+x.claimed+'.');
    add(list,'li','Неполученные награды в почте: '+x.unclaimedMail+'.');
    const open=[x.openStreet?'Улица':'',x.openDakar?'Дакар':'',x.openCup?'Турнир':'',x.openArena?'Арена':''].filter(Boolean);
    add(list,'li',open.length?'Незакрытые заезды: '+open.join(', ')+'.':'Незакрытых заездов нет.');
    add(list,'li',x.checkpoint?'У профиля есть серверное сохранение.':'Серверное сохранение пока не создано.');
    const enabled=await rpc('r7vik_admin_reset_available',{p_target:p.id}).catch(()=>false);
    if(!active()||selected!==p||resetPreview.hidden)return;
    if(enabled===true){
     resetPreview.querySelector('[role="status"]').textContent='До подтверждения данные не изменятся. Проверяется только выбранный профиль.';
     button(resetPreview,'Подготовить полный сброс',async()=>{
      if(!active()||selected!==p||saving||pending||recovery||resetPreview.hidden)return;
      saving=true;view.setReady(p,true);
      try{
       const draft=await rpc('r7vik_admin_prepare_player_reset',{p_target:p.id});
       if(!active()||selected!==p||resetPreview.hidden)return;
       if(draft?.result!=='planned'||draft.target!==p.id||!uuidPattern.test(draft.token)||draft.requiredText!=='СБРОС '+p.nick){
        status(resetPreview,draft?.result==='unsettled'?'Сначала нужно завершить текущие заезды.':'Подготовить сброс не удалось.');
        return;
       }
       resetPreview.replaceChildren();
       add(resetPreview,'strong','Полный сброс профиля: '+p.nick);
       status(resetPreview,'После подтверждения будут очищены гараж, задания и почта. Баланс и топливо вернутся к стартовым значениям.');
       const verify=add(resetPreview,'label','Введите «'+draft.requiredText+'» ');
       const input=add(verify,'input');input.type='text';input.autocomplete='off';input.maxLength=40;
       const outcome=status(resetPreview,'');
       const submitReset=button(resetPreview,'Подтвердить полный сброс',async()=>{
        if(!active()||selected!==p||saving||pending||recovery||input.value!==draft.requiredText)return;
        saving=true;submitReset.disabled=true;cancelReset.disabled=true;view.setReady(p,true);
        try{
         const answer=await rpc('r7vik_admin_confirm_player_reset',{p_target:p.id,p_token:draft.token,p_text:input.value});
         if(!active()||selected!==p)return;
         if(['applied_candidate','already_applied'].includes(answer?.result)){
          resetPreview.replaceChildren();
          status(resetPreview,'Профиль сброшен: '+p.nick+'.');
          return;
         }
         if(!answer?.result)throw Error();
         if(answer.result==='busy'){
          outcome.textContent='Идёт операция игрока. Можно повторить то же подтверждение.';
          submitReset.disabled=false;
          return;
         }
         outcome.textContent='Сброс не выполнен. Закрой проверку и запроси новый просмотр.';
        }catch{
         if(active()&&selected===p){outcome.textContent='Не удалось подтвердить результат. Повтори тот же запрос.';submitReset.disabled=false;}
        }finally{saving=false;cancelReset.disabled=false;if(active())view.setReady(selected,false);}
       });
       const cancelReset=button(resetPreview,'Отмена',closeResetPreview);
       submitReset.className='btn btn-sm btn-danger';submitReset.disabled=true;
       input.oninput=()=>{submitReset.disabled=saving||input.value!==draft.requiredText;};
      }catch{if(active()&&selected===p)status(resetPreview,'Подготовить сброс не удалось.');}
      finally{saving=false;if(active())view.setReady(selected,false);}
     });
    }
    button(resetPreview,'Закрыть проверку',closeResetPreview);
   }catch{if(active()&&selected===p){resetPreview.replaceChildren();status(resetPreview,'Не удалось проверить профиль. Данные не изменены.');}}
   finally{if(active()&&selected===p)view.fast[8].disabled=!!(pending||saving||recovery);}
  });
  view.fast[0].addEventListener('click',()=>makeReviewFor('cash',50000));
  view.fast[1].addEventListener('click',()=>makeReviewFor('gold',100));
  view.form.addEventListener('submit',e=>{
   e.preventDefault();
   if(!selected||saving||pending||recovery)return;
   const changes=view.changes(selected);
   if(changes.length!==1){playerStatus.textContent='Измени одно поле за раз, чтобы проверить новое значение перед сохранением.';return;}
   makeReviewFor(...changes[0]);
  });
  listForm.addEventListener('submit',e=>{e.preventDefault();void list(true);});
  patch.addEventListener('submit',makeReview);
  if(recovery){pending=recovery;showReview(pending,true);}
  void list(true);
 }
 w.addEventListener('r7vik-admin-open',mount);
 return {mount};
}
