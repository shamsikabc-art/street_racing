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
 const dailyConditions={race_any:'Любые заезды',race_arena:'Заезды на арене',win_street:'Победы на улице',
  win_arena:'Победы на арене',tune_part:'Установка запчастей',style_car:'Покраска / диски',buy_fuel:'Покупка бензина'};
 const dailyRewards={cash:'💵 Наличные ($)',gold:'🪙 Золото',fuel:'⛽ Топливо',rep:'★ Респект'};
 const authDailyRewards=new Set(['cash','fuel','rep']);
 const storyStyle='display:flex;justify-content:space-between;align-items:center;background:#0b0d12;padding:5px 7px;border-radius:6px;margin-bottom:4px;font-size:11px;';
 const rowBase='background:#151923;border:1px solid var(--border);color:#fff;padding:4px;border-radius:6px;min-width:0;';
 const opt=(el,key,label)=>{const n=add(doc,el,'option','',label);n.value=key;return n;};
 function fillDaily(el,opts,value){
  el.replaceChildren();
  for(const [key,name] of Object.entries(opts)){
   const option=opt(el,key,name);
   if(opts===dailyRewards&&key==='gold'){option.disabled=true;option.title='Золото не выдаётся за ежедневные задания.';}
  }
  el.value=value;
 }
 function mount(section){
  const story=section==='story', key=story?'quests':'daily';
  const panel=doc.getElementById('r7vik-v62-adm-'+key),owner=account();
  const prefix=story?'newQuest':'newDaily';
  const fields=(story?['Title','Type','Target','RewType','RewAmt','Unlock']:['Title','Type','Target','RewType','RewAmt'])
   .map(id=>byId(prefix+id));
  const [title,type,target,reward,amt,unlock]=fields;
  const box=title?.closest('.admin-grid-2')?.parentElement;
  const btn=box?.querySelector('button.btn-green'),list=byId(story?'adminQuestsList':'adminDailyList');
  if(!panel?.contains(list)||!owner||!btn||fields.some(f=>!f)||btn.dataset.r7vikQuestWired)return;
  btn.dataset.r7vikQuestWired='1';
  const rows=add(doc,list,'div');
  const status=add(doc,box,'div','','Загружаем серверные задания…');
  status.style.cssText='font-size:11px;color:var(--muted);margin-top:4px;';status.setAttribute('role','status');
  const still=()=>panel.isConnected&&account()===owner;
  const open=unlocked=>{
   for(const el of [...fields,btn,...rows.querySelectorAll('input,select,button')]){
    el.disabled=!unlocked;
    if(unlocked&&fields.includes(el))el.removeAttribute('title');
   }
   if(unlocked)btn.removeAttribute('title');
  };
  if(!story){
   fillDaily(type,dailyConditions,'race_any');fillDaily(reward,dailyRewards,'cash');
   // These server RPCs do not offer a safe UTC reset or a bulk default
   // replacement. Keep both original buttons visible with their exact labels.
   const actions=box.querySelectorAll('button.btn-secondary');
   for(const el of actions){el.disabled=true;el.title='Обновление в 00:00 UTC. Ручной сброс и замена списка не доступны онлайн.';}
  }
  if(story){
   const rimOptions=unlock?.querySelector('optgroup[label="Конкретный диск (колёса)"]');
   // The authored group stays where it was. Server allowlist remains in
   // effect; do not post a local-only ID that can never unlock online.
   if(rimOptions){rimOptions.disabled=true;rimOptions.title='Эта возможность не подключена к серверу.';}
  }
  title.maxLength=100;target.max='1000';target.step='1';amt.step='1';
  btn.dataset.r7vikSharedSave=story?'Новое сюжетное задание':'Новое ежедневное задание';
  let pending=null,saving=false;
  let cache=[];
  const archiveButton=(row,q)=>{
   const edit=add(doc,row,'button','btn btn-danger btn-sm','✕');edit.type='button';
   edit.style.cssText='padding:2px 7px;font-size:10px;';
   edit.setAttribute('aria-label','Убрать задание '+q.title);
   edit.onclick=()=>void update(q,{archived:true},'Задание убрано из списка.');
  };
  function draw(){
   rows.replaceChildren();
   const active=cache.filter(q=>!q.archived);
   if(!active.length){
    const empty=add(doc,rows,'div','',story?'Сюжетных заданий пока нет.':'Ежедневных заданий нет. Добавьте первое ниже.');
    empty.style.cssText='font-size:12px;color:var(--muted);text-align:center;padding:12px;';
   }
   active.forEach((q,i)=>{
    if(story&&i%3===0){
     const stage=add(doc,rows,'div','','Этап #'+(Math.floor(i/3)+1)+':');
     stage.style.cssText='font-size:11px;font-weight:800;color:var(--gold);margin:4px 0;';
    }
    const card=add(doc,rows,'div');
    if(story){
     card.style.cssText=storyStyle;
     const label=add(doc,card,'div');add(doc,label,'strong','',q.title);
     label.append(doc.createTextNode(' ('+q.target+')'+(q.unlock?' → 🔓 '+(win.getUnlockLabel?.(q.unlock)||q.unlock):'')));
     archiveButton(card,q);return;
    }
    card.style.cssText='background:#0b0d12;border:1px solid var(--border);border-radius:8px;padding:6px;margin-bottom:6px;font-size:11px;';
    const head=add(doc,card,'div');head.style.cssText='display:flex;gap:4px;align-items:center;';
    const index=add(doc,head,'span','',String(i+1)+'.');index.style.cssText='color:var(--gold);font-weight:800;min-width:18px;';
    const nm=add(doc,head,'input');nm.type='text';nm.maxLength=100;nm.value=q.title;
    nm.setAttribute('aria-label','Название задания');nm.style.cssText=rowBase+'flex:1;padding:5px;font-size:11px;';
    archiveButton(head,q);
    const grid=add(doc,card,'div');grid.style.cssText='display:grid;grid-template-columns:1.3fr 54px 1.1fr 72px;gap:4px;margin-top:4px;';
    const cond=add(doc,grid,'select');cond.style.cssText=rowBase+'font-size:10px;';cond.setAttribute('aria-label','Тип условия');
    fillDaily(cond,dailyConditions,q.event);
    const quantity=(value,max,title)=>{
     const number=add(doc,grid,'input');number.type='number';number.min='1';number.max=String(max);number.step='1';number.value=String(value);number.title=title;
     number.style.cssText=rowBase+'font-size:11px;';return number;
    };
    const goal=quantity(q.target,1000,'Цель');
    const rew=add(doc,grid,'select');rew.style.cssText=rowBase+'font-size:10px;';rew.setAttribute('aria-label','Тип награды');
    fillDaily(rew,dailyRewards,q.reward);
    const amount=quantity(q.amount,max[q.reward],'Награда');
    const on=(el,field,read)=>{el.onchange=()=>void update(q,{[field]:read(el)},'Ежедневное задание сохранено.');};
    on(nm,'title',el=>el.value.trim());on(cond,'event',el=>el.value);on(goal,'target',el=>el.valueAsNumber);
    on(rew,'reward',el=>el.value);on(amount,'amount',el=>el.valueAsNumber);
   });
  }
  async function listRows(){
   const r=await client.rpc('r7vik_live_quest_admin_list');
   if(!still())return false;
   if(r.error||!Array.isArray(r.data)||!r.data.every(q=>validRow(q)&&number(q.revision,0,2147483647)&&typeof q.archived==='boolean'))throw Error();
   cache=r.data.filter(q=>q.section===section);draw();
   return true;
  }
  function valid(q,forNew=false){
   return titleOk(q.title)&&Object.hasOwn(events,q.event)&&number(q.target,1,1000)&&
    Object.hasOwn(rewards,q.reward)&&(story||authDailyRewards.has(q.reward))&&number(q.amount,1,max[q.reward])&&
    allowedUnlocks.has(q.unlock)&&(!forNew||!story||q.event!=='race_arena');
  }
  function payload(q){
   return {p_title:q.title,p_event:q.event,p_target:q.target,p_reward:q.reward,p_amount:q.amount,p_unlock:q.unlock};
  }
  async function update(row,changes,notice){
   if(!still()||saving)return;
   const next={...row,...changes};
   if(!valid(next)){
    status.textContent='Проверь название, цель и награду. Максимум: '+(max[next.reward]??'выбери тип награды')+'.';
    draw();return;
   }
   saving=true;open(false);
   try{
    const reply=await client.rpc('r7vik_live_quest_admin_edit',{...payload(next),p_id:row.id,p_revision:row.revision,p_archived:next.archived});
    if(!still())return;
    if(reply.data?.conflict===true){
     status.textContent='Задание уже изменено. Проверь обновлённый список.';
     await listRows();return;
    }
    if(reply.error||reply.data?.saved!==true||!number(reply.data.revision,0,2147483647))throw Error();
    cache=cache.map(q=>q.id===row.id?{...next,revision:reply.data.revision}:q);draw();
    status.textContent=notice;
    win.dispatchEvent(new Event('r7vik-live-quests-saved'));
   }catch{if(still()){status.textContent='Сервер не подтвердил изменение. Проверь список и повтори.';try{await listRows();}catch{draw();}}}
   finally{saving=false;if(still())open(true);}
  }
  btn.onclick=async()=>{
   if(!still()||btn.disabled||saving)return;
   const q={title:title.value.trim(),event:type.value,target:target.valueAsNumber,reward:reward.value,amount:amt.valueAsNumber,unlock:unlock?.value??''};
   if(!valid(q,true)){
    status.textContent='Проверь название, цель и награду. Максимум: '+(max[q.reward]??'выбери тип награды')+'.';return;
   }
   const args=payload(q),signature=JSON.stringify(args);
   if(!pending||pending.signature!==signature)pending={signature,nonce:uuid()};
   saving=true;open(false);
   try{
    const r=await client.rpc('r7vik_live_quest_admin_add',{...args,p_section:section,p_nonce:pending.nonce});
    if(!still())return;
    if(r.error||r.data?.saved!==true||!number(r.data?.id,1,2147483647))throw Error();
    pending=null;title.value='';
    status.textContent=story?'📋 Задание добавлено!':'📅 Ежедневное задание добавлено!';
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
