const prizeKeys=Object.freeze([['1','1 место'],['2','2–3 места'],['4','4–10 места'],['11','11–50 места'],['51','51–100 места']]);
const prizeFields=Object.freeze([['cash','Наличные',100000],['gold','Золото',100],['vip','VIP',20]]);
function mountPrizeEditor({target,w,d,rpc,who,current,add}){
 const old=target.querySelector('[data-cup-prize-editor]');
 old?.remove();
 const pane=add(target,'details');pane.dataset.cupPrizeEditor='1';pane.className='card';
 add(pane,'summary','Награды за 1–100 места');
 const p=add(pane,'div','Выбери будущий турнир. После начала или записи участника суммы не меняются.');
 p.style.cssText='font-size:11px;color:var(--muted);margin:6px 0;';
 const choose=add(pane,'select');choose.setAttribute('aria-label','Турнир для редактирования призов');
 choose.className='form-control';choose.disabled=true;
 choose.style.cssText='width:100%;min-width:0;';
 const body=add(pane,'div');
 const note=add(pane,'div');note.setAttribute('role','status');
 note.style.cssText='font-size:11px;color:var(--muted);margin-top:6px;';
 const save=add(pane,'button','Сохранить награды турнира');save.type='button';save.className='btn btn-green btn-sm';save.disabled=true;
 let rows=[],inputs=[],flight=false,loaded=false,busy=false,pending=null;
 const own=()=>current()&&pane.isConnected&&Boolean(who);
 const opt=(value,label)=>{const el=add(choose,'option',label);el.value=value;return el;};
 const local=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short'});
 const valid=x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&Number.isFinite(Date.parse(x.starts_at))&&
  Number.isSafeInteger(x.revision)&&typeof x.beginner==='boolean'&&prizeKeys.every(([k])=>prizeFields.every(([v,,max])=>
   Number.isSafeInteger(x.tiers?.[k]?.[v])&&x.tiers[k][v]>=0&&x.tiers[k][v]<=max));
 function paint(){
  body.replaceChildren();inputs=[];
  const e=rows.find(x=>x.id===choose.value);
  save.disabled=!e||busy;
  if(!e)return;
  for(const [tier,label] of prizeKeys){
   const wrap=add(body,'div');wrap.style.cssText='margin-top:7px;';
   const text=add(wrap,'strong',label);text.style.cssText='display:block;font-size:11px;color:var(--gold);';
   const grid=add(wrap,'div');grid.className='admin-grid-3';
   grid.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;';
   const fields={};
   for(const [field,name,max] of prizeFields){
    const group=add(grid,'label',name);
    group.style.cssText='display:block;font-size:11px;color:var(--muted);min-width:0;';
    const input=add(group,'input');input.type='number';input.min='0';input.max=String(max);input.step='1';
    input.value=String(e.tiers[tier][field]);input.required=true;input.setAttribute('aria-label',label+' · '+name);
    input.style.cssText='display:block;width:100%;min-width:0;';
    fields[field]=input;
   }
   inputs.push([tier,fields]);
  }
  if(e.beginner){
   const foot=add(body,'div','В Кубке новичков сохраняется минимум 1 VIP для мест 11–100, если VIP не задан отдельно.');
   foot.style.cssText='font-size:11px;color:var(--muted);margin:5px 0;';
  }
 }
 async function load(selected='',notice=''){
  if(!own()||flight||busy)return;
  flight=true;choose.disabled=true;save.disabled=true;note.textContent='Загружаем турниры…';
  try{
   const result=await rpc('r7vik_admin_cup_prizes_list');
   if(!own())return;
   if(!Array.isArray(result)||!result.every(valid))throw Error('Нет расписания');
   rows=result;choose.replaceChildren();opt('','Выбери турнир');
   for(const event of rows)opt(event.id,event.title+' · '+local.format(new Date(event.starts_at)));
   choose.value=rows.some(e=>e.id===selected)?selected:'';
   loaded=true;paint();note.textContent=notice||(!rows.length?'Нет будущих турниров, доступных для изменения.':'');
  }catch{if(own()){loaded=false;note.textContent='Награды недоступны. Сверни и открой раздел снова.';}}
  finally{flight=false;if(own())choose.disabled=!loaded;}
 }
 choose.addEventListener('change',()=>{if(!busy){pending=null;paint();note.textContent='';}});
 pane.addEventListener('toggle',()=>{if(pane.open&&!loaded)void load();});
 save.addEventListener('click',async()=>{
  if(!own()||flight||busy)return;
  const event=rows.find(x=>x.id===choose.value);
  if(!event)return;
  let tiers={};
  for(const [tier,fields] of inputs){
   if(!Object.values(fields).every(input=>input.reportValidity()))return;
   tiers[tier]=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.valueAsNumber]));
   if(Object.values(tiers[tier]).every(x=>x===0)){note.textContent='В каждом диапазоне должна быть хотя бы одна награда.';return;}
  }
  const content={p_event:event.id,p_revision:event.revision,p_tiers:tiers},signature=JSON.stringify(content);
  if(!pending||pending.signature!==signature)pending={signature,args:{...content,p_request:w.crypto.randomUUID()}};
  busy=true;choose.disabled=save.disabled=true;
  const fields=inputs.flatMap(([,fields])=>Object.values(fields));
  for(const input of fields)input.disabled=true;
  note.textContent='Сохраняем награды…';
  let reload=null;
  try{
   const answer=await rpc('r7vik_admin_cup_prizes_set',pending.args);
   if(!own())return;
   if(['saved','already_saved'].includes(answer?.status)){
    pending=null;reload='Награды сохранены.';void w.r7vikCups?.refresh(true);
   }else if(['locked','conflict'].includes(answer?.status)){
    pending=null;reload=answer.status==='locked'?'Турнир уже недоступен для редактирования.':'Награды изменены в другом сеансе. Проверь суммы.';
   }else if(answer?.status==='invalid'){pending=null;note.textContent='Проверь суммы наград каждого места.';}
   else throw Error('Нет подтверждения');
  }catch{if(own())note.textContent='Нет подтверждения от сервера. Повтори тот же запрос.';}
  finally{
   busy=false;
   if(own()){
    choose.disabled=save.disabled=false;
    for(const input of fields)input.disabled=false;
    if(reload)void load(event.id,reload);
   }
  }
 });
}

