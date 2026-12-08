export function attachDakarAvailability(client,w=window,d=document){
 const account=()=>w.r7vikArenaAccount?.()??null;
 async function call(name,args={}){
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
  try{const r=await client.rpc(name,args).abortSignal(ac.signal);if(r.error)throw r.error;return r.data;}
  finally{w.clearTimeout(timer);}
 }
 const add=(p,k,t)=>{const e=d.createElement(k);if(t)e.textContent=t;p.appendChild(e);return e;};
 async function mount(){
  const target=d.getElementById('r7vik-v62-reference-adminDakarList'),who=account();
  if(!target||!who)return;
  target.replaceChildren();
  const host=add(target,'div'),msg=add(host,'p','Загружаем этапы…'),list=add(host,'div');
  msg.setAttribute('role','status');
  const current=()=>host.isConnected&&account()===who;
  let busy=false,models=[];
  try{const owned=await call('r7vik_dakar_editor_models');
   if(Array.isArray(owned))models=owned.filter(id=>/^[a-z0-9_]{1,64}$/.test(id));
  }catch{}
  if(!current())return;
  async function load(){
   const data=await call('r7vik_dakar_state');
   if(!current())return;
   const rows=data?.stages;
   if(!Array.isArray(rows)||!rows.every(x=>/^dak(?:[1-9]|[12]\d|3[0-2])$/.test(x.id)&&Number.isSafeInteger(x.availabilityRevision)&&typeof x.enabled==='boolean')){
    msg.textContent='Управление доступностью этапов сейчас недоступно.';return;
   }
   list.replaceChildren();
   const names=w.r7vikDakarStageNames?.()||{};
   for(const stage of rows){
    const row=add(list,'div');
    row.style.cssText='background:#0b0d12;border:1px solid #92400e;border-radius:8px;padding:7px;margin-bottom:6px;font-size:11px;';
    const controls=add(row,'div');controls.style.cssText='display:flex;justify-content:space-between;align-items:center;';
    const title=add(controls,'strong','🏜️ '+(stage.editor?.name||names[stage.id]||'Этап '+stage.id.slice(3))+(stage.enabled?'':' · Скрыт'));
    title.style.color='#fbbf24';
    const b=add(controls,'button',stage.enabled?'Скрыть этап':'Вернуть этап');
    b.type='button';b.className='btn btn-sm btn-secondary';b.dataset.dakarAvailability=stage.id;
    b.onclick=async()=>{
     if(busy||!current())return;
     busy=true;b.disabled=true;
     try{
      const reply=await call('r7vik_dakar_availability_write',{p_id:stage.id,p_enabled:!stage.enabled,p_revision:stage.availabilityRevision});
      if(!current())return;
      if(!['saved','unchanged','conflict','last_stage'].includes(reply?.result))throw Error();
      await load();
      if(current())msg.textContent=reply.result==='last_stage'?'Нельзя скрыть последний доступный этап.':reply.result==='conflict'
        ?'Этап уже изменён. Проверь обновлённый список.':stage.enabled?'Этап скрыт. Начатые заезды и победы сохранены.':'Этап снова доступен.';
      if(reply.result==='saved')void w.r7vikDakarRefresh?.();
     }catch{if(current())msg.textContent='Сервер не подтвердил действие.';}
     finally{busy=false;b.disabled=false;}
    };
    const config=stage.editor;
    if(config&&Number.isSafeInteger(config.revision)&&Number.isSafeInteger(config.power)&&models.includes(config.car)){
     const grid=add(row,'div');grid.className='admin-grid-2';grid.style.cssText='gap:4px;margin-top:5px;';
     const field=(tag,label)=>{const shell=add(grid,'label');shell.className='form-group';shell.style.cssText='margin:0;min-width:0;';
      add(shell,'span',label);const input=add(shell,tag);input.style.cssText='background:#151923;border:1px solid var(--border);color:#fff;padding:4px;border-radius:5px;font-size:11px;width:100%;';
      return input;};
     const name=field('input','Название этапа'),car=field('select','Соперник'),power=field('input','Мощность');
     name.value=config.name||names[stage.id]||'Этап '+stage.id.slice(3);name.maxLength=48;name.dataset.dakarTitle=stage.id;
     const labels=w.r7vikDakarCarLabels?.()||{};
     for(const id of models){const option=add(car,'option',labels[id]||id);option.value=id;}
     car.value=config.car;car.dataset.dakarRival=stage.id;
     power.type='number';power.min=100;power.max=2500;power.step=1;power.value=config.power;power.dataset.dakarPower=stage.id;
     const save=add(grid,'button','Сохранить этап');save.type='button';save.className='btn btn-sm btn-secondary';save.dataset.dakarEditSave=stage.id;
     save.onclick=async()=>{
      if(busy||!current())return;
      const title=name.value.trim(),hp=Number(power.value),selected=car.value;
      const label=[...(labels[selected]||selected).replace(/[\x00-\x1f\x7f<>&"'\x60]/gu,' ').trim()].slice(0,48).join('').trim()||selected;
      if(!title||/[\x00-\x1f\x7f<>&"'\x60]/u.test(title)||!models.includes(selected)||!Number.isInteger(hp)||hp<100||hp>2500){
       msg.textContent='Проверь название, соперника и мощность от 100 до 2500 л.с.';return;
      }
      busy=true;for(const e of [name,car,power,save,b])e.disabled=true;
      try{
       const reply=await call('r7vik_dakar_editor_write',{p_id:stage.id,p_title:title,p_car:selected,p_label:label,p_power:hp,p_revision:config.revision});
       if(!current())return;
       if(!['saved','unchanged','conflict'].includes(reply?.result))throw Error();
       if(reply.result==='saved')await w.r7vikDakarRefresh?.();
       await load();
       if(current())msg.textContent=reply.result==='conflict'?'Этап изменён в другой сессии. Проверь актуальные данные.':'Настройки этапа сохранены.';
      }catch{if(current())msg.textContent='Сервер не подтвердил сохранение.';}
      finally{busy=false;for(const e of [name,car,power,save,b])e.disabled=false;}
     };
    }
   }
   msg.textContent='';
  }
  try{await load();}catch{if(current())msg.textContent='Не удалось загрузить список этапов.';}
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 w.addEventListener('r7vik-route-added',()=>void mount());
}
