export function mountRaceSettings(client,d=document,w=window) {
  const values=new Map();
  let rev=null, owner=null, inflight=null, writing=false;
  const get=(kind,item)=>values.get(kind+':'+item);
  w.r7vikSharedRaceSetting=get;
  async function rpc(name,args) {
    const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),7000);
    try {
      const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
      if(error)throw error;
      return data;
    }finally{w.clearTimeout(timer);}
  }
  async function refresh() {
    const account=w.r7vikArenaAccount?.();
    if(account!==owner){values.clear();rev=null;owner=account;inflight=null;}
    if(!account)return false;
    if(inflight)return inflight;
    const task=rpc('r7vik_race_settings_get',{p_revision:rev}).then(view=>{
      if(w.r7vikArenaAccount?.()!==account)return false;
      if(!Number.isSafeInteger(view?.revision)||view.revision<0)return false;
      if(Array.isArray(view.rows)&&(rev===null||view.revision>=rev)){
        values.clear();
        for(const row of view.rows) values.set(row.kind+':'+row.item,row.value);
        rev=view.revision;
        w.r7vikRefreshRaceSettings?.();
      }
      return true;
    }).catch(()=>false);
    inflight=task;
    try{return await task;}finally{if(inflight===task)inflight=null;}
  }
  const add=(parent,tag,text)=>{
    const el=d.createElement(tag); if(text!=null)el.textContent=text;parent.appendChild(el);return el;
  };
  const button=(parent,text,fn)=>{
    const el=add(parent,'button',text);
    el.type='button';el.className='btn btn-sm btn-secondary';el.addEventListener('click',fn);return el;
  };
  async function write(kind,item,value,status,control) {
    if(writing)return;
    const acct=w.r7vikArenaAccount?.();
    if(rev===null||!acct){status.textContent='Не удалось загрузить настройки. Открой админку снова.';return;}
    writing=true;control.disabled=true;
    try {
      const reply=await rpc('r7vik_race_settings_set',{p_kind:kind,p_item:item,p_value:value,p_revision:rev});
      if(w.r7vikArenaAccount?.()!==acct)return;
      if(reply?.saved!==true){await refresh();status.textContent='Настройки уже изменились. Открой админку заново.';return;}
      if(!await refresh()) {
        values.set(kind+':'+item,value);
        w.r7vikRefreshRaceSettings?.();
      }
      status.textContent='Сохранено на сервере.';
    }catch{status.textContent='Сервер не сохранил изменение. Проверь вход в админку и интернет.';}
    finally{writing=false;control.disabled=false;}
  }
  async function upload(file, maxBytes=280000) {
    if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>12*1024*1024)throw Error('Выбери PNG, JPEG или WebP до 12 МБ.');
    const url=URL.createObjectURL(file);
    try{
      const img=new w.Image();
      await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url;});
      const c=d.createElement('canvas'),scale=Math.min(1,1100/img.naturalWidth,560/img.naturalHeight);
      c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      for(const q of [.84,.72,.6]){
        const data=c.toDataURL('image/webp',q);
        if(data.length<=maxBytes&&/^data:image\/(?:png|webp);base64,/.test(data))return data;
      }
      throw Error('Фон слишком большой. Попробуй изображение меньшего размера.');
    }finally{URL.revokeObjectURL(url);}
  }
  w.r7vikPackRouteBackground=upload;
  async function renderAdmin(){
    const node=d.getElementById('r7vikSharedAdminConfig');if(!node)return;
    const slot=(name)=>d.getElementById('r7vikAdminSlot-'+name)||node;
    const dakarHost=slot('dakar'),trophyHost=slot('tourn'),trackHost=slot('tracks');
    for(const host of new Set([node,dakarHost,trophyHost,trackHost]))host.replaceChildren();
    add(dakarHost,'h3',dakarHost===node?'Дакар, кубки и трассы':'Серверные настройки Дакара');
    const status=add(dakarHost,'p','Загружаем настройки…');status.setAttribute('role','status');
    if(!await refresh()){status.textContent='Настройки сервера недоступны.';return;}
    if(!node.isConnected)return;
    status.textContent='Изменения применяются ко всем игрокам новой версии.';
    const options=w.r7vikRaceAdminOptions?.();if(!options)return;
    const dakar=add(dakarHost,'details');dakar.open=dakarHost!==node;add(dakar,'summary','Награды Дакара');
    add(dakar,'p','Настройки наград общие. Дакар берёт сохранённую награду при начале нового заезда.');
    for(const stage of options.dakar){
      const f=add(dakar,'fieldset');add(f,'legend',stage.name);
      const fields={};
      const current=get('dakar',stage.id)??stage.reward;
      for(const [key,name] of [['cash','Наличка'],['rep','Респект'],['gold','Золото'],['vip','VIP']]){
        const label=add(f,'label',name+' ');const input=add(label,'input');
        input.type='number';input.min='0';input.max='1000000000';input.step='1';input.value=String(current[key]??0);
        input.style.width='7em';fields[key]=input;
      }
      const result=add(f,'div','');result.setAttribute('role','status');
      const save=button(f,'Сохранить этап',()=>{
        const valid=Object.values(fields).every(el=>el.value!==''&&el.checkValidity()&&Number.isInteger(Number(el.value)));
        if(!valid){result.textContent='Введи целые числа от 0 до 1 000 000 000.';return;}
        void write('dakar',stage.id,Object.fromEntries(Object.entries(fields).map(([k,el])=>[k,Number(el.value)])),result,save);
      });
      save.dataset.r7vikSharedSave='Награда Дакара';
    }
    const scenery=add(dakarHost,'details');scenery.open=dakarHost!==node;add(scenery,'summary','Фоны и достопримечательности Дакара');
    add(scenery,'p','Можно оставить штатную сцену, задать новый фон или добавить поверх фона достопримечательность.');
    const landmarks=[['','По умолчанию'],['none','Без дополнительной детали'],['pyramids','Пирамиды'],['oasis','Оазис'],
     ['camels','Караван'],['ruins','Руины'],['canyon','Каньон'],['windmills','Ветряки'],['dubai','Дубай'],['pinklake','Розовое озеро']];
    for(const stage of options.dakar){
      const f=add(scenery,'fieldset');add(f,'legend',stage.name);
      const label=add(f,'label','Достопримечательность '),picker=add(label,'select');
      for(const [id,title] of landmarks)add(picker,'option',title).value=id;
      const current=get('dakar_scene',stage.id)??{landmark:'',image:''};
      picker.value=current.landmark;
      const file=add(f,'input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.setAttribute('aria-label','Фон этапа');
      const resetLabel=add(f,'label','Вернуть штатный фон '),reset=add(resetLabel,'input');reset.type='checkbox';
      const result=add(f,'p',current.image?'Используется загруженный фон.':'Используется штатный фон.');result.setAttribute('role','status');
      const save=button(f,'Сохранить оформление этапа',async()=>{
        save.disabled=true;
        try{
          const previous=get('dakar_scene',stage.id)?.image||'';
          const image=reset.checked?'':file.files?.[0]?await upload(file.files[0],125000):previous;
          await write('dakar_scene',stage.id,{landmark:picker.value,image},result,save);
          if((get('dakar_scene',stage.id)?.image??null)===image){file.value='';reset.checked=false;}
        }catch(error){result.textContent=error.message;}finally{save.disabled=false;}
      });
      save.dataset.r7vikSharedSave='Оформление этапа';
    }

    const trophies=add(trophyHost,'details');trophies.open=trophyHost!==node;add(trophies,'summary','Кубки турниров');
    for(const t of options.tournaments){
      const f=add(trophies,'fieldset');add(f,'legend',t.title);
      const picker=add(f,'select');picker.setAttribute('aria-label','Кубок за Топ-10');
      for(const [id,title] of [['','Стандартный кубок'],...options.trophies]){
        const o=add(picker,'option',title);o.value=id;
      }
      picker.value=get('trophy',t.id)??t.trophy;
      const result=add(f,'div','');result.setAttribute('role','status');
      const save=button(f,'Сохранить кубок',()=>void write('trophy',t.id,picker.value,result,save));
      save.dataset.r7vikSharedSave='Кубок турнира';
    }
    const tracks=add(trackHost,'details');tracks.open=trackHost!==node;add(tracks,'summary','Трассы четырёх районов');
    for(const track of options.tracks){
      const f=add(tracks,'fieldset');add(f,'legend',track.name);
      const file=add(f,'input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.setAttribute('aria-label','Новый фон');
      const result=add(f,'div','');result.setAttribute('role','status');
      const save=button(f,'Загрузить фон',async()=>{
        save.disabled=true;
        try{await write('track',track.id,await upload(file.files?.[0]),result,save);}
        catch(error){result.textContent=error.message;}finally{save.disabled=false;}
      });
      save.dataset.r7vikSharedSave='Фон района';
      const reset=button(f,'Вернуть стандартный фон',()=>void write('track',track.id,'',result,reset));
    }
  }
  w.addEventListener('r7vik-admin-open',()=>void renderAdmin());
  w.addEventListener('r7vik-route-added',()=>void renderAdmin());
  w.addEventListener('r7vik-race-settings-view',()=>void refresh());
  w.addEventListener('online',()=>void refresh());
  w.setInterval(()=>{if(d.visibilityState==='visible'&&w.r7vikArenaAccount?.())void refresh();},15000);
  return {refresh,get};
}
