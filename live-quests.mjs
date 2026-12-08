const events={race_any:'Любые заезды',race_arena:'Заезды на Арене',win_street:'Победы на Улице',
 win_arena:'Победы на Арене',tune_part:'Установка запчастей',buy_fuel:'Покупка бензина',style_car:'Покраска / диски'};
const rewards={cash:'Наличные',gold:'Золото',rep:'Респект',fuel:'Топливо'};
const max={cash:1000000,gold:1000,rep:10000,fuel:100};
const allowedUnlocks=new Set(['','tuning','fuel','style','nitro','gold','autoGearbox',
 'part:engine','part:turbo','part:transmission','part:weight','part:tires','part:nitro']);
const number=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const periodOk=p=>typeof p==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p);
const titleOk=s=>typeof s==='string'&&s.trim().length>0&&s.length<=100&&!/[\x00-\x1F\x7F]/.test(s);
const validRow=r=>r&&number(r.id,1,2147483647)&&titleOk(r.title)&&number(r.target,1,1000)&&
 Object.hasOwn(rewards,r.reward)&&number(r.amount,1,max[r.reward])&&allowedUnlocks.has(r.unlock);
const validData=x=>x&&periodOk(x.period)&&number(x.storyTotal,0,80)&&number(x.storyClaimed,0,x.storyTotal)&&
 Array.isArray(x.story)&&x.story.length<=3&&Array.isArray(x.daily)&&x.daily.length<=29&&
 Array.isArray(x.unlocks)&&x.unlocks.every(u=>allowedUnlocks.has(u))&&
 [...x.story,...x.daily].every(r=>validRow(r)&&number(r.progress,0,r.target)&&typeof r.accepted==='boolean'&&number(r.revision,0,2147483647));
const rewardText=q=>q.reward==='cash'?'+$'+q.amount.toLocaleString('ru-RU'):
 '+'+q.amount+' '+({gold:'🪙',rep:'★',fuel:'⛽'}[q.reward]);
