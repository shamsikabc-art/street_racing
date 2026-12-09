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
  async function persist(kind,item,value) {
    const account=w.r7vikArenaAccount?.();
    if(!account||owner!==account||rev===null||writing)return 'unavailable';
    writing=true;
    try {
      const revision=rev;
      const reply=await rpc('r7vik_race_settings_set',{p_kind:kind,p_item:item,p_value:value,p_revision:revision});
      if(w.r7vikArenaAccount?.()!==account||owner!==account)return 'unavailable';
      if(reply?.saved===false){await refresh();return 'conflict';}
      if(reply?.saved!==true||!Number.isSafeInteger(reply.revision)||reply.revision<=revision)return 'unavailable';
      // Force a full read after an unobserved intermediate change. A read
      // already in flight is allowed to complete, then a fresh one starts.
      if(inflight)await inflight;
      if(w.r7vikArenaAccount?.()!==account||owner!==account)return 'unavailable';
      if(!await refresh()) {
        values.set(kind+':'+item,value);
        rev=null;
        w.r7vikRefreshRaceSettings?.();
      }
      return 'saved';
    }catch{return 'unavailable';}
    finally{writing=false;}
  }
  async function write(kind,item,value,status,control) {
    control.disabled=true;
    try {
      const result=await persist(kind,item,value);
      if(!status.isConnected)return;
      status.textContent=result==='saved'?'Сохранено на сервере.':
       result==='conflict'?'Настройки уже изменились. Открой админку заново.':'Сервер не подтвердил сохранение.';
    }finally{control.disabled=false;}
  }
  w.r7vikAdminRouteSettings=Object.freeze({refresh,write:(kind,item,value)=>
    ['dakar','dakar_scene','track'].includes(kind)?persist(kind,item,value):Promise.resolve('unavailable')});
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
  const tournamentBackgroundBound=new WeakSet();
  function mountTournamentBackground(){
    const panel=d.getElementById('r7vik-v62-adm-tourn');
    const file=panel?.querySelector('[data-v62-tournament-bg-upload]');
    const reset=panel?.querySelector('[data-v62-tournament-bg-reset]');
    if(!file||!reset||tournamentBackgroundBound.has(file))return;
    const actor=w.r7vikArenaAccount?.(),admin=w.r7vikBankAdminAccount?.();
    if(!actor||!admin||rev===null)return;
    const current=()=>file.isConnected&&panel.isConnected&&w.r7vikArenaAccount?.()===actor&&w.r7vikBankAdminAccount?.()===admin;
    const status=add(reset.parentElement.parentElement,'div','');status.setAttribute('role','status');
    status.style.cssText='font-size:11px;color:var(--muted);margin-top:4px';
    let busy=false;
    const save=async imageFile=>{
      if(!current()||busy)return;
      if(writing){status.textContent='Другая настройка сохраняется. Повтори действие.';file.value='';return;}
      busy=true;file.disabled=reset.disabled=true;
      try {
        const payload=imageFile?await upload(imageFile):'';
        if(!current())return;
        if(writing){status.textContent='Другая настройка сохраняется. Повтори действие.';return;}
        await write('track','tournament',payload,status,reset);
      }catch(e){if(current())status.textContent=e.message||'Фон не сохранён.';}
      finally{
        busy=false;
        if(current()){file.value='';file.disabled=reset.disabled=false;}
      }
    };
    file.addEventListener('change',()=>{const imageFile=file.files?.[0];if(imageFile)void save(imageFile);});
    reset.addEventListener('click',()=>void save(null));
    tournamentBackgroundBound.add(file);
    file.disabled=reset.disabled=false;
  }

  async function renderAdmin(){
    const node=d.getElementById('r7vikSharedAdminConfig');if(!node)return;
    const slot=(name)=>d.getElementById('r7vikAdminSlot-'+name)||node;
    const trophyHost=slot('tourn');
    trophyHost.querySelector('#r7vikTournamentTrophySettings')?.remove();
    if(!await refresh()||!node.isConnected)return;
    if(typeof mountTournamentBackground==='function')mountTournamentBackground();
    const options=w.r7vikRaceAdminOptions?.();if(!options)return;
    const trophies=add(trophyHost,'details');trophies.open=trophyHost!==node;add(trophies,'summary','Кубки турниров');trophies.id='r7vikTournamentTrophySettings';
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
  }
  w.addEventListener('r7vik-admin-open',()=>void renderAdmin());
  w.addEventListener('r7vik-route-added',()=>void renderAdmin());
  w.addEventListener('r7vik-race-settings-view',()=>void refresh());
  w.addEventListener('online',()=>void refresh());
  w.setInterval(()=>{if(d.visibilityState==='visible'&&w.r7vikArenaAccount?.())void refresh();},15000);
  return {refresh,get};
}
