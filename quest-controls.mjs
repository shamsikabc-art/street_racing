async function request(client,name,args) {
 const cancel=new AbortController(),timer=setTimeout(()=>cancel.abort(),6500);
 try{
  const result=client.rpc(name,args);
  return await (result.abortSignal ? result.abortSignal(cancel.signal) : result);
 }finally{clearTimeout(timer);}
}
export function createCloudQuestUI(client, doc, getAccount, refreshWallet) {
 const states=new WeakMap();
 let currentPanel=null,active=false,reading=null;
 globalThis.addEventListener?.('r7vik-quest-settings-saved',()=>{if(!active&&currentPanel?.isConnected)void draw(currentPanel,getAccount(),true);});
 const timer=globalThis.setInterval?.(()=>{if(!active&&doc.visibilityState==='visible'&&currentPanel?.isConnected&&currentPanel.offsetParent!==null)void draw(currentPanel,getAccount(),true,true);},15000);
 timer?.unref?.();
 function text(el,value){el.replaceChildren();el.textContent=value;}
 const status=async account=>{
  if(reading?.account===account)return reading.result;
  const result=request(client,'r7vik_quest_daily_status');
  const read={account,result};reading=read;
  try{return await result;}finally{if(reading===read)reading=null;}
 };
 async function draw(el, account, force=false, quiet=false) {
  if(!account||!el||getAccount()!==account)return;
  if(states.get(el)===account&&!force)return;
  states.set(el,account);
  currentPanel=el;
  if(!quiet)text(el,'Загружаем задание Арены…');
  const current=()=>el.isConnected&&getAccount()===account;
  function retry(message){
   if(!current())return;
   text(el,message+' ');
   const button=doc.createElement('button');button.type='button';button.className='btn btn-sm';
   button.textContent='Обновить';button.onclick=()=>void draw(el,account,true);el.append(button);
  }
  function show(data){
   if(!current())return;
   if(!validView(data)){retry('Не удалось загрузить задание Арены.');return;}
   if(data.claimed){text(el,'Награда за заезды получена: $'+data.claimed_cash.toLocaleString('ru-RU')+'.');return;}
   if(!data.enabled){text(el,'Ежедневное задание Арены отключено.');return;}
   text(el,'Арена: проведи подтверждённые заезды · '+data.progress+'/'+data.target+' · $'+data.reward_cash.toLocaleString('ru-RU')+'. Сброс в 00:00 UTC.');
   if(data.progress<data.target)return;
   const button=doc.createElement('button');button.type='button';button.className='btn btn-green btn-sm';
   button.textContent='Забрать награду';
   button.onclick=async()=>{
    if(!current()||button.disabled)return;
    button.disabled=true;active=true;
    try{
     const reply=await request(client,'r7vik_quest_daily_claim_versioned',{p_period:data.period,p_revision:data.revision});
     if(!current())return;
     if(reply.error){retry('Награда не подтверждена. Проверь актуальные условия.');return;}
     show(reply.data);
     try{await refreshWallet(account);}catch{}
    }catch{retry('Награду не удалось подтвердить.');}finally{active=false;}
   };
   el.append(' ',button);
  }
  try{
   const reply=await status(account);
   if(active)return;
   if(reply.error)retry('Серверное задание Арены пока недоступно.');
   else show(reply.data);
  }catch{retry('Серверное задание Арены пока недоступно.');}
 }
 return el=>draw(el,getAccount());
}
const validView=d=>Number.isSafeInteger(d?.revision)&&d.revision>=0&&typeof d.enabled==='boolean'&&
 Number.isInteger(d.target)&&d.target>=1&&d.target<=30&&Number.isInteger(d.progress)&&d.progress>=0&&d.progress<=d.target&&
 Number.isInteger(d.reward_cash)&&d.reward_cash>=1&&d.reward_cash<=1000000&&
 /^\d{4}-\d{2}-\d{2}$/.test(d.period)&&typeof d.claimed==='boolean'&&(!d.claimed||Number.isInteger(d.claimed_cash));

export function mountQuestAdmin(client,w=window,d=document){
 const add=(p,tag,text)=>{const a=d.createElement(tag);if(text!=null)a.textContent=text;p.appendChild(a);return a;};
 async function mount(){
  const slot=d.getElementById('r7vikAdminSlot-daily');
  const target=slot||d.getElementById('r7vikSharedAdminConfig');if(!target)return;
  target.parentElement?.querySelector('#r7vikQuestAdmin')?.remove();
  const host=d.createElement('details');host.id='r7vikQuestAdmin';if(slot){slot.appendChild(host);host.open=true;}else target.after(host);
  add(host,'summary','Ежедневное задание Арены');
  const msg=add(host,'p','Загружаем настройки…');msg.setAttribute('role','status');
  add(host,'p','Действует сразу для всех игроков. Уже выданная награда не меняется. Старые локальные задания не редактируются здесь.');
  const form=add(host,'form');
  const input=(name,type)=>{
   const label=add(form,'label',name+' ');label.style.cssText='display:flex;align-items:center;gap:8px;margin:6px 0';
   const el=add(label,'input');el.type=type;return el;
  };
  const enabled=input('Задание включено','checkbox');
  const goal=input('Заездов до награды','number'), cash=input('Награда, $','number');
  for(const [el,max] of [[goal,30],[cash,1000000]]){el.min='1';el.max=String(max);el.step='1';el.required=true;}
  const save=add(form,'button','Сохранить для игроков');
      save.dataset.r7vikSharedSave='Общее задание Арены';
  save.className='btn btn-primary btn-sm';save.type='submit';save.disabled=true;
  let cfg=null;
  async function load(){
   try{
    const {data,error}=await request(client,'r7vik_quest_daily_status');
    if(error||!validView(data))throw Error();
    cfg=data;enabled.checked=data.enabled;goal.value=data.target;cash.value=data.reward_cash;save.disabled=false;
    return true;
   }catch{save.disabled=true;return false;}
  }
  msg.textContent=await load()?'':'Серверные настройки недоступны.';
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!cfg||save.disabled||!form.checkValidity())return;
   save.disabled=true;
   try{
    const {data,error}=await request(client,'r7vik_arena_daily_quest_set',{p_enabled:enabled.checked,p_target:Number(goal.value),p_reward:Number(cash.value),p_revision:cfg.revision});
    if(error)throw Error();
    if(data?.saved!==true){msg.textContent='Изменения уже внесены другим сеансом. Проверь новые данные.';await load();return;}
    cfg={...cfg,revision:data.revision};
    msg.textContent='Сохранено на сервере.';
    w.dispatchEvent(new Event('r7vik-quest-settings-saved'));
   }catch{msg.textContent='Сервер не подтвердил сохранение.';}
   finally{save.disabled=!cfg;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
}
