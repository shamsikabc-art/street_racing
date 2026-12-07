const art=[['bronze','Бронзовый спринт'],['silver','Серебро'],['gold','Золото'],['piston','Поршень'],['alpine','Альпийский'],['carbon','Карбон'],['turquoise','Бирюзовый'],['violet','Фиолетовый'],['wing','Крыло'],['crown','Корона']];
const currencies={cash:'Наличные',gold:'Золото',vip:'VIP'};
const limits={cash:50000,gold:50,vip:20};
const date=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeZone:'UTC'});
const range=x=>date.format(new Date(x.starts_at))+' — '+date.format(new Date(x.ends_at))+' (UTC)';
const errors={limit:'На эту неделю уже назначено четыре турнира.',week:'Неделя больше недоступна. Обнови расписание.',name:'Турнир с таким названием уже есть.',invalid:'Проверь название, взнос и награды.',conflict:'Запрос уже использован для другого турнира.'};
export function attachV62CustomCups(client,w=window,d=document){
 let pending=null;
 const account=()=>w.r7vikBankAdminAccount?.();
 const add=(host,tag,label)=>{const e=d.createElement(tag);if(label)e.textContent=label;host.appendChild(e);return e;};
 const rpc=async(name,args)=>{const r=await client.rpc(name,args);if(r.error)throw Error('Сервер не подтвердил запрос.');return r.data;};
 async function mount(){
  const target=d.getElementById('r7vik-v62-adm-tourn'),who=account();
  if(!target||!who)return;
  if(pending&&pending.who!==who)pending=null;
  d.getElementById('r7vikCustomCupAdmin')?.remove();
  const panel=add(target,'section');panel.id='r7vikCustomCupAdmin';panel.className='card';
  add(panel,'h3','Создать турнир 402 м');
  add(panel,'p','Выбери одну из четырёх следующих недель: старт и финиш в понедельник в 00:00 UTC. Условия и кубок после создания не меняются.');
  const result=add(panel,'p','Проверяем расписание…');result.setAttribute('role','status');
  const current=()=>panel.isConnected&&account()===who;
  let schedule;
  try{schedule=await rpc('r7vik_admin_cup_schedule');}catch{if(current())result.textContent='Серверное расписание недоступно.';return;}
  if(!current())return;
  if(schedule?.status!=='ready'||!Array.isArray(schedule.weeks)||!Array.isArray(schedule.cups)){result.textContent='Серверное расписание недоступно.';return;}
  result.textContent='';
  const form=add(panel,'form'), fields=add(form,'fieldset');
  const input=(title,tag='input')=>add(add(fields,'label',title+' '),tag);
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
  const preview=add(fields,'button','Проверить условия');preview.type='submit';preview.className='btn btn-primary btn-sm';
  const review=add(form,'section');review.hidden=true;
  const desc=add(review,'p');
  const commit=add(review,'button','Создать турнир');commit.type='button';commit.className='btn btn-primary btn-sm';
  const back=add(review,'button','Изменить черновик');back.type='button';back.className='btn btn-sm';
  if(schedule.cups.length){
   const list=add(panel,'ul');
   for(const c of schedule.cups)add(list,'li',c.title+' · '+range(c)+' · класс '+c.min_class+' и выше');
  }
  function show(args){
   const x=schedule.weeks.find(v=>v.week===args.p_week);
   desc.textContent=[args.p_title,x?range(x):'Неделя № '+args.p_week,'класс '+args.p_min_class+' и выше',args.p_respect+' Респекта',
    args.p_fee?'взнос '+args.p_fee+' ('+currencies[args.p_currency]+')':'бесплатно',
    '1-е место: '+args.p_cash+' $ / '+args.p_gold+' золота / '+args.p_vip+' VIP',
    'кубок «'+art.find(v=>v[0]===args.p_art)[1]+'»'].join(' · ');
   back.disabled=pending.sent;fields.disabled=true;review.hidden=false;
  }
  if(pending){show(pending.args);if(pending.sent)result.textContent='Если ответ не дошёл, повтори тот же запрос.';}
  form.addEventListener('submit',e=>{
   e.preventDefault();if(!current()||pending||!form.reportValidity())return;
   const title=name.value.trim();
   if(!/^[-A-Za-zА-Яа-яЁё0-9 .:_№+/]{3,50}$/u.test(title)||!/[A-Za-zА-Яа-яЁё0-9]/u.test(title)||Number(cash.value)+Number(gold.value)+Number(vip.value)===0){
    result.textContent='Введи название из 3–50 букв, цифр или простых символов и ненулевую награду.';return;
   }
   pending={who,sent:false,busy:false,args:{p_title:title,p_week:Number(week.value),p_min_class:cls.value,p_respect:Number(respect.value),
    p_currency:currency.value,p_fee:Number(fee.value),p_cash:Number(cash.value),p_gold:Number(gold.value),p_vip:Number(vip.value),
    p_art:trophy.value,p_request:w.crypto.randomUUID()}};
   result.textContent='';show(pending.args);
  });
  back.addEventListener('click',()=>{if(!pending||pending.sent)return;pending=null;review.hidden=true;fields.disabled=false;});
  commit.addEventListener('click',async()=>{
   if(!current()||!pending||pending.busy)return;
   const cur=pending;
   cur.sent=true;cur.busy=true;commit.disabled=true;back.disabled=true;result.textContent='Сохраняем расписание…';
   try{
    const x=await rpc('r7vik_admin_cup_create',cur.args);
    if(pending!==cur||account()!==who)return;
    if(x?.status==='created'||x?.status==='already_created'){
     pending=null;
     if(current()){review.hidden=true;result.textContent='Турнир добавлен в расписание.';}
     add(panel,'p','Чтобы создать ещё один турнир, открой админку снова.');
     void w.r7vikCups?.refresh(true);
    }else if(errors[x?.status]){
     pending=null;if(current()){
      review.hidden=true;fields.disabled=x.status==='week'||x.status==='limit';result.textContent=errors[x.status];
     }
    }else throw Error('Не получен результат');
   }catch{if(current())result.textContent='Нет ответа. Повтори сохранение: второй турнир не создастся.';}
   finally{cur.busy=false;if(current())commit.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount};
}
