const titles={street:'Выиграй 8 уличных гонок',arena:'Выиграй 4 гонки со случайным подбором'};
export function mountWeeklyQuests(client,w=window,d=document){
 const roots=new Set();let pending=null,writing=false,epoch=0,walletPending=null;
 const account=()=>w.r7vikBankAdminAccount?.();
 const amount=n=>Number.isSafeInteger(n)&&n>=1&&n<=1000;
 const title=(q)=>typeof q?.title==='string'&&q.title.trim()&&Array.from(q.title).length<=100?q.title:titles[q?.id];
 function validSettings(q){
  return q && Object.hasOwn(titles,q.id) && typeof q.title==='string' && title(q)===q.title && amount(q.target) && amount(q.reward_gold);
 }
 async function admin(args={}){
  const who=account();if(!who)throw Error('No account');
  const {data,error}=await rpc('r7vik_admin_weekly_quests',args);
  if(account()!==who||error||!/^\d{4}-\d{2}-\d{2}$/.test(data?.period)||!Array.isArray(data.quests)||data.quests.length!==2||!data.quests.every(validSettings)||new Set(data.quests.map(q=>q.id)).size!==2)throw Error('Weekly editor');
  return data;
 }
 w.r7vikWeeklyQuestAdmin={read:()=>admin(),save:(p_week,p_quests)=>admin({p_week,p_quests})};
 const el=(p,t,v)=>{const n=d.createElement(t);if(v)n.textContent=v;p.appendChild(n);return n;};
 async function rpc(name,args){
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),6500);
  try{
   return await client.rpc(name,args).abortSignal(ac.signal);
  }finally{clearTimeout(timer);}
 }
 async function request(args={}){
  const {data,error}=await rpc('r7vik_weekly_gold',args);
  if(error||!data||!/^\d{4}-\d{2}-\d{2}$/.test(data.period)||data.reward_gold!==3||!Array.isArray(data.quests))throw Error('Weekly');
  return data;
 }
 function active(){
   for(const node of roots)if(!node.isConnected)roots.delete(node);
   return [...roots];
 }
 function button(p,label,fn){
   const b=el(p,'button',label);b.type='button';b.className='btn btn-green btn-sm';b.addEventListener('click',fn);return b;
 }
 function draw(node,data){
   node.replaceChildren();
   const heading=el(node,'div','Недельные задания');
   heading.style.cssText='font-size:12px;font-weight:900;color:var(--nitro);margin-bottom:5px';
   const reset=new Date(data.reset_at);
   const detail=el(node,'div',Number.isFinite(reset.valueOf())?'Новый цикл: '+reset.toLocaleDateString('ru-RU',{timeZone:'UTC'})+' в 00:00 UTC':'Сброс по понедельникам в 00:00 UTC');
   detail.style.cssText='font-size:11px;color:var(--muted);margin-bottom:8px';
   for(const q of data.quests){
    if(!q||!Object.hasOwn(titles,q.id))continue;
    const target=q.target,gold=q.reward_gold??data.reward_gold;
    if(!amount(target)||!amount(gold)||!Number.isInteger(q.progress)||q.progress<0||q.progress>target||typeof q.claimed!=='boolean')continue;
    const card=el(node,'div');card.className='contract-item'+(q.progress===target&&!q.claimed?' done':'');
    const top=el(card,'div');top.className='contract-top';el(top,'span',title(q));
    const reward=el(top,'span','+'+gold+' 🪙');reward.style.cssText='color:var(--gold);font-weight:800;white-space:nowrap';
    const bar=el(card,'div');bar.className='contract-prog-bar';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',title(q));
    bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(target));bar.setAttribute('aria-valuenow',String(q.progress));
    const fill=el(bar,'div');fill.className='contract-prog-fill';fill.style.width=Math.round(100*q.progress/target)+'%';
    const foot=el(card,'div');foot.className='contract-foot';
    const count=el(foot,'span','Прогресс недели: '+q.progress+'/'+target);count.style.color='var(--muted)';
    if(q.claimed){
      const label=el(foot,'span','✅ Получено');label.style.cssText='color:var(--green);font-weight:800';
    }else if(q.progress===target){
      const b=button(foot,'🎁 Забрать награду',()=>void claim(q.id,data.period));b.disabled=writing;
    }else{const label=el(foot,'span',q.progress+' / '+target);label.style.cssText='color:var(--nitro);font-weight:700';}
   }
 }
 function error(text){
  for(const node of active()){
   node.replaceChildren();const e=el(node,'p',text);e.setAttribute('role','status');
   button(node,'Обновить',()=>void refresh());
  }
 }
 async function reconcile(who){
  const marker=walletPending;
  if(marker?.who!==who||account()!==who)return;
  try{
   const x=await w.r7vikOnlineApi.state();
   if(walletPending!==marker||account()!==who||!Number.isSafeInteger(x.wallet?.gold)||!Number.isSafeInteger(x.wallet?.vip))return;
   w.r7vikArenaWallet?.(who,x.wallet);
   if(walletPending===marker)walletPending=null;
  }catch{}
 }
 async function refresh(){
  const who=account();if(!who||writing||!active().length)return;
  if(pending?.who===who)return pending.task;
  const token=++epoch;
  const task=request().then(async data=>{
    if(token!==epoch||who!==account()||writing)return;
    await reconcile(who);
    if(token===epoch&&who===account()&&!writing)for(const e of active())draw(e,data);
   })
    .catch(()=>{if(token===epoch&&who===account()&&!writing)error('Недельные задания: нет связи с сервером.');})
    .finally(()=>{if(pending?.task===task)pending=null;});
  pending={who,task};return task;
 }
 async function claim(id,period){
  const who=account();if(!who||writing)return;
  writing=true;++epoch;pending=null;walletPending={who};
  for(const node of active())for(const b of node.querySelectorAll('button'))b.disabled=true;
  try{
   const data=await request({p_quest:id,p_period:period});
   if(account()!==who)return;
   await reconcile(who);
   if(account()!==who)return;
   writing=false;
   for(const node of active())draw(node,data);
   if(data.paid&&account()===who)w.showToast?.('+'+(data.quests.find(q=>q.id===id)?.reward_gold??data.reward_gold)+' 🪙 за недельное задание');
  }catch{if(account()===who)error('Награда не подтверждена. Обнови прогресс и попробуй снова.');}
  finally{writing=false;}
 }
 w.addEventListener('online',()=>void refresh());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&active().some(x=>x.offsetParent!==null))void refresh();},15000);
 return node=>{if(!node||!account())return;roots.add(node);void refresh();};
}
