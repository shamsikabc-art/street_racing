const max=1200;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const valid=(x,admin)=>x&&typeof x.id==='string'&&uuid.test(x.id)&&typeof x.text==='string'&&x.text.length<=2400
 &&typeof x.date==='string'&&(x.reply===null||typeof x.reply==='string'&&x.reply.length<=2400)
 &&(x.replied===null||typeof x.replied==='string')&&(!admin||typeof x.nickname==='string'&&x.nickname.length<=40);
const errorMessage=(error,fallback)=>error?.code==='P0001'
 ? (error.message==='Ticket already answered'?'Обращение уже получило ответ. Обнови список.':'Лимит обращений достигнут. Попробуй позже.')
 : error?.code==='22023'?'Проверь, что текст содержит от 1 до 1200 символов.':fallback;

export function attachV62Support(client,w=window,d=document){
 const account=()=>w.r7vikArenaAccount?.()??w.r7vikBankAdminAccount?.()??null;
 const request=async(name,args={})=>{
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{w.clearTimeout(timer);}
 };
 const add=(parent,tag,text)=>{
  const e=d.createElement(tag);if(text!==undefined)e.textContent=text;parent.appendChild(e);return e;
 };
 const btn=(p,label,fn,primary=false)=>{
  const b=add(p,'button',label);b.type='button';b.className='btn btn-sm '+(primary?'btn-primary':'btn-secondary');
  b.addEventListener('click',fn);return b;
 };
 const field=(p,label)=>{
  const l=add(p,'label',label+' ');
  const t=add(l,'textarea');t.maxLength=max;t.rows=3;t.required=true;t.style.width='100%';
  return t;
 };
 const setStatus=(p,text)=>{
  const e=add(p,'p',text);e.setAttribute('role','status');return e;
 };
 const time=value=>{
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'':date.toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
 };
 const card=(p,row,isAdmin)=>{
  const c=add(p,'article');c.className='card';c.style.overflowWrap='anywhere';
  add(c,'p',time(row.date)+(isAdmin?' · '+row.nickname:''));
  add(c,'p',(isAdmin?'Игрок: ':'Ты: ')+row.text);
  add(c,'p',row.reply?('Поддержка: '+row.reply):'Ожидает ответа');
  if(row.replied)add(c,'p','Ответ: '+time(row.replied));
  return c;
 };
 // Only update open, foreground inboxes; never redraw a reply being written.
 let refreshPlayer=null,refreshAdmin=null;
 const visible=()=>d.visibilityState==='visible'&&w.navigator?.onLine!==false;
 const tick=()=>{if(visible()){refreshPlayer?.();refreshAdmin?.();}};
 w.setInterval(tick,12000);
 w.addEventListener('online',tick);
 w.addEventListener('r7vik-support-tab',tick);
 d.addEventListener('visibilitychange',tick);
 let version=0,playerRoot=null,owner=null,drafts=new Map(),pending=null;
 function sync(){
  const cur=account();
  if(cur!==owner){owner=cur;drafts=new Map();pending=null;version++;}
  return cur;
 }
 function closePlayer(){
  version++;refreshPlayer=null;
  if(playerRoot)playerRoot.replaceChildren();
  playerRoot=null;
  sync();
 }
 w.r7vikCloseServerSupport=closePlayer;
 w.r7vikOpenServerSupport=root=>{
  if(!root)return;
  closePlayer();
  const who=sync(),ref=version;
  playerRoot=root;
  if(!who){add(root,'p','Войди в онлайн-аккаунт, чтобы написать в поддержку.');return;}
  const alive=()=>sync()===who&&version===ref&&playerRoot===root&&root.isConnected;
  add(root,'p','Обращение увидишь только ты и администратор. Не отправляй пароли, коды и платёжные данные.');
  const input=field(root,'Обращение в поддержку');
  if(pending)input.value=pending.text;
  const status=setStatus(root,'');
  const list=add(root,'div');list.style.maxHeight='15rem';list.style.overflowY='auto';
  let readVersion=0,sending=false,loading=false;
  async function load(quiet=false){
   if(!alive())return;
   if(quiet&&(loading||sending))return;
   const read=++readVersion;loading=true;
   try{
    const rows=await request('r7vik_support_list');
    if(!alive()||read!==readVersion)return;
    if(!Array.isArray(rows)||rows.length>60||!rows.every(x=>valid(x,false)))throw Error();
    list.replaceChildren();
    if(!rows.length)add(list,'p','Обращений пока нет.');
    else for(const row of rows)card(list,row,false);
   }catch{if(!quiet&&alive()&&read===readVersion)status.textContent='Не удалось загрузить обращения. Попробуй обновить список.';}
   finally{if(read===readVersion)loading=false;}
  }
  const send=btn(root,'Отправить обращение',async()=>{
   const value=input.value.trim();
   if(sending||!alive()||!value||value.length>max)return;
   if(pending&&pending.text!==value){status.textContent='Сначала повтори не подтверждённое обращение без изменений.';return;}
   if(!pending){
    const nonce=globalThis.crypto?.randomUUID?.();
    if(!nonce){status.textContent='Сейчас не удаётся отправить обращение.';return;}
    pending={text:value,nonce};
   }
   sending=true;send.disabled=true;
   try{
    const row=await request('r7vik_support_send',{p_text:value,p_nonce:pending.nonce});
    if(!alive())return;
    if(!valid(row,false))throw Error();
    pending=null;input.value='';status.textContent='Обращение сохранено.';
    await load();
   }catch(error){
    if(alive()){
     if(['P0001','22023','42501'].includes(error?.code))pending=null;
     status.textContent=errorMessage(error,'Отправка не подтверждена. Попробуй снова не меняя текст.');
    }
   }finally{if(alive()){sending=false;send.disabled=false;}}
  },true);
  btn(root,'Обновить список',()=>void load());
  refreshPlayer=()=>{if(alive())void load(true);else refreshPlayer=null;};
  void load();
 };
 async function admin(){
  const slot=d.getElementById('r7vikAdminSlot-support');if(!slot)return;
  const who=sync();if(!who)return;
  slot.querySelector('#r7vikSupportControls')?.remove();
  const host=add(slot,'div');host.id='r7vikSupportControls';
  const alive=()=>sync()===who&&host.isConnected;
  const status=setStatus(host,'');
  const board=add(host,'section');
  let answered=false,cursor=null,version=0,loading=false,paged=false,replyCount=0,signature='';
  const panel=slot.closest('#r7vik-v62-adm-support');
  const onScreen=()=>alive()&&!!panel&&!panel.hidden&&host.getClientRects().length>0;
  const editing=()=>replyCount>0||board.contains(d.activeElement)&&d.activeElement?.tagName==='TEXTAREA'
    ||[...board.querySelectorAll('textarea')].some(input=>input.value.trim()!=='');
  async function load(append=false,quiet=false){
   if(!alive()||quiet&&(loading||paged||editing()))return;
   const ref=++version;loading=true;
   if(!quiet)status.textContent='Загружаем обращения…';
   try{
    const args={p_answered:answered};
    if(append&&cursor)Object.assign(args,cursor);
    const rows=await request('r7vik_support_admin_list',args);
    if(!alive()||ref!==version)return;
    if(!Array.isArray(rows)||rows.length>25||!rows.every(x=>valid(x,true)))throw Error();
    const key=JSON.stringify([answered,rows]);
    if(quiet&&(!onScreen()||editing()||key===signature))return;
    if(!append){board.replaceChildren();cursor=null;paged=false;signature=key;}
    else paged=true;
    board.querySelector('#r7vikSupportMore')?.remove();
    status.textContent=!rows.length&&!append?'Нет обращений.':'';
    for(const row of rows){
     const c=card(board,row,true);
     if(row.reply!==null)continue;
     const input=field(c,'Ответ игроку');
     const draft=drafts.get(row.id);if(draft)input.value=draft.text;
     const msg=setStatus(c,'');
     const reply=btn(c,'Отправить этому игроку',async()=>{
      const value=input.value.trim();
      if(!alive()||reply.disabled||!value||value.length>max)return;
      let current=drafts.get(row.id);
      if(current&&current.text!==value){msg.textContent='Сначала повтори предыдущий ответ без изменений.';return;}
      if(!current){
       const nonce=globalThis.crypto?.randomUUID?.();
       if(!nonce){msg.textContent='Сейчас не удаётся отправить ответ.';return;}
       current={text:value,nonce};drafts.set(row.id,current);
      }
      reply.disabled=true;replyCount++;
      try{
       const ack=await request('r7vik_support_reply',{p_id:row.id,p_text:value,p_nonce:current.nonce});
       if(!alive())return;
       if(!valid(ack,false)||ack.id!==row.id||ack.reply===null)throw Error();
       drafts.delete(row.id);await load();if(alive())status.textContent='Ответ сохранён.';
      }catch(error){
       if(alive()){
        if(['P0001','22023','42501','23505'].includes(error?.code))drafts.delete(row.id);
        reply.disabled=false;msg.textContent=errorMessage(error,'Ответ не подтверждён. Попробуй снова не меняя текст.');
       }
      }finally{replyCount--;}
     },true);
    }
    const last=rows.at(-1);
    cursor=last?{p_before:answered?last.replied:last.date,p_after_id:last.id}:null;
    if(rows.length===25){
     const more=btn(board,'Показать ещё',()=>void load(true));more.id='r7vikSupportMore';
    }
   }catch{if(!quiet&&alive()&&ref===version)status.textContent='Не удалось загрузить обращения. Проверь доступ и связь.';}
   finally{if(ref===version)loading=false;}
  }
  const tools=add(host,'div');
  host.insertBefore(tools,board);
  btn(tools,'Ожидают ответа',()=>{answered=false;void load();});
  btn(tools,'Отвеченные',()=>{answered=true;void load();});
  btn(tools,'Обновить',()=>void load());
  refreshAdmin=()=>{if(onScreen())void load(false,true);else if(!alive())refreshAdmin=null;};
  if(onScreen())void load();
 }
 w.addEventListener('r7vik-admin-open',()=>void admin());
 return Object.freeze({closePlayer});
}