const art=[['bronze','Бронзовый спринт'],['silver','Серебро'],['gold','Золото'],['piston','Поршень'],['alpine','Альпийский'],['carbon','Карбон'],['turquoise','Бирюзовый'],['violet','Фиолетовый'],['wing','Крыло'],['crown','Корона']];
const currencies={cash:'Наличные',gold:'Золото',vip:'VIP'};
const limits={cash:50000,gold:50,vip:20};
const date=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeZone:'UTC'});
const preciseDate=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
const range=x=>{
 const f=x.exact_window?preciseDate:date;
 return f.format(new Date(x.starts_at))+' — '+f.format(new Date(x.ends_at))+' (UTC)';
};
const errors={options:'Проверь точный и минимальный класс, марку, границы мощности и цену.',window:'Начало должно попасть в выбранную неделю. Длительность: от 5 минут до 7 суток.',window_week:'Сначала верни турниру полную неделю в разделе «Точные даты», затем смени неделю.',locked:'Турнир уже начался. Его условия не меняются.',stale:'Расписание изменилось. Открой турнир заново.',limit:'На эту неделю уже назначено четыре турнира.',week:'Неделя больше недоступна. Обнови расписание.',name:'Турнир с таким названием уже есть.',invalid:'Проверь название, взнос и награды.',conflict:'Запрос уже использован для другого турнира.'};
export function attachV62CustomCups(client,w=window,d=document){
 let pending=null;
 const mountedForms=new WeakMap();
 const account=()=>w.r7vikBankAdminAccount?.();
 const add=(host,tag,label)=>{const e=d.createElement(tag);if(label)e.textContent=label;host.appendChild(e);return e;};
 const rpc=async(name,args)=>{const r=await client.rpc(name,args);if(r.error)throw Error('Сервер не подтвердил запрос.');return r.data;};
 async function mount(notice=''){
  const target=d.getElementById('r7vik-v62-adm-tourn'),who=account();
  if(!target||!who)return;
  if(pending&&pending.who!==who)pending=null;
  const formButton=target.querySelector('[data-v62-original-cup-create]');
  const by=(id)=>target.querySelector('#r7vik-v62-reference-'+id);
  const n={
   name:by('newTournTitle'),brand:by('newTournBrand'),min:by('newTournMinHp'),max:by('newTournMaxHp'),
   cls:by('newTournClass'),price:by('newTournMaxPrice'),from:by('newTournStart'),to:by('newTournEnd'),
   currency:by('newTournFeeCurrency'),fee:by('newTournFeeAmount'),car:by('newTournPrizeCar'),
   art:by('newTournTrophyArt'),preview:by('newTournTrophyPreview'),
   gold:by('newTournP1Gold'),cash:by('newTournP1Cash'),vip:by('newTournP1Vip')
  };
  const list=by('adminTournList');
  if(!list||!formButton||Object.values(n).some(el=>!el))return;
  const panel=formButton.parentElement;
  mountedForms.get(panel)?.abort();
  const listeners=new AbortController();
  mountedForms.set(panel,listeners);
  const listen=(node,event,handler)=>node.addEventListener(event,handler,{signal:listeners.signal});
  panel.querySelector('[data-v62-cup-status]')?.remove();
  panel.querySelector('[data-v62-cup-cancel]')?.remove();
  const result=add(panel,'div');
  result.dataset.v62CupStatus='1';result.setAttribute('role','status');
  result.style.cssText='font-size:11px;color:var(--muted);margin-top:4px';
  result.textContent='Проверяем расписание…';
  const current=()=>panel.isConnected&&!listeners.signal.aborted&&account()===who;
  const fields=Object.entries(n).filter(([id])=>id!=='preview').map(([,el])=>el);
  formButton.disabled=true;
  for(const field of fields)field.disabled=true;
  let schedule,removalFeed;
  try{[schedule,removalFeed]=await Promise.all([rpc('r7vik_admin_cup_schedule'),rpc('r7vik_admin_cup_remove_list').catch(()=>null)]);}catch{
   if(current())result.textContent='Серверное расписание недоступно. Закрой и открой админку.';
   return;
  }
  if(!current())return;
  if(schedule?.status!=='ready'||!Array.isArray(schedule.weeks)||!Array.isArray(schedule.cups)){
   result.textContent='Серверное расписание недоступно.';return;
  }
  result.textContent=notice;
  let editing=null;
  const classes=['D','C','B','A','S','X'];
  const number=(el,min,max)=>{
   el.min=String(min);el.max=String(max);el.step='1';el.required=true;
  };
  number(n.min,0,10000);number(n.max,0,10000);number(n.price,0,1000000000);
  number(n.fee,0,limits[n.currency.value]||limits.cash);
  number(n.cash,0,100000);number(n.gold,0,50);number(n.vip,0,20);
  n.name.minLength=3;n.name.maxLength=50;n.name.required=true;
  listen(n.currency,'change',()=>{n.fee.max=String(limits[n.currency.value]);});
  const opt=(select,value,label)=>{const el=add(select,'option',label);el.value=value;return el;};
  const brandNames=(w.getAllCarBrands?.()||[]).filter(x=>typeof x==='string'&&x.length<=32);
  const existingBrand=n.brand.value;
  n.brand.replaceChildren();opt(n.brand,'','Любая марка');
  for(const name of new Set(brandNames))opt(n.brand,name,name);
  n.brand.value=brandNames.includes(existingBrand)?existingBrand:'';
  const modelOptions=(schedule.prize_cars||[]).filter(x=>/^[a-z0-9_]{2,64}$/.test(x.id)&&typeof x.name==='string');
  const oldCar=n.car.value;
  n.car.replaceChildren();opt(n.car,'','Без машины');
  const auction=w.r7vikCarSection?.('auction');
  const allowed=new Map(modelOptions.map(model=>[model.id,model.name]));
  const shownCars=Array.isArray(auction)?auction.filter(car=>allowed.has(car.id)):modelOptions.filter(car=>car.id.startsWith('auc_'));
  for(const car of shownCars)opt(n.car,car.id,'🔨 '+allowed.get(car.id)+(car.cls?' ('+car.cls+')':''));
  if(shownCars.some(x=>x.id===oldCar))n.car.value=oldCar;
  const existingArt=n.art.value;
  n.art.replaceChildren();opt(n.art,'','Стандартный кубок по месту');
  for(const [id,title] of art)opt(n.art,id,w.tournamentTrophyArt?.(id)?.name||title);
  if(art.some(([id])=>id===existingArt))n.art.value=existingArt;
  const refreshPreview=()=>{
   const trophy=w.tournamentTrophyArt?.(n.art.value);
   n.preview.replaceChildren();
   if(!trophy)return;
   const visual=add(n.preview,'div');visual.className='tourn-trophy-preview';
   const picture=add(visual,'img');picture.className='tourn-trophy-img';picture.width=picture.height=256;
   picture.loading='lazy';picture.decoding='async';picture.alt='';picture.src=trophy.url;
   const label=add(visual,'div');add(label,'span','Выбранный кубок');add(label,'strong',trophy.name);
  };
  listen(n.art,'change',refreshPreview);
  refreshPreview();
  const cancelEdit=add(panel,'button','Отменить редактирование');
  cancelEdit.dataset.v62CupCancel='1';cancelEdit.type='button';cancelEdit.className='btn btn-secondary btn-sm';cancelEdit.hidden=true;
  list.querySelector('[data-r7vik-published-cups]')?.remove();
  list.querySelector('[data-cup-deleted]')?.remove();
  const published=add(list,'section');published.dataset.r7vikPublishedCups='1';
  const editButtons=[],visibilityButtons=[];
  let changingVisibility=false,openConfirmation=null;
  const deleted=add(list,'details');deleted.dataset.cupDeleted='1';deleted.hidden=true;
  add(deleted,'summary','Удалённые турниры');
  const placeEdition=hidden=>{
   if(!hidden)return published;
   deleted.hidden=false;
   return deleted;
  };
  const bindVisibilityConfirmation=(row,button,hidden,task)=>{
   const confirmation=add(row,'div');
   confirmation.hidden=true;confirmation.dataset.cupConfirm='1';
   confirmation.setAttribute('role','group');
   confirmation.style.marginTop='8px';
   const prompt=add(confirmation,'p',hidden?'Вернуть турнир в расписание?':'Убрать турнир из расписания? Его можно вернуть.');
   prompt.style.margin='0 0 6px';
   const yes=add(confirmation,'button',hidden?'Да, вернуть':'Да, убрать');
   const no=add(confirmation,'button','Отмена');
   yes.type=no.type='button';yes.className=button.className;no.className='btn btn-secondary btn-sm';
   yes.style.marginRight='6px';
   const clear=()=>{
    confirmation.hidden=true;
    if(openConfirmation===clear)openConfirmation=null;
   };
   const allowed=()=>current()&&!pending&&!editing&&!changingVisibility&&!button.disabled;
   listen(button,'click',()=>{
    if(!allowed())return;
    if(openConfirmation===clear){clear();return;}
    openConfirmation?.();openConfirmation=clear;
    confirmation.hidden=false;yes.focus({preventScroll:true});
   });
   listen(no,'click',()=>{
    clear();button.focus({preventScroll:true});
   });
   listen(yes,'click',async()=>{
    if(confirmation.hidden||openConfirmation!==clear||!allowed())return;
    yes.disabled=no.disabled=true;
    try{await task();}
    finally{if(current()){yes.disabled=no.disabled=false;}}
   });
  };
  // Until the schedule is confirmed, no control can issue a write. An existing
  // pending request locks values but allows one idempotent retry after a lost response.
  const configure=()=>{
   const busy=Boolean(pending?.busy);
   const locked=Boolean(pending);
   const oldRules=new Set([n.brand,n.min,n.max,n.cls,n.price,n.from,n.to,n.car]);
   for(const field of fields)field.disabled=locked||(!!editing&&oldRules.has(field));
   formButton.disabled=busy;
   formButton.textContent=editing?'+ Сохранить турнир':'+ Добавить турнир';
   cancelEdit.hidden=!editing;
   cancelEdit.disabled=locked;
   editButtons.forEach(b=>b.disabled=locked);
   visibilityButtons.forEach(b=>b.disabled=locked||!!editing||changingVisibility);
   if((locked||editing)&&!changingVisibility)openConfirmation?.();
  };
  const draft=()=>fields.map(el=>[el,el.value]);
  let beforeEdit=null;
  const setEditing=c=>{
   if(c&&!editing)beforeEdit=draft();
   if(!c&&beforeEdit){for(const [el,value] of beforeEdit)el.value=value;beforeEdit=null;}
   editing=c;
   if(c){
    n.name.value=c.title;n.brand.value=c.brand_filter??'';n.min.value=String(c.min_hp??0);
    n.max.value=String(c.max_hp??0);n.cls.value=c.exact_class??'ALL';n.price.value=String(c.max_price??0);
    n.from.value=localStamp(c.starts_at);n.to.value=localStamp(c.ends_at);
    n.currency.value=c.currency;n.fee.value=String(c.fee);n.cash.value=String(c.cash);
    n.gold.value=String(c.gold);n.vip.value=String(c.vip);n.art.value=c.art??'';n.car.value=c.prize_car??'';
   }
   n.fee.max=String(limits[n.currency.value]);
   configure();refreshPreview();
  };
  listen(cancelEdit,'click',()=>{if(current()&&!pending)setEditing(null);});
  const removable=new Map(Array.isArray(removalFeed)?removalFeed.map(x=>[x.id,x]):[]);
  const addRemoval=(row,edition)=>{
   if(!edition)return;
   const button=add(row,'button',edition.hidden?'Вернуть':'Удалить');
   button.type='button';
   button.className=edition.hidden?'btn btn-secondary btn-sm':'btn btn-danger btn-sm';
   button.dataset.cupRemove=edition.id;
   if(edition.hidden)add(row,'div','Снят с расписания');
   if(edition.locked&&!edition.hidden){
    button.disabled=true;
    button.title='Есть участники или результаты';
    add(row,'div','Есть участники или результаты. Удаление недоступно.');
    return;
   }
   visibilityButtons.push(button);
   let nonce=null;
   bindVisibilityConfirmation(row,button,edition.hidden,async()=>{
    changingVisibility=true;
    [...editButtons,...visibilityButtons].forEach(b=>b.disabled=true);
    nonce??=w.crypto.randomUUID();
    try{
     const answer=await rpc('r7vik_admin_cup_remove',{p_event:edition.id,p_revision:edition.revision,p_hidden:!edition.hidden,p_request:nonce});
     if(['saved','already_saved'].includes(answer?.status)){
      void w.r7vikCups?.refresh(true);
      if(current())await mount(edition.hidden?'Турнир возвращён в расписание.':'Турнир удалён из расписания.');
     }else if(answer?.status==='locked'){
      if(current())await mount('Есть участники или результаты. Турнир не удалён.');
     }else if(['conflict','missing','invalid'].includes(answer?.status)){
      if(current())await mount(errors.stale);
     }else throw Error('Нет подтверждения изменения');
    }catch{if(current())result.textContent='Нет подтверждения. Можно повторить действие.';}
    finally{changingVisibility=false;if(current())configure();}
   });
  };
  for(const edition of removable.values()){
   if(edition.custom)continue;
   const row=add(placeEdition(edition.hidden),'div');
   row.style.cssText='background:#0b0d12;border:1px solid var(--gold);border-radius:8px;padding:7px;margin-bottom:6px;font-size:11px;';
   add(row,'strong',edition.title);
   add(row,'div',range(edition));
   addRemoval(row,edition);
  }
  for(const c of schedule.cups){
   const edition=removable.get(c.id);
   const isHidden=edition?.hidden??c.retired===true;
   const row=add(placeEdition(isHidden),'div');
   row.style.cssText='background:#0b0d12;border:1px solid var(--gold);border-radius:8px;padding:7px;margin-bottom:6px;font-size:11px;';
   add(row,'strong',c.title);
   add(row,'div',range(c)+' · класс '+c.min_class+' и выше');
   if(isHidden&&edition){addRemoval(row,edition);continue;}
   if(c.editable){
    const button=add(row,'button','Редактировать');button.type='button';button.className='btn btn-secondary btn-sm';
    button.dataset.cupEdit=c.id;editButtons.push(button);
    button.addEventListener('click',()=>{if(current()&&!pending&&!changingVisibility){setEditing(c);result.textContent='';name.focus();}});
   }else if(!c.retired) add(row,'div','Условия турнира зафиксированы');
   if(c.retired)add(row,'div','Снят с расписания');
   if(c.can_change_eligibility){
    const block=add(row,'details');add(block,'summary','Точный класс');
    const sel=add(add(block,'label','Только класс '),'select');
    sel.setAttribute('aria-label','Только класс');
    add(sel,'option','По минимальному классу').value='';
    for(const x of classes.slice(classes.indexOf(c.min_class)))add(sel,'option',x).value=x;
    sel.value=c.exact_class??'';
    const saveClass=add(block,'button','Сохранить класс');saveClass.type='button';saveClass.className='btn btn-sm btn-secondary';
    visibilityButtons.push(saveClass);
    const note=add(block,'p');note.setAttribute('role','status');
    let req=null;
    saveClass.addEventListener('click',async()=>{
     if(!current()||pending||editing||changingVisibility)return;
     const choice=sel.value||null;
     if(!req||req.p_exact!==choice)req={p_id:c.id,p_revision:c.revision,p_exact:choice,p_request:w.crypto.randomUUID()};
     changingVisibility=true;
     [...editButtons,...visibilityButtons,sel].forEach(b=>b.disabled=true);
     try{
      const answer=await rpc('r7vik_admin_cup_exact_class',req);
      if(['saved','already_saved'].includes(answer?.status)){
       void w.r7vikCups?.refresh(true);
       if(current())await mount('Класс турнира сохранён.');
      }else if(['locked','conflict'].includes(answer?.status)){
       if(current())await mount(answer.status==='locked'?errors.locked:errors.stale);
      }else if(answer?.status==='options'){
       if(current())note.textContent=errors.options;
      }else throw Error('Нет подтверждения изменения');
     }catch{if(current())note.textContent='Нет подтверждения. Можно повторить запрос.';}
     finally{changingVisibility=false;if(current())[...editButtons,...visibilityButtons,sel].forEach(b=>b.disabled=false);}
    });
   }
   if(c.can_change_prize_car){
    const block=add(row,'details');add(block,'summary','Призовая машина');
    const sel=add(add(block,'label','Машина за первое место '),'select');
    sel.setAttribute('aria-label','Машина за первое место');
    add(sel,'option','Без машины').value='';
    for(const entry of schedule.prize_cars||[]){
     if(!/^[a-z0-9_]{2,64}$/.test(entry.id)||typeof entry.name!=='string')continue;
     add(sel,'option',entry.name).value=entry.id;
    }
    sel.value=c.prize_car??'';
    const savePrize=add(block,'button','Сохранить призовую машину');savePrize.type='button';savePrize.className='btn btn-sm btn-secondary';
    visibilityButtons.push(savePrize);
    const prizeStatus=add(block,'p');prizeStatus.setAttribute('role','status');
    let carRequest=null;
    savePrize.addEventListener('click',async()=>{
     if(!current()||pending||editing||changingVisibility)return;
     const choice=sel.value||null;
     if(!carRequest||carRequest.p_car!==choice){
      carRequest={p_id:c.id,p_revision:c.revision,p_car:choice,p_request:w.crypto.randomUUID()};
     }
     changingVisibility=true;
     [...editButtons,...visibilityButtons,sel].forEach(b=>b.disabled=true);
     try{
      const answer=await rpc('r7vik_admin_cup_car_prize',carRequest);
      if(['saved','already_saved'].includes(answer?.status)){
       void w.r7vikCups?.refresh(true);
       if(current())await mount('Призовая машина сохранена.');
      }else if(['locked','conflict'].includes(answer?.status)){
       if(current())await mount(answer.status==='locked'?errors.locked:errors.stale);
      }else if(answer?.status==='invalid'){
       if(current())prizeStatus.textContent='Выбери машину из каталога.';
      }else throw Error('Нет подтверждения изменения');
     }catch{if(current())prizeStatus.textContent='Нет подтверждения. Можно повторить запрос.';}
     finally{changingVisibility=false;if(current())[...editButtons,...visibilityButtons,sel].forEach(b=>b.disabled=false);}
    });
   }
   if(c.can_change_eligibility){
    const rules=add(row,'details');add(rules,'summary','Допуск автомобиля');
    add(rules,'p','Пустая марка и нули снимают ограничения. Мощность учитывает тюнинг. Цена сравнивается по ценнику, без пересчёта валют.');
    const makeRule=(label,value,type,max)=>{
     const input=add(add(rules,'label',label+' '),'input');
     input.setAttribute('aria-label',label);input.type=type;input.value=String(value);
     if(type==='text')input.maxLength=max;
     else{input.min='0';input.max=String(max);input.step='1';input.required=true;}
     return input;
    };
    const brand=makeRule('Марка автомобиля',c.brand_filter,'text',32);
    const min=makeRule('Мин. мощность (л.с.)',c.min_hp,'number',10000);
    const max=makeRule('Макс. мощность (л.с.)',c.max_hp,'number',10000);
    const price=makeRule('Макс. цена по ценнику',c.max_price,'number',1000000000);
    const saveRules=add(rules,'button','Сохранить допуск');saveRules.type='button';saveRules.className='btn btn-secondary btn-sm';
    visibilityButtons.push(saveRules);
    const ruleStatus=add(rules,'p');ruleStatus.setAttribute('role','status');
    let lastRules=null,keyRules=null;
    saveRules.addEventListener('click',async()=>{
     if(!current()||pending||editing||changingVisibility)return;
     const fields=[brand,min,max,price];
     if(!fields.every(x=>x.reportValidity()))return;
     const [lo,hi,cap]=[min,max,price].map(x=>x.valueAsNumber);
     if(hi>0&&hi<lo){ruleStatus.textContent='Максимум мощности должен быть не меньше минимума.';return;}
     const args={p_id:c.id,p_revision:c.revision,p_brand:brand.value.trim(),p_min_hp:lo,p_max_hp:hi,p_max_price:cap};
     const key=JSON.stringify(args);
     if(key!==keyRules){keyRules=key;lastRules={...args,p_request:w.crypto.randomUUID()};}
     changingVisibility=true;
     [...editButtons,...visibilityButtons,...fields].forEach(b=>b.disabled=true);
     try{
      const data=await rpc('r7vik_admin_cup_eligibility',lastRules);
      if(['saved','already_saved'].includes(data?.status)){
       void w.r7vikCups?.refresh(true);
       if(current())await mount('Допуск автомобиля сохранён.');
      }else if(['locked','conflict'].includes(data?.status)){
       if(current())await mount(data.status==='locked'?errors.locked:errors.stale);
      }else if(data?.status==='invalid'){
       if(current())ruleStatus.textContent='Проверь марку, границы мощности и цену.';
      }else throw Error('Нет подтверждения изменения');
     }catch{if(current())ruleStatus.textContent='Нет подтверждения. Можно повторить запрос.';}
     finally{changingVisibility=false;if(current())[...editButtons,...visibilityButtons,...fields].forEach(b=>b.disabled=false);}
    });
   }
   if(c.can_change_window){
    const details=add(row,'details');
    add(details,'summary','Точные даты (UTC)');
    add(details,'p','Начало в выбранную неделю (UTC), конец может быть на следующей. От 5 минут до 7 суток.');
    const stamp=value=>new Date(value).toISOString().slice(0,16);
    const dateInput=(caption,value)=>{
     const input=add(add(details,'label',caption+' '),'input');input.type='datetime-local';
     input.setAttribute('aria-label',caption);input.value=stamp(value);input.required=true;
     return input;
    };
    const opens=dateInput('Начало турнира (UTC)',c.starts_at);
    const closes=dateInput('Конец турнира (UTC)',c.ends_at);
    const saveDates=add(details,'button','Сохранить даты');saveDates.type='button';saveDates.className='btn btn-secondary btn-sm';
    const resetDates=c.exact_window?add(details,'button','Вернуть полную неделю'):null;
    if(resetDates){resetDates.type='button';resetDates.className='btn btn-secondary btn-sm';}
    const dateButtons=[saveDates,...(resetDates?[resetDates]:[])];
    visibilityButtons.push(...dateButtons);
    const dateStatus=add(details,'p');dateStatus.setAttribute('role','status');
    let last=null;
    const commitDates=async reset=>{
     if(!current()||pending||editing||changingVisibility)return;
     let start=null,end=null;
     if(!reset){
      if(!opens.reportValidity()||!closes.reportValidity())return;
      const low=Date.parse(opens.value+'Z'),high=Date.parse(closes.value+'Z');
      if(!Number.isFinite(low)||!Number.isFinite(high)||high-low<300000||high-low>604800000){
       dateStatus.textContent='Укажи даты с промежутком от 5 минут до 7 суток.';return;
      }
      start=new Date(low).toISOString();end=new Date(high).toISOString();
     }
     changingVisibility=true;
     [...editButtons,...visibilityButtons].forEach(b=>b.disabled=true);
     if(!last||last.p_opens!==start||last.p_closes!==end){
      last={p_id:c.id,p_revision:c.revision,p_opens:start,p_closes:end,p_request:w.crypto.randomUUID()};
     }
     try{
      const answer=await rpc('r7vik_admin_cup_window',last);
      if(['saved','already_saved'].includes(answer?.status)){
       void w.r7vikCups?.refresh(true);
       if(current())await mount(reset?'Возвращено расписание на полную неделю.':'Даты турнира сохранены.');
      }else if(['locked','conflict'].includes(answer?.status)){
       if(current())await mount(answer.status==='locked'?errors.locked:errors.stale);
      }else if(['invalid','window'].includes(answer?.status)){
       last=null;
       if(current())dateStatus.textContent='Начало должно быть в будущем и в выбранную неделю. Длительность: от 5 минут до 7 суток.';
      }else throw Error('Нет подтверждения изменения');
     }catch{if(current())dateStatus.textContent='Сервер не подтвердил сохранение. Можно повторить.';}
     finally{changingVisibility=false;if(current())[...editButtons,...visibilityButtons].forEach(b=>b.disabled=false);}
    };
    saveDates.addEventListener('click',()=>void commitDates(false));
    resetDates?.addEventListener('click',()=>void commitDates(true));
   }
   if(removable.has(c.id))addRemoval(row,removable.get(c.id));
   else if(c.can_change_visibility){
    const button=add(row,'button',c.retired?'Вернуть в расписание':'Снять с расписания');
    button.type='button';button.className=c.retired?'btn btn-secondary btn-sm':'btn btn-danger btn-sm';
    visibilityButtons.push(button);
    let request=null;
    bindVisibilityConfirmation(row,button,c.retired,async()=>{
     changingVisibility=true;
     [...editButtons,...visibilityButtons].forEach(b=>b.disabled=true);
     request??=w.crypto.randomUUID();
     try{
      const answer=await rpc('r7vik_admin_cup_visibility',{p_id:c.id,p_revision:c.revision,p_retired:!c.retired,p_request:request});
      if(['saved','already_saved'].includes(answer?.status)){
       void w.r7vikCups?.refresh(true);
       if(current())await mount(c.retired?'Турнир возвращён в расписание.':'Турнир снят с расписания.');
      }else if(['locked','conflict','invalid'].includes(answer?.status)){
       if(current())await mount(answer.status==='locked'?errors.locked:errors.stale);
      }else throw Error('Нет подтверждения изменения');
     }catch{if(current())result.textContent='Нет подтверждения. Повтори действие.';}
     finally{changingVisibility=false;if(current())[...editButtons,...visibilityButtons].forEach(b=>b.disabled=false);}
    });
   }
  }
  function localStamp(stamp){
   const time=new Date(stamp),local=t=>String(t).padStart(2,'0');
   if(!Number.isFinite(+time))return '';
   return [time.getFullYear(),local(time.getMonth()+1),local(time.getDate())].join('-')+'T'+
    [local(time.getHours()),local(time.getMinutes())].join(':');
  }
  function dateWindow(){
   if(Boolean(n.from.value)!==Boolean(n.to.value))return null;
   if(!n.from.value){
    const week=schedule.weeks.find(x=>x.count<4);
    return week?{p_week:week.week,p_opens:null,p_closes:null}:null;
   }
   const opens=new Date(n.from.value),closes=new Date(n.to.value),duration=closes-opens;
   if(localStamp(opens)!==n.from.value||localStamp(closes)!==n.to.value||duration<300000||duration>604800000)return null;
   const week=schedule.weeks.find(x=>opens>=new Date(x.starts_at)&&opens<new Date(x.ends_at)&&x.count<4);
   if(!week)return null;
   return {p_week:week.week,p_opens:opens.toISOString(),p_closes:closes.toISOString()};
  }
  function argumentsForSave(){
   if(!fields.every(el=>el.reportValidity()))return null;
   const title=n.name.value.trim();
   if(!/^[-A-Za-zА-Яа-яЁё0-9 .:_№+/]{3,50}$/u.test(title)||!/[A-Za-zА-Яа-яЁё0-9]/u.test(title)||+n.cash.value + +n.gold.value + +n.vip.value===0){
    result.textContent='Введи название из 3–50 букв, цифр или простых символов и ненулевую награду.';return null;
   }
   const base={p_title:title,p_min_class:editing?.min_class??'D',p_respect:editing?.respect??0,
    p_currency:n.currency.value,p_fee:+n.fee.value,p_cash:+n.cash.value,p_gold:+n.gold.value,p_vip:+n.vip.value,
    // An online custom edition requires an art ID. Bronze is the existing
    // online fallback whenever no specific trophy is configured in this form.
    p_art:n.art.value||art[0][0],p_request:w.crypto.randomUUID()};
   if(editing)return {...base,p_id:editing.id,p_revision:editing.revision,p_week:editing.week};
   const timing=dateWindow();
   if(!timing){result.textContent='Укажи начало в одной из четырёх следующих недель с доступным местом и окончание через 5 минут–7 суток.';return null;}
   if(+n.max.value!==0&&+n.max.value<+n.min.value){result.textContent=errors.options;return null;}
   const exact=classes.includes(n.cls.value)?n.cls.value:null;
   return {...base,...timing,p_brand:n.brand.value,p_min_hp:+n.min.value,p_max_hp:+n.max.value,
    p_max_price:+n.price.value,p_exact:exact,p_car:n.car.value||null};
  }
  if(pending){
   const a=pending.args;
   if(pending.edit){
    const saved=schedule.cups.find(x=>x.id===a.p_id);
    if(saved)setEditing(saved);
   }else{
    n.from.value=a.p_opens?localStamp(a.p_opens):'';n.to.value=a.p_closes?localStamp(a.p_closes):'';
    n.brand.value=a.p_brand;n.min.value=String(a.p_min_hp);n.max.value=String(a.p_max_hp);
    n.price.value=String(a.p_max_price);n.cls.value=a.p_exact??'ALL';n.car.value=a.p_car??'';
   }
   n.name.value=a.p_title;n.currency.value=a.p_currency;n.fee.value=String(a.p_fee);
   n.cash.value=String(a.p_cash);n.gold.value=String(a.p_gold);n.vip.value=String(a.p_vip);n.art.value=a.p_art;
   refreshPreview();
   result.textContent='Ответ не подтверждён. Можно безопасно повторить этот же запрос.';
  }
  configure();
  mountPrizeEditor({target,w,d,rpc,who,current,add});
  listen(formButton,'click',async()=>{
   if(!current()||pending?.busy||changingVisibility)return;
   if(!pending){
    const args=argumentsForSave();if(!args)return;
    pending={who,edit:!!editing,busy:false,args};
   }
   const cur=pending;
   cur.busy=true;configure();result.textContent='Сохраняем расписание…';
   try{
    const x=await rpc(cur.edit?'r7vik_admin_cup_edit':'r7vik_admin_cup_create_full',cur.args);
    if(pending!==cur||account()!==who)return;
    if((cur.edit?['saved','already_saved']:['created','already_created']).includes(x?.status)){
     pending=null;
     if(current()){
      if(cur.edit)setEditing(null);
      else{n.name.value='';n.art.value='';refreshPreview();}
      void mount(cur.edit?'Изменения турнира сохранены.':'Турнир добавлен в расписание.');
     }
     void w.r7vikCups?.refresh(true);
    }else if(errors[x?.status]){
     pending=null;
     if(current()){
      const msg=cur.edit&&x.status==='conflict'?errors.stale:errors[x.status];
      if(['conflict','locked','week','limit'].includes(x.status)){if(cur.edit)setEditing(null);void mount(msg);}
      else result.textContent=msg;
     }
    }else throw Error('Нет подтверждения');
   }catch{if(current())result.textContent='Нет ответа. Повтори тот же запрос: второй турнир не создастся.';}
   finally{cur.busy=false;if(current())configure();}
  });

 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount};
}
