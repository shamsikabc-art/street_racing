// Keep the local v62 card controls / styling, use only scoped server writes.
const n=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const safe=s=>typeof s==='string'&&s===s.trim()&&[...s].length>=1&&[...s].length<=48&&!/[\x00-\x1f\x7f<>&"'\x60]/u.test(s);
const known=id=>typeof id==='string'&&/^[a-z0-9_]{1,64}$/.test(id);
const idOK=(s,k)=>typeof s==='string'&&(k==='track'?/^loc(?:[1-9]|[12]\d|3[0-2])$/:/^dak(?:[1-9]|[12]\d|3[0-2])$/).test(s);
const amount=(e,a,b)=>String(e.value).trim()===''?null:n(Number(e.value),a,b)?Number(e.value):null;
const image=s=>typeof s==='string'&&s.length<=280000&&/^data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/.test(s);
const landmarks=[
 ['none','🚫 Без деталей (отключено)'],['pyramids','🔺 Пирамиды и Сфинкс'],['oasis','🌴 Оазис и пальмы'],
 ['camels','🐪 Караван верблюдов'],['ruins','🏛️ Древние руины'],['canyon','🏜️ Красный каньон'],
 ['windmills','🌬️ Ветряки пустыни'],['dubai','🏙️ Дубай и Бурдж-Халифа'],['pinklake','🌸 Розовое озеро Дакар']
];
const selectStyle='background:#151923; border:1px solid var(--border); color:#fff; padding:4px; border-radius:5px; font-size:11px;';
const streetTemplate=`
<div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; margin-bottom:6px;">
 <strong data-route-title></strong><button type="button" class="btn btn-danger btn-sm" style="padding:2px 7px; font-size:10px;" data-route-hide>Удалить</button>
</div>
<div class="admin-grid-2" style="margin-bottom:6px;">
 <div><label style="font-size:10px; color:var(--muted);">Мощность бота</label><input type="number" style="width:100%; ${selectStyle}" data-route-power disabled></div>
 <div><label style="font-size:10px; color:var(--muted);">Приз ($)</label><input type="number" min="1" max="1000000" step="1" style="width:100%; ${selectStyle}" data-route-cash></div>
</div>
<div class="form-group" style="margin-bottom:0;">
 <label style="font-size:10px; color:var(--gold);">Базовая машина соперника:</label>
 <select style="padding:5px; font-size:11px;" data-route-car disabled></select>
</div>
<div style="border-top:1px solid var(--border);padding-top:7px;margin-top:8px;">
 <strong style="font-size:11px;color:var(--gold);">Трасса района</strong>
 <p style="font-size:10px;color:var(--muted);margin:4px 0;" data-route-bgtext></p>
 <img class="admin-street-track-preview" alt="Превью трассы" style="display:block;width:100%;max-width:220px;aspect-ratio:440/225;object-fit:contain;background:#101522;border-radius:5px;margin-bottom:7px;">
 <div class="sprite-admin-row" style="flex-wrap:wrap;">
  <label class="file-upload-label"><span data-route-file-label></span><input type="file" accept="image/png,image/jpeg,image/webp" data-route-file></label>
  <button type="button" class="btn btn-secondary btn-sm" data-route-bgreset>Сбросить фон</button>
 </div>
</div>`;
const dakarTemplate=`
<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
 <strong style="color:#fbbf24;" data-route-title></strong><button type="button" class="btn btn-danger btn-sm" style="padding:2px 6px; font-size:10px;" data-route-hide>✕</button>
</div>
<div class="admin-grid-2" style="gap:4px; margin-bottom:5px;">
 <input type="text" maxlength="48" style="${selectStyle}" data-route-name>
 <select style="${selectStyle}" data-route-car></select>
 <div><span style="color:var(--muted);">Мощность:</span> <input type="number" min="100" max="2500" step="1" style="width:65px; background:#151923; border:1px solid var(--border); color:#fff; padding:3px; border-radius:4px;" data-route-power></div>
</div>
<fieldset style="border:1px solid var(--border);border-radius:6px;min-width:0;margin:0 0 7px;padding:5px;">
 <legend style="color:var(--gold);padding:0 4px;">Награда за победу</legend>
 <div class="admin-grid-2" style="gap:5px;">
 ${[['cash','Наличные ($)'],['rep','Респект (★)'],['gold','Золото (🪙)'],['vip','VIP (💎)']].map(([k,label])=>
   `<label class="form-group" style="margin:0;min-width:0;"><span>${label}</span><input type="number" min="0" max="1000000000" step="1" style="box-sizing:border-box;width:100%;min-width:0;" data-route-${k}></label>`).join('')}
 </div>
</fieldset>
<div class="form-group" style="margin-bottom:5px;">
 <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
  <label style="font-size:10px; color:#fde68a; margin-bottom:0;">Объект запасного рисованного фона:</label>
  <button type="button" class="btn btn-secondary btn-sm" style="padding:2px 7px; font-size:10px;" data-route-lmtoggle></button>
 </div>
 <select style="width:100%; ${selectStyle}" data-route-landmark></select>
</div>
<div style="font-size:10px; color:var(--muted); margin:3px 0 5px;" data-route-bgtext></div>
<div class="sprite-admin-row" style="margin-top:0;">
 <input type="text" maxlength="125000" placeholder="URL заднего фона или загрузите фото" style="flex:1; background:#151923; border:1px solid var(--border); color:#fff; padding:4px 6px; border-radius:5px; font-size:10px;" data-route-image>
 <label class="file-upload-label" style="padding:4px 7px; font-size:10px;">🖼️ Фон<input type="file" accept="image/png,image/jpeg,image/webp" data-route-file></label>
 <button type="button" class="btn btn-secondary btn-sm" style="padding:3px 6px; font-size:10px;" data-route-bgreset>✕</button>
</div>`;
async function packStreet(file,d,w){
 if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>10*1024*1024)throw Error('Выбери PNG, JPEG или WebP до 10 МБ.');
 const url=w.URL.createObjectURL(file);
 try {
  const im=new w.Image();
  await new Promise((ok,bad)=>{im.onload=ok;im.onerror=bad;im.src=url;});
  if(!im.naturalWidth||!im.naturalHeight||Math.abs((im.naturalWidth/im.naturalHeight)/(440/225)-1)>.015)
   throw Error('Нужны пропорции 440 × 225, например 880 × 450.');
  const c=d.createElement('canvas');c.width=440;c.height=225;
  const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,c.width,c.height);
  for(const u of [c.toDataURL('image/png'),c.toDataURL('image/webp',.86),c.toDataURL('image/webp',.71)])
   if(image(u))return u;
  throw Error('Изображение слишком большое для сохранения.');
 }finally{w.URL.revokeObjectURL(url);}
}

