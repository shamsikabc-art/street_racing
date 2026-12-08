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
 const adjust=(p)=>rpc('r7vik_cash_promo_admin',p);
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
   else w.showToast?.('Промокод не найден или больше не действует.');
  }catch{w.showToast?.('Сервер не подтвердил активацию. Попробуй снова.');}
  finally{redeeming=false;}
 };
 const add=(p,t,v)=>{const e=d.createElement(t);if(v)e.textContent=v;p.appendChild(e);return e;};
 const btn=(p,label)=>{const b=add(p,'button',label);b.type='button';b.className='btn btn-sm btn-secondary';return b;};
 async function admin(){
  const slot=d.getElementById('r7vikAdminSlot-promo');
  const place=slot||d.getElementById('r7vikSharedAdminConfig');if(!place)return;
  place.parentElement?.querySelector('#r7vikPromoAdmin')?.remove();
  const host=d.createElement('details');host.id='r7vikPromoAdmin';if(slot){slot.appendChild(host);host.open=true;}else place.after(host);
  add(host,'summary','Промокоды на наличку');
  const status=add(host,'p','');status.setAttribute('role','status');
  const form=add(host,'form'),list=add(host,'ul');
  const input=(name,type,min,max)=>{
   const label=add(form,'label',name+' ');label.style.display='block';
   const f=add(label,'input');f.type=type;f.required=true;
   if(min!==undefined){f.min=String(min);f.max=String(max);f.step='1';}
   return f;
  };
  const code=input('Код','text');code.maxLength=32;code.pattern='[A-Za-z0-9\\x2d]{8,32}';code.autocomplete='off';
  const g=btn(form,'Сгенерировать');
  g.addEventListener('click',()=>{code.value='7VIK-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();});
  const cash=input('Наличка','number',1,1000000),max=input('Лимит активаций','number',1,100000);
  const save=btn(form,'Создать');save.type='submit';save.disabled=true;
  async function load(){
   try{
    const rows=await adjust({p_action:'list'});if(!Array.isArray(rows))throw Error();
    list.replaceChildren();
    for(const row of rows){
      const li=add(list,'li',row.code+' · $'+row.cash+' · '+row.used+'/'+row.max_uses+' ');
      const toggle=btn(li,row.enabled?'Отключить':'Включить');
      toggle.addEventListener('click',async()=>{
       toggle.disabled=true;
       try{await adjust({p_action:'toggle',p_code:row.code,p_enabled:!row.enabled});await load();status.textContent='Изменение сохранено.';}
       catch{status.textContent='Сервер не изменил промокод.';toggle.disabled=false;}
      });
    }
    save.disabled=false;
   }catch{status.textContent='Промокоды недоступны. Проверь вход в админку.';}
  }
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(save.disabled||!form.checkValidity())return;save.disabled=true;
   try{await adjust({p_action:'create',p_code:code.value.trim().toUpperCase(),p_cash:Number(cash.value),p_max_uses:Number(max.value)});
    code.value='';await load();status.textContent='Промокод создан на сервере.';
   }catch{status.textContent='Код не создан: проверь значения или выбери другой код.';save.disabled=false;}
  });
  await load();
 }
 w.addEventListener('r7vik-admin-open',()=>void admin());
}