function add(doc,to,tag,cls='',text=''){
 const e=doc.createElement(tag);e.className=cls;e.textContent=text;to.append(e);return e;
}
export function attachLiveQuests(client,{account,canRead=()=>true,onState=()=>{},refresh=async()=>{},notify=()=>{},unlockLabel=k=>k,doc=document,win=window}){
 let owner=null,data=null,flight=null,last=0,acting=false,lastError=false,epoch=0,walletPending=null;
 const attached=new Map();
 function align(){
  const actual=account();
  if(actual!==owner){owner=actual;epoch++;data=null;flight=null;last=0;lastError=false;acting=false;walletPending=null;}
  return owner;
 }
 function slots(){
  for(const [el,kind] of attached){
   if(!el.isConnected)attached.delete(el);
   else draw(el,kind);
  }
 }
 async function reconcile(who,cycle){
  const marker=walletPending;
  if(!marker||align()!==who||epoch!==cycle)return;
  try{
   await refresh(who);
   if(align()===who&&epoch===cycle&&walletPending===marker)walletPending=null;
  }catch{}
 }
 async function load(force=false){
  const who=align(), cycle=epoch;
  if(!who||(!force&&!canRead()))return;
  if(flight)return flight;
  if(!force&&Date.now()-last<12000)return;
  last=Date.now();
  let active;
  active=(async()=>{
   try{
    const reply=await client.rpc('r7vik_live_quests_status_v2');
    if(align()!==who||epoch!==cycle)return;
    if(reply.error||!validData(reply.data))throw Error();
    data=reply.data;lastError=false;onState(who,data.unlocks);slots();
    await reconcile(who,cycle);
   }catch{
    if(align()===who&&epoch===cycle){lastError=true;slots();}
   }finally{if(flight===active)flight=null;}
  })();
  flight=active;return flight;
 }
 function draw(el,kind){
  if(!el.isConnected)return;
  el.replaceChildren();
  if(!align())return;
  if(!data){
   add(doc,el,'div','',lastError?'Задания пока не загрузились.':'Загружаем задания…');
   if(lastError){
    const retry=add(doc,el,'button','btn btn-sm','Обновить');retry.type='button';
    retry.onclick=()=>void load(true);
   }
   return;
  }
  const who=owner,cycle=epoch;
  if(kind==='story'){
   if(Number.isSafeInteger(data.contractRefresh)&&data.contractRefresh>=0)
    el.dataset.contractRefresh=String(data.contractRefresh);
   const label=el.parentElement?.querySelector('[data-r7vik-story-stage]');
   if(label){const stages=3+Math.ceil(Math.max(0,data.storyTotal-10)/3), done=data.storyClaimed;label.textContent='Этап '+Math.min(stages,done<6?1+Math.floor(done/3):done<10?3:4+Math.floor((done-10)/3))+'/'+stages;}
  }else{
   const timer=el.parentElement?.querySelector('[data-r7vik-daily-timer]');
   let until=Date.parse(data.reset_at);
   const tick=()=>{
    if(!el.isConnected||!timer||!Number.isFinite(until)||epoch!==cycle||data.period!==periodAtMount)return;
    const t=Math.max(0,Math.ceil((until-Date.now())/1000));
    timer.textContent=[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':');
   };
   const periodAtMount=data.period;
   tick();
  }
  const rows=data[kind], period=kind==='daily'?data.period:null;
  if(kind==='story'&&rows.length===0)add(doc,el,'div','','Все задания от Вики выполнены!');
  for(const q of rows){
   const ready=q.accepted&&!q.claimed&&q.progress===q.target;
   const box=add(doc,el,'div','contract-item'+(ready?' done':''));
   const top=add(doc,box,'div','contract-top');
   const left=add(doc,top,'div');
   add(doc,left,'span','',q.title);
   if(q.unlock)add(doc,left,'div','','🔓 Откроет: '+unlockLabel(q.unlock)).style.color='var(--nitro)';
   add(doc,top,'span','',rewardText(q)).style.color='var(--gold)';
   const bar=add(doc,box,'div','contract-prog-bar');
   add(doc,bar,'div','contract-prog-fill').style.width=Math.round(100*q.progress/q.target)+'%';
   const foot=add(doc,box,'div','contract-foot');
   add(doc,foot,'span','',q.accepted?'Прогресс: '+q.progress+'/'+q.target:'Нажмите «Принять», чтобы начать').style.color='var(--muted)';
   if(q.claimed){add(doc,foot,'span','','✅ Получено').style.color='var(--green)';continue;}
   if(q.accepted&&!ready)continue;
   const action=q.accepted?'claim':'accept';
   const button=add(doc,foot,'button','btn btn-sm '+(ready?'btn-green':'btn-primary'),
    ready?'🎁 Забрать награду':'📌 Принять задание');
   button.type='button';button.disabled=acting;
   button.onclick=async()=>{
    if(!el.isConnected||align()!==who||epoch!==cycle||acting||button.disabled)return;
    button.disabled=true;acting=true;
    if(action==='claim')walletPending={};
    try{
     const reply=await client.rpc('r7vik_live_quest_action_v2',{p_id:q.id,p_action:action,p_period:period,p_revision:q.revision});
     if(align()!==who||epoch!==cycle)return;
     const result=reply.data?.result;
     if(reply.error||!['accepted','claimed','already_claimed','fuel_capacity','terms_changed'].includes(result))throw Error();
     if(result==='terms_changed')notify('Условия задания обновились. Проверь новую карточку.');
     else if(result==='fuel_capacity')notify('В баке нет места для награды. Забери её после заезда.');
     else if(result==='claimed'||result==='already_claimed'){if(result==='claimed')notify('🎁 Награда получена!');await reconcile(who,cycle);}
     else notify('📋 Задание принято!');
    }catch{if(align()===who&&epoch===cycle)notify('Сервер не подтвердил действие. Проверь прогресс.');}
    finally{if(align()===who&&epoch===cycle){acting=false;await flight;if(align()===who&&epoch===cycle){last=0;await load(true);slots();}}}
   };
  }
 }
 function mount(el,kind){
  if(!el||!['story','daily'].includes(kind))return;
  attached.set(el,kind);draw(el,kind);
  void load();
 }
 function peek(){
  if(!align()||!data)return null;
  return data.story.find(q=>q.accepted)||data.story[0]||data.daily.find(q=>!q.claimed)||null;
 }
 win.setInterval(()=>{
  for(const el of attached.keys())if(!el.isConnected)attached.delete(el);
  if(!doc.hidden)void load();
 },14000);
 win.addEventListener('focus',()=>void load());
 win.addEventListener('online',()=>void load());
 win.addEventListener('r7vik-live-quests-saved',()=>{last=0;void load(true);});
 win.setInterval(()=>{
  if(!data||doc.hidden||!align())return;
  const t=Math.max(0,Math.ceil((Date.parse(data.reset_at)-Date.now())/1000));
  if(!Number.isFinite(t))return;
  const txt=[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':');
  for(const [el,kind] of attached)if(kind==='daily'&&el.isConnected){
   const timer=el.parentElement?.querySelector('[data-r7vik-daily-timer]');if(timer)timer.textContent=txt;
  }
 },1000);
 return {mount,peek,hasData:()=>Boolean(align()&&data)};
}