export function attachOriginalTracksDakar(client,w=window,d=document) {
 const user=()=>w.r7vikArenaAccount?.()??null;
 const settings=w.r7vikAdminRouteSettings;
 const docs=(tag,host,label)=>{const x=d.createElement(tag);if(label!==undefined)x.textContent=label;host.append(x);return x;};
 const option=(host,id,title)=>{const o=docs('option',host,title);o.value=id;return o;};
 const ref=id=>d.getElementById('r7vik-v62-reference-'+id);
 const ctx=()=>w.r7vikOriginalRouteAdminContext?.()??{tracks:{},dakar:{}};
 async function rpc(name,data={}){
   const c=new AbortController(),t=w.setTimeout(()=>c.abort(),7000);
   try{const {data:value,error}=await client.rpc(name,data).abortSignal(c.signal);if(error)throw error;return value;}
   finally{w.clearTimeout(t);}
 }
 let mountSerial=0,running=false,pendingMount=false;
 const defaults=landmarks.slice(1).map(([k])=>k);
 const validResult=x=>['saved','unchanged','conflict','last_district','last_stage'].includes(x?.result);
 const message={saved:'Сохранено для игроков.',unchanged:'Изменений нет.',conflict:'Настройки уже изменились. Загружены текущие значения.',
  unavailable:'Сервер не подтвердил изменение.',last_district:'Нельзя скрыть последнюю трассу.',last_stage:'Нельзя скрыть последний этап.'};
 async function mount(){
  if(running){pendingMount=true;return;}
  const actor=user(),tracks=ref('adminTracksList'),dakar=ref('adminDakarList');
  if(!actor||!settings||!tracks||!dakar)return;
  const serial=++mountSerial;
  const alive=()=>user()===actor&&serial===mountSerial&&tracks.isConnected&&dakar.isConnected;
  function status(el){
   let p=el.parentElement.querySelector('[data-original-route-message="'+el.id+'"]');
   if(!p){p=d.createElement('p');p.dataset.originalRouteMessage=el.id;p.setAttribute('role','status');p.style.cssText='font-size:11px;color:var(--muted);';el.after(p);}
   return p;
  }
  const tmsg=status(tracks),dmsg=status(dakar),labels=w.r7vikDakarCarLabels?.()||{};
  const dpanel=dakar.closest('[role=tabpanel]')??dakar.parentElement;
  const allOff=[...dpanel.querySelectorAll('button')].find(e=>e.textContent.trim()==='🚫 Откл. все');
  const allOn=[...dpanel.querySelectorAll('button')].find(e=>e.textContent.trim()==='✓ Вкл. все');
  let models=[];
  const say=(el,code)=>{if(alive())el.textContent=message[code]??'Сервер не подтвердил изменение.';};
  const blockAll=()=>[...tracks.querySelectorAll('input, select, button'),...dakar.querySelectorAll('input, select, button'),...(allOff&&allOn?[allOff,allOn]:[])];
  async function act(msg,fn,reload){
   if(running||!alive())return;
   running=true;
   const nodes=blockAll().filter(x=>!x.disabled);
   for(const x of nodes)x.disabled=true;
   try{
    const code=await fn();
    if(!alive())return;
    if(code!=='unavailable'&&code!==null)await reload();
    if(code!==null)say(msg,code);
   }catch{say(msg,'unavailable');}
   finally{
    running=false;
    if(alive())for(const x of nodes)if(x.isConnected)x.disabled=false;
    if(pendingMount){pendingMount=false;void mount();}
   }
  }
  function fill(host,ids,current){
   for(const id of ids)option(host,id,labels[id]??id);
   if(current&&!ids.includes(current))option(host,current,labels[current]??current);
   host.value=current??'';
  }
  async function paintTracks(){
   const rows=await w.r7vikRefreshStreetRules?.();
   if(!alive())return;
   if(!Array.isArray(rows)||!rows.every(x=>idOK(x.id,'track')))throw Error();
   const seed=ctx().tracks;
   tracks.replaceChildren();
   for(const info of rows){
    const data=seed[info.id]??{};
    const box=docs('div',tracks);box.dataset.originalStreet=info.id;
    box.style.cssText='background:#0b0d12; border:1px solid var(--border); border-radius:8px; padding:8px; margin-bottom:8px;';
    box.innerHTML=streetTemplate;
    const el=k=>box.querySelector('[data-route-'+k+']');
    const bg=w.r7vikSharedRaceSetting?.('track',info.id);
    el('title').textContent=info.name+(info.enabled===false?' · Скрыта':'');
    const power=el('power'),car=el('car'),cash=el('cash'),hide=el('hide'),reset=el('bgreset'),file=el('file');
    power.value=String(info.power??data.power??'');power.title='Настройка мощности недоступна для этой онлайн-трассы';
    fill(car,Object.keys(labels).filter(known),info.botCar??data.car);
    car.title='Замена машины соперника недоступна для этой онлайн-трассы';
    cash.value=String(info.cash);cash.dataset.originalStreetPrize=info.id;
    if(info.enabled===false){hide.textContent='Вернуть';hide.classList.replace('btn-danger','btn-secondary');}
    hide.title='Скрывает трассу, не удаляя результаты';
    hide.hidden=typeof info.enabled!=='boolean';
    cash.onchange=()=>{const value=amount(cash,1,1000000);if(value===null){tmsg.textContent='Введи целый приз от 1 до 1 000 000.';return;}
     void act(tmsg,async()=>{
      const reply=await rpc('r7vik_street_rules_admin_write',{p_id:info.id,p_title:info.name,p_rival:info.rival,p_respect:info.req,p_cash:value,p_prize_respect:info.respect,p_revision:info.revision});
      return validResult(reply)?reply.result:'unavailable';
     },paintTracks);};
    hide.onclick=()=>void act(tmsg,async()=>{
     const reply=await rpc('r7vik_street_availability_write',{p_id:info.id,p_enabled:info.enabled===false,p_revision:info.revision});
     return validResult(reply)?reply.result:'unavailable';
    },paintTracks);
    const src=bg||data.preview||'';
    const preview=box.querySelector('img');
    if(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]/.test(src))preview.src=src;else preview.style.display='none';
    el('bgtext').textContent=bg?'Назначен отдельный фон':src?'Встроенный фон района':'Свой фон не назначен';
    el('file-label').textContent=src?'📁 Заменить трассу':'📁 Загрузить трассу';
    reset.hidden=!bg;
    file.onchange=()=>{const chosen=file.files?.[0];file.value='';if(!chosen)return;
     void act(tmsg,async()=>{
      let art;try{art=await packStreet(chosen,d,w);}
      catch(e){if(alive())tmsg.textContent=e.message;return null;}
      if(!alive())return 'unavailable';
      return settings.write('track',info.id,art);
     },paintTracks);};
    reset.onclick=()=>void act(tmsg,()=>settings.write('track',info.id,''),paintTracks);
   }
  }
  const configRow=x=>idOK(x.id,'dakar')&&n(x.availabilityRevision,0,2147483647)&&typeof x.enabled==='boolean';
  let stages=[];
  async function paintDakar(){
   const snapshot=await rpc('r7vik_dakar_state');
   if(!alive())return;
   if(!Array.isArray(snapshot?.stages)||!snapshot.stages.every(configRow))throw Error();
   stages=snapshot.stages;
   const seed=ctx().dakar;
   dakar.replaceChildren();
   for(const [i,st] of stages.entries()){
    const source=seed[st.id]??{};
    const scene=w.r7vikSharedRaceSetting?.('dakar_scene',st.id)??{};
    const reward=w.r7vikSharedRaceSetting?.('dakar',st.id)??source.reward??{};
    const box=docs('div',dakar);box.dataset.originalDakar=st.id;
    box.style.cssText='background:#0b0d12; border:1px solid #92400e; border-radius:8px; padding:7px; margin-bottom:6px; font-size:11px;';
    box.innerHTML=dakarTemplate;
    const el=k=>box.querySelector('[data-route-'+k+']');
    const ed=st.editor??{},name=el('name'),car=el('car'),power=el('power'),hide=el('hide');
    name.value=ed.name||source.name||'Этап '+st.id.slice(3); power.value=String(ed.power??'');
    el('title').textContent='🏜️ '+name.value+(st.enabled?'':' · Скрыт');
    fill(car,models,ed.car);
    for(const [x,title] of [[name,'Название этапа'],[car,'Машина соперника'],[power,'Мощность']])x.setAttribute('aria-label',title);
    const canEdit=models.includes(ed.car)&&n(ed.revision,0,2147483647)&&n(ed.power,100,2500);
    for(const x of [name,car,power])x.disabled=!canEdit;
    const reload=async()=>{await w.r7vikDakarRefresh?.(false);await paintDakar();};
    const update=()=>void act(dmsg,async()=>{
     const title=name.value.trim(),selected=car.value,hp=amount(power,100,2500);
     if(!safe(title)||!models.includes(selected)||hp===null){dmsg.textContent='Проверь название, машину и мощность от 100 до 2500 л.с.';return null;}
     const plain=[...(labels[selected]||selected).replace(/[\x00-\x1f\x7f<>&"'\x60]/gu,' ').trim()].slice(0,48).join('').trim()||selected;
     const r=await rpc('r7vik_dakar_editor_write',{p_id:st.id,p_title:title,p_car:selected,p_label:plain,p_power:hp,p_revision:ed.revision});
     return validResult(r)?r.result:'unavailable';
    },reload);
    if(canEdit)name.onchange=car.onchange=power.onchange=update;
    if(!st.enabled){hide.textContent='Вернуть';hide.classList.replace('btn-danger','btn-secondary');}
    hide.title=st.enabled?'Скрыть этап, не удаляя результаты':'Вернуть скрытый этап';
    hide.onclick=()=>void act(dmsg,async()=>{
     const r=await rpc('r7vik_dakar_availability_write',{p_id:st.id,p_enabled:!st.enabled,p_revision:st.availabilityRevision});
     return validResult(r)?r.result:'unavailable';
    },reload);
    const keys=['cash','rep','gold','vip'];
    for(const k of keys){
     const x=el(k);x.value=String(reward[k]??0);
     x.onchange=()=>void act(dmsg,()=>{
      const values=Object.fromEntries(keys.map(k=>[k,amount(el(k),0,1000000000)]));
      if(Object.values(values).some(x=>x===null)){dmsg.textContent='Введи целые награды от 0 до 1 000 000 000.';return null;}
      return settings.write('dakar',st.id,values);
     },paintDakar);
    }
    const pick=el('landmark'),toggle=el('lmtoggle'),input=el('image'),file=el('file'),reset=el('bgreset');
    for(const [k,title] of landmarks)option(pick,k,title);
    const landmark=scene.landmark||source.landmark||defaults[i%defaults.length];
    pick.value=landmark;
    toggle.textContent=landmark==='none'?'🚫 Отключено (Вкл)':'✓ Включено (Откл)';
    toggle.style.borderColor=landmark==='none'?'var(--accent)':'var(--green)';
    toggle.style.color=landmark==='none'?'#ff8a84':'#6ee7b7';
    const art=scene.image??source.ownBackground??'';
    input.value=art;reset.hidden=!art;
    el('bgtext').textContent=art?'Используется загруженный фон.':source.scene?'Фон этапа: '+source.scene:'Используется общий фон Дакара.';
    const writeScene=(lm,picture)=>settings.write('dakar_scene',st.id,{landmark:lm,image:picture});
    pick.onchange=()=>void act(dmsg,()=>writeScene(pick.value,art),paintDakar);
    toggle.onclick=()=>void act(dmsg,()=>writeScene(landmark==='none'?'pyramids':'none',art),paintDakar);
    reset.onclick=()=>void act(dmsg,()=>writeScene(pick.value,''),paintDakar);
    input.onchange=()=>void act(dmsg,()=>{
     const next=input.value.trim();
     if(next.length>125000||(next&&!image(next))){dmsg.textContent='Загрузи PNG, JPEG или WebP. Внешние ссылки недоступны.';return null;}
     return writeScene(pick.value,next);
    },paintDakar);
    file.onchange=()=>{const chosen=file.files?.[0];file.value='';if(!chosen)return;
     void act(dmsg,async()=>{
      let next;try{next=await w.r7vikPackRouteBackground(chosen,125000);}
      catch(e){if(alive())dmsg.textContent=e.message;return null;}
      if(!alive())return 'unavailable';
      return writeScene(pick.value,next);
     },paintDakar);};
   }
  }
  // Do not emulate the original two batch buttons with a silent partial
  // sequence of network writes (one declined/stale row would leave a mix).
  for(const b of [allOff,allOn])if(b){b.disabled=true;b.title='Детали можно включать и выключать в каждом этапе.';}
  let authorized=false;
  try{authorized=await rpc('r7vik_is_admin')===true;}catch{}
  if(!alive()||!authorized)return;
  tmsg.textContent=dmsg.textContent='Загрузка…';
  const ready=await settings.refresh();
  if(!alive())return;
  if(!ready){tmsg.textContent=dmsg.textContent='Не удалось загрузить настройки.';return;}
  try{const m=await rpc('r7vik_dakar_editor_models');if(Array.isArray(m))models=m.filter(known);}catch{}
  if(!alive())return;
  await Promise.all([
   paintTracks().then(()=>{if(alive())tmsg.textContent='';}).catch(()=>{if(alive())tmsg.textContent='Не удалось загрузить трассы.';}),
   paintDakar().then(()=>{if(alive())dmsg.textContent='';}).catch(()=>{if(alive())dmsg.textContent='Не удалось загрузить этапы.';})
  ]);
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 w.addEventListener('r7vik-route-added',()=>void mount());
}
