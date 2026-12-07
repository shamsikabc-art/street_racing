const ids=new Set(['f1','f2','f3','f4']);
const currencies=new Set(['cash','gold']);
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const safeTitle=s=>typeof s==='string'&&[...s].length>=1&&[...s].length<=60&&s.trim()===s&&!/[\x00-\x1f\x7f]/u.test(s);
function valid(row) {
 return ids.has(row?.id)&&safeTitle(row.title)&&integer(row.fuel,1,100)&&
  currencies.has(row.currency)&&integer(row.price,1,1e9)&&typeof row.enabled==='boolean'&&integer(row.revision,0,2147483647);
}
export function attachV62FuelAdmin(client,w=window,d=document) {
 let current=null;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const add=(parent,tag,text)=>{
  const e=d.createElement(tag);if(text!==undefined)e.textContent=text;parent.appendChild(e);return e;
 };
 const call=async(name,args={})=>{
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),7000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw new Error('Сервер заправки не подтвердил действие.');
   return data;
  }finally{clearTimeout(timer);}
 };
 async function mount(){
  const target=(d.querySelector?.('#r7vik-v62-adm-city [data-v62-service-anchor=fuel]')??d.getElementById('r7vikAdminSlot-city')),who=account();
  if(!target||!who)return;
  target.querySelector('#r7vikFuelPackAdmin')?.remove();
  const host=add(target,'details');host.id='r7vikFuelPackAdmin';host.open=true;current=host;
  const active=()=>current===host&&host.isConnected&&account()===who;
  add(host,'summary','Заправка: канистры с топливом');
  add(host,'p','Четыре штатные позиции. Новые условия видны на заправке после обновления. Только игровая валюта.');
  const result=add(host,'p','Загружаем настройки…');result.setAttribute('role','status');
  const list=add(host,'div');
  try{
   const view=await call('r7vik_fuel_admin_list');
   if(!active())return;
   if(!Array.isArray(view?.offers)||view.offers.length!==4||new Set(view.offers.map(row=>row?.id)).size!==4||!view.offers.every(valid))
    throw new Error('Сервер вернул неполные настройки.');
   result.textContent='';
   for(const initial of view.offers)render(initial);
  }catch(error){if(active())result.textContent=error.message||'Заправка недоступна.';}
  function render(initial){
   let row=initial;
   const form=add(list,'form'),group=add(form,'fieldset'),heading=add(group,'legend',row.title);
   const item=(text,type)=>{
    const label=add(group,'label',text+' ');label.style.cssText='display:flex;align-items:center;gap:8px;margin:6px 0';
    const e=add(label,type==='select'?'select':'input');if(type!=='select')e.type=type;
    return e;
   };
   const title=item('Название','text'),amount=item('Топливо','number'),currency=item('Валюта','select'),price=item('Цена','number'),enabled=item('В продаже','checkbox');
   title.maxLength=60;title.required=true;
   for(const [el,max] of [[amount,100],[price,1000000000]]){el.min='1';el.max=String(max);el.step='1';el.required=true;}
   for(const [v,t] of [['cash','Наличка'],['gold','Золото']])add(currency,'option',t).value=v;
   const save=add(group,'button','Сохранить для игроков');
      save.dataset.r7vikSharedSave='Предложение заправки';save.type='submit';save.className='btn btn-primary btn-sm';
   const note=add(group,'p','');note.setAttribute('role','status');
   function paint(){
    heading.textContent=row.title;title.value=row.title;amount.value=String(row.fuel);
    currency.value=row.currency;price.value=String(row.price);enabled.checked=row.enabled;
   }
   paint();
   form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(save.disabled||!active()||!form.checkValidity())return;
    const value={...row,title:title.value.trim(),fuel:Number(amount.value),currency:currency.value,price:Number(price.value),enabled:enabled.checked};
    if(!valid(value)){note.textContent='Проверь название, количество топлива, цену и валюту.';return;}
    save.disabled=true;note.textContent='Сохраняем…';
    try{
     const data=await call('r7vik_fuel_admin_write',{
      p_id:row.id,p_title:value.title,p_fuel:value.fuel,p_currency:value.currency,p_price:value.price,
      p_enabled:value.enabled,p_revision:row.revision
     });
     if(!active())return;
     if(!['saved','unchanged','conflict'].includes(data?.result)||!valid(data.offer)||data.offer.id!==row.id)throw new Error();
     row=data.offer;paint();
     note.textContent=data.result==='saved'?'Сохранено на сервере.':data.result==='unchanged'?'Изменений нет.':'Настройка изменилась в другом сеансе. Показаны новые данные.';
     if(data.result==='saved')void w.r7vikSharedTank?.refresh(true);
    }catch{if(active())note.textContent='Сервер не подтвердил сохранение.';}
    finally{if(active())save.disabled=false;}
   });
  }
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount};
}
