export function attachCashPromo(client,w=window,d=document){
 const account=()=>w.r7vikBankAdminAccount?.();
 let redeeming=false;
 async function rpc(name,args) {
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{clearTimeout(timer);}
 }
 const adjust=(p)=>rpc('r7vik_promo_v62_admin',p);
 w.r7vikRedeemOnlinePromo=async()=>{
  const input=d.getElementById('promoCodeInput'),who=account(),code=input?.value.trim().toUpperCase();
  if(!who)return w.showToast?.('Войди в онлайн-аккаунт, чтобы активировать промокод.');
  if(!code||redeeming)return;
  redeeming=true;
  try{
   const result=await rpc('r7vik_cash_promo_redeem',{p_code:code});
   if(account()!==who)return;
   if(result?.result==='mailed'){
    input.value='';void w.r7vikRefreshServerMail?.(true);
    w.showToast?.('Промокод активирован. Награда в игровой почте.');
   }else if(result?.result==='redeemed'){
    input.value='';w.r7vikPromoConfirmed?.(who,result.cash);
    w.showToast?.('Промокод активирован: +$'+Number(result.amount).toLocaleString('ru-RU'));
   }else if(result?.result==='already'){
    try{const x=await w.r7vikOnlineApi.state();if(account()===who&&x.wallet)w.r7vikPromoConfirmed?.(who,x.wallet.cash);}catch{}
    if(result.mail_id)void w.r7vikRefreshServerMail?.(true);
    w.showToast?.(result.mail_id?'Этот промокод уже активирован. Проверь награду в почте.':'Этот промокод уже активирован.');
   }else if(result?.result==='later')w.showToast?.('Слишком много попыток. Попробуй через минуту.');
   else if(result?.result==='locked_reward')w.showToast?.('Этот промокод отключён в новой экономике');
   else if(result?.result==='fuel_disabled')w.showToast?.('Серверное топливо сейчас отключено.');
   else w.showToast?.('Промокод не найден или больше не действует.');
  }catch{w.showToast?.('Сервер не подтвердил активацию. Попробуй снова.');}
  finally{redeeming=false;}
 };
 // Bind only the five controls already present in the authored v62 promo panel.
 // No appended form, guidance, activation field, or second generator.
 function mountPromo(){
  const panel=d.querySelector('[data-v62-original-section="promo"]');
  const who=account();
  if(!panel||!who||panel.dataset.v62PromoBound)return;
  const field=name=>panel.querySelector('#'+name+',#r7vik-v62-reference-'+name);
  const code=field('newPromoCode'),type=field('newPromoType'),value=field('newPromoValue'),max=field('newPromoUses'),list=field('adminPromoList');
  const buttons=[...panel.querySelectorAll('button')];
  const generate=buttons.find(b=>b.textContent.trim()==='🎲');
  const create=buttons.find(b=>b.textContent.trim()==='+ Создать промокод');
  if(!code||!type||!value||!max||!list||!generate||!create)return;
  panel.dataset.v62PromoBound='1';
  // A literal-source shell may still contain its original local click handlers.
  // The synced panel must never run both local and server mutations.
  generate.removeAttribute('onclick');create.removeAttribute('onclick');
  const live=()=>panel.isConnected&&account()===who;
  const fields=[code,type,value,max,generate,create];
  let busy=true,ready=false;
  function setReady(v){
   if(!live())return;
   for(const f of fields){
    f.disabled=!v;
    if(v)f.removeAttribute('title');
   }
  }
  const notify=msg=>{if(live())w.showToast?.(msg);};
  const configure=(el,style,text)=>{
   el.style.cssText=style;
   if(text!==undefined)el.textContent=text;
   return el;
  };
  async function mutate(args){
   if(!live()||busy||!ready)return null;
   busy=true;setReady(false);
   try{
    const reply=await adjust(args);
    if(!live())return null;
    if(['created','removed','existing','missing'].includes(reply?.result))await load();
    return reply;
   }catch{
    notify('Сервер не подтвердил действие. Проверь код и значение награды.');
    return null;
   }finally{
    busy=false;setReady(ready);
   }
  }
  async function load(){
   try{
    const rows=await adjust({p_action:'list'});
    if(!live())return;
    if(!Array.isArray(rows))throw Error();
    const frag=d.createDocumentFragment();
    for(const row of rows){
     if(!/^[A-Z0-9-]{8,32}$/.test(row.code)||typeof row.value!=='string')continue;
     const item=configure(d.createElement('div'),'display:flex; justify-content:space-between; align-items:center; background:#0b0d12; padding:6px 8px; border-radius:6px; margin-bottom:4px; font-size:11px;');
     const description=d.createElement('div');
     const label=configure(d.createElement('strong'),'color:var(--nitro);',row.code);
     const amount=d.createElement('span');amount.textContent=row.reward_type+': '+row.value;
     const usage=configure(d.createElement('span'),'color:var(--muted); font-size:10px;','(использован: '+row.used+'/'+(row.max_uses||'∞')+')');
     description.append(label,' → ',amount,' ',usage);
     const remove=configure(d.createElement('button'),'padding:2px 6px; font-size:10px;','✕');
     remove.type='button';remove.className='btn btn-danger btn-sm';
     remove.setAttribute('aria-label','Удалить промокод '+row.code);
     remove.addEventListener('click',async()=>{
      const reply=await mutate({p_action:'remove',p_code:row.code});
      if(reply?.result==='removed')notify('Промокод удалён.');
     });
     item.append(description,remove);frag.append(item);
    }
    list.replaceChildren(frag);
    ready=true;
   }catch{
    if(!live())return;
    ready=false;notify('Не удалось открыть список промокодов. Открой админку ещё раз.');
   }
  }
  generate.addEventListener('click',()=>{
   if(!live()||busy||!ready)return;
   const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
   code.value='7VIK-'+[...w.crypto.getRandomValues(new Uint8Array(5))].map(n=>letters[n%letters.length]).join('');
  });
  create.addEventListener('click',async()=>{
   if(!live()||busy||!ready)return;
   const p_code=code.value.trim().toUpperCase(),p_type=type.value,p_value=value.value.trim()||'1000';
   const p_max_uses=max.value.trim()===''?0:Number(max.value);
   if(!/^[A-Z0-9-]{8,32}$/.test(p_code))return notify('Введите или сгенерируйте код из 8–32 латинских букв, цифр и дефисов.');
   if(!Number.isInteger(p_max_uses)||p_max_uses<0||p_max_uses>100000)return notify('Проверьте лимит активаций.');
   const reply=await mutate({p_action:'create',p_code,p_type,p_value,p_max_uses});
   if(!live())return;
   if(reply?.result==='created'){code.value='';notify('🎁 Промокод '+p_code+' создан!');}
   if(reply?.result==='existing')notify('Такой промокод уже использовался. Выберите другой код.');
  });
  void load().finally(()=>{busy=false;setReady(ready);});
 }
 w.addEventListener('r7vik-admin-open',mountPromo);
}