export function attachLiveQuestAdmin(client,{account,doc=document,win=window,uuid=()=>crypto.randomUUID()}){
 const byId=id=>doc.getElementById('r7vik-v62-reference-'+id);
 function mount(section){
  const story=section==='story', key=story?'quests':'daily';
  const panel=doc.getElementById('r7vik-v62-adm-'+key);
  const fields=(story?['Title','Type','Target','RewType','RewAmt','Unlock']:['Title','Type','Target','RewType','RewAmt'])
   .map(id=>byId((story?'newQuest':'newDaily')+id));
  const owner=account();
  const grid=fields[0]?.closest('.admin-grid-2');
  const box=grid?.parentElement;
  const btn=box?.querySelector('button.btn-green');
  if(!panel||!owner||!btn||fields.some(f=>!f)||btn.dataset.r7vikQuestWired)return;
  btn.dataset.r7vikQuestWired='1';
  const [title,type,target,reward,amt,unlock]=fields;
  const status=add(doc,box,'p','','Загружаем серверные задания…');
  status.setAttribute('role','status');
  const list=byId(story?'adminQuestsList':'adminDailyList');
  const rows=add(doc,list??box,'div');
  const still=()=>panel.isConnected&&account()===owner;
  const fill=(el,opts)=>{
   const previous=el.value;
   el.replaceChildren();
   for(const [value,name] of Object.entries(opts))add(doc,el,'option','',name).value=value;
   el.value=Object.hasOwn(opts,previous)?previous:Object.keys(opts)[0];
  };
  fill(type,events);
  fill(reward,story?rewards:{cash:rewards.cash,rep:rewards.rep,fuel:rewards.fuel});
  title.maxLength=100;target.max='1000';target.step='1';amt.step='1';
  const suffix=story?'сюжетное задание':'ежедневное задание';
  btn.textContent='Сохранить для игроков';
  btn.dataset.r7vikSharedSave='Новое '+suffix;
  add(doc,box,'p','v62-admin-guide',story
   ?'Новое задание добавится в конец цепочки Вики. Текущие задания игроков сохранятся.'
   :'При смене условия счётчик нового условия начинается заново. Полученная награда за день сохраняется.');
  if(!story)for(const b of box.querySelectorAll('button.btn-secondary'))b.hidden=true;
  const editBar=add(doc,box,'div','');
  const flag=add(doc,editBar,'label','', 'Скрыть для игроков ');
  const archive=add(doc,flag,'input');archive.type='checkbox';
  const reset=add(doc,editBar,'button','btn btn-secondary btn-sm','Новое задание');reset.type='button';
  let chosen=null;
  editBar.hidden=true;
  function choose(q){
   chosen=q;pending=null;editBar.hidden=!q;archive.checked=Boolean(q?.archived);
   title.value=q?.title??'';type.value=q?.event??Object.keys(events)[0];target.value=String(q?.target??(story?2:3));
   reward.value=q?.reward??'cash';amt.value=String(q?.amount??1500);
   if(unlock)unlock.value=q?.unlock??'';
   btn.dataset.r7vikSharedSave=(q?'Редактирование: '+q.title:'Новое '+suffix);
   status.textContent=q?'Редактируется: '+q.title:'';
  }
  reset.onclick=()=>{if(!saving)choose(null);};
  const open=unlocked=>{for(const field of fields){field.disabled=!unlocked;if(unlocked)field.removeAttribute('title');}btn.disabled=!unlocked;archive.disabled=!unlocked;reset.disabled=!unlocked;if(unlocked)btn.removeAttribute('title');};
  async function listRows(){
   const r=await client.rpc('r7vik_live_quest_admin_list');
   if(!still())return false;
   if(r.error||!Array.isArray(r.data)||!r.data.every(q=>validRow(q)&&number(q.revision,0,2147483647)&&typeof q.archived==='boolean'))throw Error();
   rows.replaceChildren();
   for(const q of r.data.filter(x=>x.section===section)){
    const row=add(doc,rows,'div','contract-item',(q.archived?'Скрыто: ':'')+q.title+' · '+q.target+' · '+rewardText(q)+' ');
    const edit=add(doc,row,'button','btn btn-secondary btn-sm','Изменить');edit.type='button';
    edit.onclick=()=>{if(still()&&!saving&&!btn.disabled){choose(q);title.focus();}};
   }
   return true;
  }
  let pending=null, saving=false;
  btn.onclick=async()=>{
   if(!still()||btn.disabled||saving)return;
   const t=title.value.trim(), e=type.value, goal=Number(target.value), k=reward.value, n=Number(amt.value), u=unlock?.value??'';
   if(!titleOk(t)||!Object.hasOwn(events,e)||!number(goal,1,1000)||!Object.hasOwn(rewards,k)||!number(n,1,max[k])||!allowedUnlocks.has(u)){
    status.textContent='Проверь название, цель и награду. Максимум: '+(max[k]??'выбери тип награды')+'.';return;
   }
   const payload={p_title:t,p_event:e,p_target:goal,p_reward:k,p_amount:n,p_unlock:u};
   const signature=JSON.stringify(payload);
   if(!pending||pending.signature!==signature)pending={signature,nonce:uuid()};
   saving=true;open(false);
   try{
    const prior=chosen;
    const r=prior?
     await client.rpc('r7vik_live_quest_admin_edit',{...payload,p_id:prior.id,p_revision:prior.revision,p_archived:archive.checked}):
     await client.rpc('r7vik_live_quest_admin_add',{...payload,p_section:section,p_nonce:pending.nonce});
    if(!still())return;
    if(r.data?.conflict===true){
     await listRows();choose(null);status.textContent='Задание уже изменено. Открой его заново из списка.';return;
    }
    if(r.error||r.data?.saved!==true||(!prior&&!number(r.data?.id,1,2147483647)))throw Error();
    choose(null);status.textContent=prior?'Изменения сохранены для игроков.':
      story?'Сохранено на сервере. Задание добавлено в конец цепочки Вики.':'Сохранено на сервере. Задание доступно игрокам.';
    win.dispatchEvent(new Event('r7vik-live-quests-saved'));
    try{await listRows();}catch{}
   }catch{if(still())status.textContent='Сервер не подтвердил сохранение. Попробуй ещё раз: дубль не появится.';}
   finally{saving=false;if(still())open(true);}
  };
  void listRows().then(ok=>{if(ok){status.textContent='';open(true);}}).catch(()=>{
   if(still())status.textContent='Не удалось загрузить серверные задания. Открой админку снова.';
  });
 }
 win.addEventListener('r7vik-admin-open',()=>{mount('story');mount('daily');});
}
