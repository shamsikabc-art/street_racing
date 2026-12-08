const routeID=id=>/^loc(?:[1-9]|[12]\d|3[0-2])$/.test(id??'');
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const safe=s=>typeof s==='string'&&s===s.trim()&&[...s].length>=1&&[...s].length<=48&&!/[\x00-\x1f\x7f<>&"'`]/u.test(s);
const valid=x=>routeID(x?.id)&&safe(x.name)&&safe(x.rival)&&integer(x.req,0,1000000)&&integer(x.cash,1,1000000)&&integer(x.respect,0,1000000)&&integer(x.fuel,1,3)&&integer(x.revision,0,2147483647)&&(x.enabled===undefined||typeof x.enabled==='boolean');
export function attachStreetRules(client,w=window,d=document){
 let cache=null,cacheOwner=null,inflight=null,host=null;
 const who=()=>w.r7vikArenaAccount?.()??null;
 const add=(parent,tag,text)=>{const x=d.createElement(tag);if(text)x.textContent=text;parent.appendChild(x);return x;};
 const call=async(name,args={})=>{
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),7000);
  try{const x=await client.rpc(name,args).abortSignal(ac.signal);if(x.error)throw Error();return x.data;}
  finally{clearTimeout(timer);}
 };
 async function refresh(){
  const acc=who();
  if(!acc)return null;
  if(inflight?.acc===acc)return inflight.p;
  const p=(async()=>{
   try{
    const rows=await call('r7vik_street_rules_read');
    if(who()!==acc)return null;
    if(!Array.isArray(rows)||rows.length<4||rows.length>32||!rows.every(valid)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error();
    const changed=cacheOwner!==acc||JSON.stringify(cache)!==JSON.stringify(rows);
    cache=rows;cacheOwner=acc;
    if(changed&&w.r7vikLiveStreetTab?.())w.renderLocations?.();
    return rows;
   }catch{return null;}
   finally{if(inflight?.p===p)inflight=null;}
  })();
  inflight={acc,p};return p;
 }
 w.r7vikStreetRulesSnapshot=()=>cacheOwner===who()?cache:null;
 w.r7vikRefreshStreetRules=refresh;
 w.addEventListener('r7vik-route-added',()=>void mount());
 w.r7vikGetStreetRule=id=>cacheOwner===who()?cache?.find(r=>r.id===id)??null:null;
 async function mount(){
  const slot=d.getElementById('r7vikAdminSlot-tracks'),acc=who();
  if(!slot||!acc)return;
  slot.querySelector?.('#r7vikStreetRuleAdmin')?.remove();
  const panel=add(slot,'div');panel.id='r7vikStreetRuleAdmin';host=panel;
  const active=()=>host===panel&&panel.isConnected&&who()===acc;
  const top=add(panel,'p','Загружаем настройки…');top.setAttribute('role','status');
  const rows=await refresh();
  if(!active())return;
  if(!rows){top.textContent='Не удалось загрузить настройки районов.';return;}
  top.textContent='';
  for(const initial of rows){
   let row=initial;
   const box=add(panel,'details'),summary=add(box,'summary',row.name);
   const form=add(box,'form');
   const group=(title,type,min)=>{
    const g=add(form,'div');g.className='form-group';const l=add(g,'label',title);
    const input=add(l,'input');input.type=type;input.required=true;
    if(type==='text')input.maxLength=48;else{input.min=String(min);input.max='1000000';input.step='1';}
    return input;
   };
   const name=group('Название района','text'),rival=group('Имя соперника','text'),
    req=group('Респект для входа','number',0),cash=group('Приз ($)','number',1),
    prize=group('Респект за победу','number',0);
   const toggle=add(form,'button');toggle.type='button';toggle.className='btn btn-sm btn-secondary';
   toggle.dataset.streetAvailability=row.id;
   const save=add(form,'button','Сохранить для игроков');
   save.type='submit';save.className='btn btn-primary btn-sm';save.dataset.r7vikSharedSave='Улица: '+row.name;
   const note=add(form,'p');note.setAttribute('role','status');
   const paint=()=>{
    summary.textContent=row.name+(row.enabled===false?' · Скрыта':'');
    toggle.textContent=row.enabled===false?'Вернуть трассу':'Скрыть трассу';
    toggle.hidden=row.enabled===undefined;
    save.dataset.r7vikSharedSave='Улица: '+row.name;name.value=row.name;rival.value=row.rival;
    req.value=String(row.req);cash.value=String(row.cash);prize.value=String(row.respect);};
   paint();
   toggle.onclick=async()=>{
    if(!active()||toggle.hidden||toggle.disabled||save.disabled)return;
    const enabled=row.enabled===false;
    toggle.disabled=save.disabled=true;
    try{
     const x=await call('r7vik_street_availability_write',{p_id:row.id,p_enabled:enabled,p_revision:row.revision});
     if(!active())return;
     if(!['saved','unchanged','conflict','last_district'].includes(x?.result)||!valid(x.district)||x.district.id!==row.id)throw Error();
     row=x.district;paint();
     note.textContent=x.result==='last_district'?'Нельзя скрыть последнюю доступную трассу.':
      x.result==='conflict'?'Настройка изменилась в другой вкладке. Загружена актуальная версия.':
      row.enabled?'Трасса доступна игрокам.':'Трасса скрыта. Начатые заезды и результаты сохранены.';
     await refresh();
    }catch{if(active())note.textContent='Не удалось подтвердить изменение статуса.';}
    finally{if(active())toggle.disabled=save.disabled=false;}
   };
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!active()||save.disabled)return;
    const value={...row,name:name.value.trim(),rival:rival.value.trim(),req:Number(req.value),cash:Number(cash.value),respect:Number(prize.value)};
    if([req,cash,prize].some(x=>x.value.trim()==='')||!valid(value)){note.textContent='Проверь имя и целые значения наград и допуска.';return;}
    save.disabled=true;note.textContent='Сохраняем на сервере…';
    try{
     const x=await call('r7vik_street_rules_admin_write',{p_id:row.id,p_title:value.name,p_rival:value.rival,
      p_respect:value.req,p_cash:value.cash,p_prize_respect:value.respect,p_revision:row.revision});
     if(!active())return;
     if(!['saved','unchanged','conflict'].includes(x?.result)||!valid(x.district)||x.district.id!==row.id)throw Error();
     row=x.district;paint();
     note.textContent=x.result==='conflict'?'Настройка изменилась в другой вкладке. Загружена актуальная версия.':
      x.result==='unchanged'?'Изменений нет.':'Сохранено на сервере.';
     if(x.result==='saved')void refresh();
    }catch{if(active())note.textContent='Сервер не подтвердил сохранение.';}
    finally{if(active())save.disabled=false;}
   });
  }
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 w.addEventListener('r7vik-street-rules-view',()=>void refresh());
 w.setInterval?.(()=>{if(d.visibilityState==='visible'&&w.r7vikLiveStreetTab?.())void refresh();},15000);
 return {mount,refresh};
}
