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
 const account=()=>w.r7vikBankAdminAccount?.();
 const add=(host,tag,label)=>{const e=d.createElement(tag);if(label)e.textContent=label;host.appendChild(e);return e;};
 const rpc=async(name,args)=>{const r=await client.rpc(name,args);if(r.error)throw Error('Сервер не подтвердил запрос.');return r.data;};
 async function mount(notice=''){
  const target=d.getElementById('r7vik-v62-adm-tourn'),who=account();
  if(!target||!who)return;
  if(pending&&pending.who!==who)pending=null;
  d.getElementById('r7vikCustomCupAdmin')?.remove();
  const panel=add(target,'section');panel.id='r7vikCustomCupAdmin';panel.className='card';
  const heading=add(panel,'h3','Создать турнир 402 м');
  add(panel,'p','Выбери одну из четырёх следующих недель: старт и финиш в понедельник в 00:00 UTC. Опубликованные турниры можно исправить до начала. Условия начавшихся турниров защищены.');
  const result=add(panel,'p','Проверяем расписание…');result.setAttribute('role','status');
  const current=()=>panel.isConnected&&account()===who;
  let schedule;
  try{schedule=await rpc('r7vik_admin_cup_schedule');}catch{if(current())result.textContent='Серверное расписание недоступно.';return;}
  if(!current())return;
  if(schedule?.status!=='ready'||!Array.isArray(schedule.weeks)||!Array.isArray(schedule.cups)){result.textContent='Серверное расписание недоступно.';return;}
  result.textContent=notice;
  let editing=null;
  const form=add(panel,'form'), fields=add(form,'fieldset');
  const input=(title,tag='input')=>{
   const el=add(add(fields,'label',title+' '),tag);el.setAttribute('aria-label',title);return el;
  };
  const number=(title,max)=>{const el=input(title);el.type='number';el.min='0';el.max=String(max);el.step='1';el.value='0';el.required=true;return el;};
  const select=(title,choices)=>{const el=input(title,'select');el.required=true;for(const [v,t] of choices)add(el,'option',t).value=String(v);return el;};
  const name=input('Название');name.required=true;name.minLength=3;name.maxLength=50;
  const week=select('Неделя',schedule.weeks.map(x=>[x.week,range(x)+' · '+x.count+'/4']));
  schedule.weeks.forEach((x,i)=>{week.options[i].disabled=x.count>=4;});week.value=String(schedule.weeks.find(x=>x.count<4)?.week??'');
  const cls=select('Минимальный класс',['D','C','B','A','S','X'].map(v=>[v,v+' и выше']));
  const respect=number('Респект',100000);
  const currency=select('Валюта взноса',Object.entries(currencies));
  const fee=number('Взнос (0 = бесплатно)',limits.cash);
  currency.addEventListener('change',()=>{fee.max=String(limits[currency.value]);});
  const cash=number('Первое место: наличные',100000),gold=number('Золото',50),vip=number('VIP',20);
  add(fields,'p','2–3 места: 50% · 4–10 места: 25% · Кубок: топ-10.');
  const trophy=select('Кубок',art);
  const createOptions=add(fields,'details');
  add(createOptions,'summary','Даты, допуск и призовая машина');
  add(createOptions,'p','Необязательные условия. Начало в выбранную неделю (UTC), конец может быть на следующей.');
  const classes=['D','C','B','A','S','X'];
  const settingsField=(title,tag='input')=>{
   const el=add(add(createOptions,'label',title+' '),tag);el.setAttribute('aria-label',title);return el;
  };
  const makeNum=(title,max)=>{
   const el=settingsField(title);el.type='number';el.min='0';el.max=String(max);el.step='1';el.value='0';return el;
  };
  const timeFrom=settingsField('Начало при создании (UTC)');timeFrom.type='datetime-local';
  const timeTo=settingsField('Конец при создании (UTC)');timeTo.type='datetime-local';
  const newBrand=settingsField('Марка при создании');newBrand.maxLength=32;
  const newMin=makeNum('Мин. мощность при создании',10000),newMax=makeNum('Макс. мощность при создании',10000),newPrice=makeNum('Макс. цена по ценнику при создании',1000000000);
  const newExact=settingsField('Только класс при создании','select');
  const newCar=settingsField('Призовая машина при создании','select');
  const modelOptions=(schedule.prize_cars||[]).filter(x=>/^[a-z0-9_]{2,64}$/.test(x.id)&&typeof x.name==='string');
  add(newExact,'option','Без точного класса').value='';
  for(const x of classes)add(newExact,'option',x).value=x;
  add(newCar,'option','Без машины').value='';
  for(const x of modelOptions)add(newCar,'option',x.name).value=x.id;
  const utc=value=>value?new Date(value+'Z').toISOString():null;
  const validateOptions=()=>{
   if(Boolean(timeFrom.value)!==Boolean(timeTo.value)){result.textContent=errors.window;return;}
   let from=null,to=null;
   try{from=utc(timeFrom.value);to=utc(timeTo.value);}catch{result.textContent=errors.window;return;}
   const rangeWeek=schedule.weeks.find(x=>x.week===Number(week.value));
   if(from&&(!rangeWeek||Date.parse(from)<Date.parse(rangeWeek.starts_at)||Date.parse(from)>=Date.parse(rangeWeek.ends_at)||Date.parse(to)-Date.parse(from)>604800000||Date.parse(to)-Date.parse(from)<300000)){
    result.textContent=errors.window;return;
   }
   const lo=Number(newMin.value),hi=Number(newMax.value),cap=Number(newPrice.value);
   const classOk=!newExact.value||classes.indexOf(newExact.value)>=classes.indexOf(cls.value);
   if(!classOk||(hi>0&&hi<lo)){result.textContent=errors.options;return;}
   return {p_opens:from,p_closes:to,p_brand:newBrand.value.trim(),p_min_hp:lo,p_max_hp:hi,
    p_max_price:cap,p_exact:newExact.value||null,p_car:newCar.value||null};
  };
  const preview=add(fields,'button','Проверить условия');preview.type='submit';preview.className='btn btn-primary btn-sm';
  const cancelEdit=add(fields,'button','Отменить редактирование');cancelEdit.type='button';cancelEdit.className='btn btn-sm';cancelEdit.hidden=true;
  const review=add(form,'section');review.hidden=true;
  const desc=add(review,'p');
  const commit=add(review,'button','Создать турнир');commit.type='button';commit.className='btn btn-primary btn-sm';
  const back=add(review,'button','Изменить черновик');back.type='button';back.className='btn btn-sm';
  const list=d.getElementById('r7vik-v62-reference-adminTournList')||add(panel,'div');
  list.querySelector('[data-r7vik-published-cups]')?.remove();
  const published=add(list,'section');published.dataset.r7vikPublishedCups='1';
  const editButtons=[], visibilityButtons=[];
  let changingVisibility=false;
  const setEditing=c=>{
   editing=c;
   createOptions.hidden=!!c;
   createOptions.querySelectorAll('input,select').forEach(el=>el.disabled=!!c);
   visibilityButtons.forEach(b=>b.disabled=!!c);
   heading.textContent=c?'Редактировать турнир 402 м':'Создать турнир 402 м';
   cancelEdit.hidden=!c;
   name.value=c?.title??'';cls.value=c?.min_class??'D';respect.value=String(c?.respect??0);
   currency.value=c?.currency??'cash';fee.max=String(limits[currency.value]);fee.value=String(c?.fee??0);
   cash.value=String(c?.cash??0);gold.value=String(c?.gold??0);vip.value=String(c?.vip??0);
   trophy.value=c?.art??art[0][0];
   schedule.weeks.forEach((v,i)=>{week.options[i].disabled=v.count>=4&&v.week!==c?.week;});
   week.value=String(c?.week??schedule.weeks.find(x=>x.count<4)?.week??'');
  };
  cancelEdit.addEventListener('click',()=>{if(current()&&!pending)setEditing(null);});
  for(const c of schedule.cups){
   const row=add(published,'div');
   row.style.cssText='background:#0b0d12;border:1px solid var(--gold);border-radius:8px;padding:7px;margin-bottom:6px;font-size:11px;';
   add(row,'strong',c.title);
   add(row,'div',range(c)+' · класс '+c.min_class+' и выше');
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
   if(c.can_change_visibility){
    const button=add(row,'button',c.retired?'Вернуть в расписание':'Снять с расписания');
    button.type='button';button.className=c.retired?'btn btn-secondary btn-sm':'btn btn-danger btn-sm';
    visibilityButtons.push(button);
    let request=null;
    button.addEventListener('click',async()=>{
     if(!current()||pending||editing||changingVisibility)return;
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
  function show(args){
   const x=schedule.weeks.find(v=>v.week===args.p_week);
   desc.textContent=[args.p_title,args.p_opens?range({starts_at:args.p_opens,ends_at:args.p_closes,exact_window:true}):x?range(x):'Неделя № '+args.p_week,
    args.p_exact?'только класс '+args.p_exact:'класс '+args.p_min_class+' и выше',args.p_respect+' Респекта',
    args.p_brand?'марка: '+args.p_brand:null,args.p_min_hp||args.p_max_hp?'мощность: '+args.p_min_hp+(args.p_max_hp?'–'+args.p_max_hp:' и выше')+' л.с.':null,
    args.p_max_price?'цена по ценнику: до '+args.p_max_price:null,args.p_car?'призовая машина: '+modelOptions.find(m=>m.id===args.p_car)?.name:null,
    args.p_fee?'взнос '+args.p_fee+' ('+currencies[args.p_currency]+')':'бесплатно',
    '1-е место: '+args.p_cash+' $ / '+args.p_gold+' золота / '+args.p_vip+' VIP',
    'кубок «'+art.find(v=>v[0]===args.p_art)[1]+'»'].filter(Boolean).join(' · ');
   commit.textContent=pending.edit?'Сохранить турнир':'Создать турнир';
   [...editButtons,...visibilityButtons].forEach(b=>b.disabled=true);
   back.disabled=pending.sent;fields.disabled=true;review.hidden=false;
  }
  if(pending){if(pending.edit)setEditing(schedule.cups.find(x=>x.id===pending.args.p_id)||null);show(pending.args);if(pending.sent)result.textContent='Если ответ не дошёл, повтори тот же запрос.';}
  form.addEventListener('submit',e=>{
   e.preventDefault();if(!current()||pending||changingVisibility||!form.reportValidity())return;
   const title=name.value.trim();
   if(!/^[-A-Za-zА-Яа-яЁё0-9 .:_№+/]{3,50}$/u.test(title)||!/[A-Za-zА-Яа-яЁё0-9]/u.test(title)||Number(cash.value)+Number(gold.value)+Number(vip.value)===0){
    result.textContent='Введи название из 3–50 букв, цифр или простых символов и ненулевую награду.';return;
   }
   const details=editing?{p_id:editing.id,p_revision:editing.revision}:validateOptions();
   if(!details)return;
   pending={who,edit:!!editing,sent:false,busy:false,args:{...details,p_title:title,p_week:Number(week.value),p_min_class:cls.value,p_respect:Number(respect.value),
    p_currency:currency.value,p_fee:Number(fee.value),p_cash:Number(cash.value),p_gold:Number(gold.value),p_vip:Number(vip.value),
    p_art:trophy.value,p_request:w.crypto.randomUUID()}};
   result.textContent='';show(pending.args);
  });
  back.addEventListener('click',()=>{if(!pending||pending.sent)return;pending=null;review.hidden=true;fields.disabled=false;editButtons.forEach(b=>b.disabled=false);visibilityButtons.forEach(b=>b.disabled=!!editing);});
  commit.addEventListener('click',async()=>{
   if(!current()||!pending||pending.busy)return;
   const cur=pending;
   cur.sent=true;cur.busy=true;commit.disabled=true;back.disabled=true;result.textContent='Сохраняем расписание…';
   try{
    const x=await rpc(cur.edit?'r7vik_admin_cup_edit':'r7vik_admin_cup_create_full',cur.args);
    if(pending!==cur||account()!==who)return;
    if((cur.edit?['saved','already_saved']:['created','already_created']).includes(x?.status)){
     pending=null;
     if(current())void mount(cur.edit?'Изменения турнира сохранены.':'Турнир добавлен в расписание.');
     void w.r7vikCups?.refresh(true);
    }else if(errors[x?.status]){
     pending=null;if(current()){
      const msg=cur.edit&&x.status==='conflict'?errors.stale:errors[x.status];
      if(['conflict','locked','week','limit'].includes(x.status))void mount(msg);
      else{review.hidden=true;fields.disabled=false;editButtons.forEach(b=>b.disabled=false);visibilityButtons.forEach(b=>b.disabled=!!editing);result.textContent=msg;}
     }
    }else throw Error('Не получен результат');
   }catch{if(current())result.textContent='Нет ответа. Повтори тот же запрос: повтор не изменит турнир дважды.';}
   finally{cur.busy=false;if(current())commit.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount};
}
