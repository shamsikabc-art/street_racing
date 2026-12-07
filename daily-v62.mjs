const defs={
 daily_race_3:['Соверши 3 заезда в гонке',3,1500],
 daily_fuel_5:['Купи 5 бензина',5,1200],
 daily_win_street_2:['Выиграй 2 уличных заезда',2,2000],
 daily_tune_1:['Установи 1 запчасть',1,1000]
};
const periodOk=p=>typeof p==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p);
function valid(q,period,id){
 if(!Object.hasOwn(defs,id)||q?.quest!==id||q.period!==period)return false;
 const [,t,a]=defs[id];
 return q.target===t&&q.reward_cash===a&&typeof q.claimed==='boolean'&&
  Number.isInteger(q.progress)&&q.progress>=0&&q.progress<=t&&(!q.claimed||q.progress===t);
}
export function attachDaily(client,{account,refresh,doc=document,notify=()=>{}}){
 const mounted=new WeakMap();
 const add=(parent,tag,cls,text='')=>{
  const el=doc.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el;
 };
 const get=()=>client.rpc('r7vik_daily_v62_status');
 async function mount(slot,rerun=false){
  const who=account();
  if(!slot||!who||(!rerun&&mounted.get(slot)?.who===who))return;
  const token={who};mounted.set(slot,token);
  const current=()=>slot.isConnected&&account()===who&&mounted.get(slot)===token;
  if(!current())return;
  const timer=slot.parentElement?.querySelector('[data-r7vik-daily-timer]');
  slot.textContent='Загружаем ежедневные задания…';
  if(timer)timer.textContent='—';
  function error(message){
   if(!current())return;
   slot.textContent=message+' ';
   const b=add(slot,'button','btn btn-sm','Обновить');b.type='button';
   b.onclick=()=>void mount(slot,true);
  }
  try{
   const {data,error:err}=await get();
   if(!current())return;
   const period=data?.period, end=Date.parse(data?.reset_at);
   const ids=Object.keys(defs);
   const rows=new Map(Array.isArray(data?.items)?data.items.map(q=>[q?.quest,q]):[]);
   if(err||!periodOk(period)||end!==Date.parse(period+'T00:00:00Z')+86400000||
      end<=Date.now()||rows.size!==ids.length||ids.some(id=>!valid(rows.get(id),period,id))){
     error('Ежедневные задания пока не загрузились.');return;
   }
   function draw(id,card){
    const q=rows.get(id), [title,target,award]=defs[id];
    card.className='contract-item'+(!q.claimed&&q.progress===target?' done':'');
    card.replaceChildren();
    const top=add(card,'div','contract-top');
    add(top,'span','',title);
    const prize=add(top,'span','', '+$'+award.toLocaleString('ru-RU'));
    prize.style.color='var(--gold)';prize.style.fontWeight='800';
    const bar=add(card,'div','contract-prog-bar');
    add(bar,'div','contract-prog-fill').style.width=Math.round(100*q.progress/target)+'%';
    const foot=add(card,'div','contract-foot');
    add(foot,'span','','Прогресс дня: '+q.progress+'/'+target).style.color='var(--muted)';
    if(q.claimed){add(foot,'span','','✅ Получено').style.color='var(--green)';return;}
    if(q.progress<target)return;
    const b=add(foot,'button','btn btn-green btn-sm','🎁 Забрать награду');b.type='button';
    b.onclick=async()=>{
     if(!current()||b.disabled)return;
     b.disabled=true;
     try{
      const reply=await client.rpc('r7vik_daily_v62_claim',{p_quest:id,p_period:period});
      if(!current())return;
      if(reply.error||!valid(reply.data,period,id)||!reply.data.claimed)throw new Error('unconfirmed');
      rows.set(id,reply.data);draw(id,card);notify('🎁 Награда за ежедневное задание получена!');
      try{await refresh(who);}catch{}
     }catch{
      if(current()){b.disabled=false;notify('Не удалось подтвердить награду. Задания обновлены.');void mount(slot,true);}
     }
    };
   }
   slot.replaceChildren();
   for(const id of ids) draw(id,add(slot,'div','contract-item'));
   const tick=()=>{
    if(!current())return;
    if(end<=Date.now()){void mount(slot,true);return;}
    const t=Math.max(0,Math.ceil((end-Date.now())/1000));
    if(timer)timer.textContent=[Math.floor(t/3600),Math.floor(t%3600/60),t%60].map(x=>String(x).padStart(2,'0')).join(':');
    setTimeout(tick,1000);
   };
   tick();
  }catch{error('Ежедневные задания пока не загрузились.');}
 }
 return slot=>mount(slot);
}
