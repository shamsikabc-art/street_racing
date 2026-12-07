export function createCloudQuestUI(client, doc, getAccount, refreshWallet) {
 const states=new WeakMap();
 function text(el,value){el.replaceChildren();el.textContent=value;}
 const status=async()=>client.rpc('r7vik_quest_daily_status');
 async function draw(el, account, force=false) {
  if(!account||!el||getAccount()!==account)return;
  if(states.get(el)===account&&!force)return;
  states.set(el,account);
  text(el,'Загружаем задание Арены…');
  const current=()=>el.isConnected&&getAccount()===account;
  function retry(message){
   if(!current())return;
   text(el,message+' ');
   const button=doc.createElement('button');button.type='button';button.className='btn btn-sm';
   button.textContent='Обновить';button.onclick=()=>void draw(el,account,true);el.append(button);
  }
  function show(data){
   if(!current())return;
   const safe=Number.isInteger(data?.progress)&&data.progress>=0&&data.progress<=3&&
     data.target===3&&/^\d{4}-\d{2}-\d{2}$/.test(data.period)&&typeof data.claimed==='boolean'&&data.reward_cash===1500;
   if(!safe){retry('Не удалось загрузить задание Арены.');return;}
   text(el,'Арена: проведи 3 подтверждённых заезда · '+data.progress+'/3 · $1 500. Сброс в 00:00 UTC.');
   if(data.claimed){el.append(' Награда получена.');return;}
   if(data.progress<3)return;
   const button=doc.createElement('button');button.type='button';button.className='btn btn-green btn-sm';
   button.textContent='Забрать награду';
   button.onclick=async()=>{
    if(!current()||button.disabled)return;
    button.disabled=true;
    try{
     const reply=await client.rpc('r7vik_quest_daily_claim',{p_period:data.period});
     if(!current())return;
     if(reply.error){retry('Награду не удалось подтвердить.');return;}
     show(reply.data);
     try{await refreshWallet(account);}catch{}
    }catch{retry('Награду не удалось подтвердить.');}
   };
   el.append(' ',button);
  }
  try{
   const reply=await status();
   if(reply.error)retry('Серверное задание Арены пока недоступно.');
   else show(reply.data);
  }catch{retry('Серверное задание Арены пока недоступно.');}
 }
 return el=>draw(el,getAccount());
}
