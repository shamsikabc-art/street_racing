const nick=/^[A-Za-z0-9_]{3,24}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const units=[['cash','Наличные',100000],['gold','Золото',100],['vip','VIP',20],['fuel','Топливо',25]];
const reward=m=>[...units.filter(([k])=>Number.isSafeInteger(m[k])&&m[k]>0).map(([k,label])=>label+': +'+m[k]),
 ...(typeof m.rim==='string'&&/^[a-z0-9_]{2,64}$/.test(m.rim)?['Диски: '+(globalThis.r7vikTuningItemName?.('rim',m.rim)||m.rim)]:[]),...(m.trophy?['Кубок турнира']:[]),
 ...(typeof m.prize_car==='string'&&/^[a-z0-9_]{2,64}$/.test(m.prize_car)?['Машина: '+(m.prize_car_name||m.prize_car)]:[])].join(' · ');
const messages={unavailable:'Получатель больше не найден. Проверь ник.',nonce_conflict:'Подтверждение устарело. Проверь письмо заново.',fuel_disabled:'Серверное топливо сейчас отключено.',limit:'Достигнут лимит отправки писем за час.',fuel_capacity:'Не хватает места в баке. Освободи место и повтори: остальные награды не списаны.',wallet_limit:'Баланс достиг предела.',unclaimed:'Сначала забери награду.'};
export function attachV62Mail(client,w=window,d=document){
 const account=()=>w.r7vikBankAdminAccount?.()||null;
 let pending=null,box=null,actor=null,generation=0,flight=null,refreshId=0,mutation=false,lastCount=0;
 const setPending=n=>{pending=n;w.updateGarageHubBadges?.();};
 function session(){
  const next=account();
  if(next!==actor){actor=next;generation++;refreshId++;box=null;flight=null;mutation=false;lastCount=0;pending=null;}
  return actor;
 }
 async function rpc(name,args={}){
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),6500);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw Error('Сервер не подтвердил действие.');
   return data;
  }finally{w.clearTimeout(timer);}
 }
 const add=(parent,tag,value)=>{const e=d.createElement(tag);if(value!==undefined)e.textContent=value;parent.appendChild(e);return e;};
 const button=(parent,label,fn)=>{const b=add(parent,'button',label);b.type='button';b.className='btn btn-sm btn-secondary';b.addEventListener('click',fn);return b;};
 const status=(parent,text)=>{const e=add(parent,'p',text);e.setAttribute('role','status');return e;};
 const supported=()=>w.R7VIK_ONLINE_CONFIG?.mailEnabled!==false;
 function attached(el){return !!el?.isConnected;}
 async function count(force=false){
  const who=session(),stamp=generation;
  if(!who||!supported()||(!force&&Date.now()-lastCount<15000))return pending;
  if(flight)return flight;
  lastCount=Date.now();const serial=refreshId;
  const task=(async()=>{
   try{const n=await rpc('r7vik_player_mail_count');if(session()===who&&stamp===generation&&serial===refreshId&&Number.isSafeInteger(n)&&n>=0)setPending(n);}
   catch{}
   return pending;
  })();
  flight=task;try{return await task;}finally{if(flight===task)flight=null;}
 }
 async function render(target,note=''){
  const who=session(),stamp=generation;
  if(!target||!who||!supported())return;
  box=target;
  const serial=++refreshId;
  const panel=d.createElement('section');
  panel.className='card';target.replaceChildren(panel);
  const msg=status(panel,note||'Проверяем входящие письма…');
  button(panel,'Обновить',()=>void render(target));
  try{
   const view=await rpc('r7vik_player_mail_read');
   if(session()!==who||generation!==stamp||serial!==refreshId||!attached(target))return;
   if(!Array.isArray(view?.rows)||!Number.isSafeInteger(view.pending))throw Error();
   setPending(view.pending);
   msg.textContent=note||(view.rows.length?'Входящие письма':'Почта пока пуста.');
   const rows=view.rows.filter(m=>uuid.test(m?.id)&&typeof m.title==='string'&&typeof m.body==='string');
   async function act(m,action){
    if(session()!==who||generation!==stamp||mutation)return false;
    mutation=true;++refreshId;
    try{
     const r=await rpc('r7vik_player_mail_act',{p_id:m.id,p_action:action});
     if(session()!==who||generation!==stamp)return false;
     const done=['claimed','already_claimed','archived','read'].includes(r?.result);
     if(!done){msg.textContent=messages[r?.result]||'Действие недоступно.';return false;}
     if((r.result==='claimed'||r.result==='already_claimed')&&r.wallet) w.r7vikMailConfirmed?.(who,r);
     if(m.trophy&&action==='claim')void w.r7vikCups?.refresh?.(true);
     const current=box;
     if(attached(current))await render(current,r.result==='claimed'?'Награда получена.':r.result==='already_claimed'?'Награда уже была получена.':'');
     else void count(true);
     return true;
    }catch{if(session()===who&&generation===stamp)msg.textContent='Не удалось подтвердить действие. Безопасно повтори запрос.';return false;}
    finally{if(session()===who&&generation===stamp)mutation=false;}
   }
   const ready=rows.filter(m=>reward(m)&&!m.claimed);
   if(ready.length>1){
    const all=button(panel,'Забрать все награды',async()=>{
     if(session()!==who||generation!==stamp||mutation)return;
     mutation=true;++refreshId;all.disabled=true;
     let credited=0,blocked=0,wallet=null,fuel=null;const prizeCars=[];
     try{
      for(const m of ready){
       if(session()!==who||generation!==stamp)break;
       try{
        const r=await rpc('r7vik_player_mail_act',{p_id:m.id,p_action:'claim'});
        if(!['claimed','already_claimed'].includes(r?.result)){blocked++;continue;}
        if(r.result==='claimed'){credited++;if(r.prize_car)prizeCars.push(r.prize_car);}
        if(r.wallet)wallet=r.wallet;
        if(Number.isSafeInteger(r.fuel))fuel=r.fuel;
       }catch{blocked++;}
      }
      if(session()===who&&generation===stamp){
       if(wallet)w.r7vikMailConfirmed?.(who,{wallet,fuel,prizeCars});
       if(ready.some(m=>m.trophy))void w.r7vikCups?.refresh?.(true);
       const current=box;
       if(attached(current))await render(current,'Получено: '+credited+(blocked?' · Осталось: '+blocked:'')+'.');
       else void count(true);
      }
     }finally{if(session()===who&&generation===stamp){mutation=false;all.disabled=false;}}
    });
   }
   for(const m of rows){
    const row=add(panel,'article');row.className='card';
    add(row,'h4',m.title);
    const date=new Date(m.sent_at);
    if(Number.isFinite(date.getTime()))add(row,'time',date.toLocaleString('ru-RU')).dateTime=date.toISOString();
    if(m.body){const body=add(row,'p',m.body);body.style.whiteSpace='pre-wrap';body.style.overflowWrap='anywhere';}
    const prizes=reward(m);
    if(prizes)add(row,'p',prizes);
    if(prizes&&!m.claimed)button(row,'Забрать награду',()=>void act(m,'claim')).className='btn btn-sm btn-green';
    else button(row,'В архив',()=>void act(m,'archive'));
    if(!m.read)button(row,'Отметить прочитанным',()=>void act(m,'read'));
    if(m.claimed)add(row,'span','Награда получена');
   }
  }catch{if(session()===who&&generation===stamp&&serial===refreshId&&attached(target))msg.textContent='Почта недоступна. Попробуй обновить.';}
 }
 async function makeProof(p,owner){
  const serialized=JSON.stringify(p);
  const cacheKey='r7vik:pending-mail:'+owner;
  let hash;
  try{
   const bytes=new TextEncoder().encode(serialized);
   hash=Array.from(new Uint8Array(await w.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   const previous=JSON.parse(w.sessionStorage.getItem(cacheKey)||'null');
   if(previous?.hash===hash&&uuid.test(previous.nonce))return {hash,nonce:previous.nonce,cacheKey};
  }catch{}
  const nonce=w.crypto.randomUUID();
  if(hash)try{w.sessionStorage.setItem(cacheKey,JSON.stringify({hash,nonce}));}catch{}
  return {hash,nonce,cacheKey};
 }
 function forget(proof){
  try{const x=JSON.parse(w.sessionStorage.getItem(proof.cacheKey)||'null');if(x?.nonce===proof.nonce)w.sessionStorage.removeItem(proof.cacheKey);}catch{}
 }
 function admin(){
  const target=d.getElementById('r7vikAdminSlot-mail'),who=session(),stamp=generation;
  if(!target||!who||!supported())return;
  target.querySelector?.('#r7vikV62MailControls')?.remove();
  const panel=add(target,'section');panel.id='r7vikV62MailControls';panel.className='card';
  add(panel,'h4','Новое письмо игроку');
  const msg=status(panel,'Укажи точный игровой ник. Письмо отправляется только после отдельного подтверждения.');
  const field=(title,type='text')=>{const label=add(panel,'label',title+' '),el=add(label,type==='textarea'?'textarea':'input');if(type!=='textarea')el.type=type;return el;};
  const to=field('Ник получателя');to.maxLength=24;to.autocomplete='off';
  const subject=field('Заголовок');subject.maxLength=70;
  const body=field('Текст','textarea');body.maxLength=1000;
  const amounts={};
  for(const [k,label,max] of units){const e=field(label,'number');e.min='0';e.max=String(max);e.step='1';e.value='0';amounts[k]=e;}
  const preview=add(panel,'div');preview.setAttribute('aria-live','polite');
  const send=button(panel,'Подтвердить отправку',()=>void submit());send.hidden=true;
  const review=button(panel,'Проверить и показать письмо',()=>void stage());
  let candidate=null,busy=false,edits=0;
  const current=()=>session()===who&&generation===stamp&&attached(panel);
  function invalidate(){++edits;candidate=null;send.hidden=true;preview.replaceChildren();}
  for(const el of [to,subject,body,...Object.values(amounts)])el.addEventListener('input',invalidate);
  function draft(){
   const p={p_nick:to.value.trim(),p_title:subject.value.trim(),p_body:body.value.trim()};
   if(!nick.test(p.p_nick)||!p.p_title||[...p.p_title].length>70||[...p.p_body].length>1000)return;
   for(const [k,,max] of units){const v=Number(amounts[k].value);if(!Number.isInteger(v)||v<0||v>max)return;p['p_'+k]=v;}
   return p;
  }
  async function stage(){
   if(!current()||busy)return;
   invalidate();
   const p=draft(),ver=edits;
   if(!p){msg.textContent='Проверь ник, заголовок и размеры награды.';return;}
   busy=true;review.disabled=true;
   try{
    const found=await rpc('r7vik_player_mail_lookup',{p_nick:p.p_nick});
    if(!current()||ver!==edits)return;
    if(found?.result!=='found'||!nick.test(found.nickname)||!uuid.test(found.recipient)){msg.textContent=messages.unavailable;return;}
    if(p.p_fuel>0&&found.fuel_enabled!==true){msg.textContent=messages.fuel_disabled;return;}
    const trusted={...p,p_nick:found.nickname,p_recipient:found.recipient};
    const proof=await makeProof(trusted,who);
    if(!current()||ver!==edits)return;
    candidate={payload:{...trusted,p_nonce:proof.nonce},proof};
    preview.replaceChildren();
    add(preview,'strong','Получатель: '+found.nickname);
    add(preview,'p',p.p_title);
    if(p.p_body){const details=add(preview,'p',p.p_body);details.style.whiteSpace='pre-wrap';}
    const prizes=reward(Object.fromEntries(units.map(([k])=>[k,p['p_'+k]])));
    if(prizes)add(preview,'p',prizes);
    send.hidden=false;
    msg.textContent='Проверь получателя и содержимое. После подтверждения письмо появится в его игровой почте.';
   }catch{if(current())msg.textContent='Не удалось проверить получателя. Письмо не отправлено.';}
   finally{busy=false;review.disabled=false;}
  }
  async function submit(){
   if(!current()||busy||!candidate)return;
   busy=true;send.disabled=review.disabled=true;
   const picked=candidate;
   try{
    const result=await rpc('r7vik_player_mail_send',picked.payload);
    if(!current())return;
    if(['sent','already_sent'].includes(result?.result)){
     forget(picked.proof);invalidate();
     subject.value=body.value='';for(const el of Object.values(amounts))el.value='0';
     msg.textContent='Письмо подтверждено сервером и доставлено для '+picked.payload.p_nick+'.';
     void count(true);
    }else if(candidate===picked){
     msg.textContent=messages[result?.result]||'Сервер не подтвердил отправку.';
     if(result?.result==='nonce_conflict'){forget(picked.proof);invalidate();}
    }
   }catch{if(current()&&candidate===picked)msg.textContent='Ответ не получен. Повтори подтверждение того же письма; оно не продублируется.';}
   finally{busy=false;send.disabled=review.disabled=false;}
  }
 }
 w.r7vikServerMailPending=()=>{session();return pending;};
 w.r7vikRenderServerMail=render;
 w.r7vikRefreshServerMail=count;
 w.r7vikClearServerMail=()=>{
  generation++;refreshId++;pending=null;lastCount=0;flight=null;mutation=false;
  box?.replaceChildren();box=null;actor=null;
 };

 w.addEventListener('r7vik-admin-open',admin);
 w.addEventListener('online',()=>void count(true));
 w.setInterval(()=>{if(!d.hidden)void count();},20000);
 return Object.freeze({render,count});
}
