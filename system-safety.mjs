const rules={
 economy:{paint:[0,1e6],rims:[0,1e6],tournaments:[0,1e6],auction:[0,1e6],exchangeGold:[1,1e6],exchangeCash:[1,1e6],dakar:[0,1e6]},
 raceSpeed:{street:[90,110],dakar:[90,110]},
 bankMaintenance:{all:null,gold:null,cases:null,bundles:null}
};
const fields=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function validSystemRules(x){
 return fields(x,['schema','version',...Object.keys(rules)])&&x.schema==='7vik.game-rules'&&x.version===1&&
 Object.entries(rules).every(([section,allowed])=>{
  const v=x[section];
  return fields(v,Object.keys(allowed))&&Object.entries(allowed).every(([key,bounds])=>bounds===null?
   typeof v[key]==='boolean':Number.isInteger(v[key])&&v[key]>=bounds[0]&&v[key]<=bounds[1]);
 });
}
export function attachSystemSafety(client,w=window,d=document){
 const session=()=>w.r7vikBankAdminAccount?.()||null, mounted=new WeakSet();
 const find=(root,tag,label)=>[...root.querySelectorAll(tag)].find(e=>e.textContent.includes(label));
 const add=(parent,tag,text)=>{const e=d.createElement(tag);e.textContent=text;parent.appendChild(e);return e;};
 const call=async(name,args={})=>{
  const ctrl=new AbortController(),timeout=w.setTimeout(()=>ctrl.abort(),5500);
  try{
   const r=await client.rpc(name,args).abortSignal(ctrl.signal);
   if(r.error)throw Error('server');
   return r.data;
  }finally{w.clearTimeout(timeout);}
 };
 const download=(name,type,text)=>{
  const file=new Blob([text],{type}),a=d.createElement('a'),url=w.URL.createObjectURL(file);
  a.href=url;a.download=name;d.body.appendChild(a);a.click();a.remove();
  w.setTimeout(()=>w.URL.revokeObjectURL(url),2000);
 };
 async function gameRules(){
  const data=await call('r7vik_admin_game_rules_report');
  if(!validSystemRules(data))throw Error('format');
  return data;
 }
 function system(){
  const panel=d.getElementById('r7vik-v62-adm-system');
  if(!panel||!session()||mounted.has(panel))return;
  const health=find(panel,'button','Сохранить и проверить Supabase'),out=find(panel,'button','Экспорт JSON');
  const inp=panel.querySelector('input[type="file"]');
  if(!health||!out||!inp)return;
  mounted.add(panel);
  const note=add(panel,'p','Экспорт и проверка импорта касаются только настроек игры. Аккаунты, секреты и сохранения исключены.');
  note.className='v62-admin-guide';
  const msg=add(panel,'p','');msg.setAttribute('role','status');
  panel.querySelector('.v62-admin-guide').textContent='Глобальный сброс и загрузка чужих сохранений отключены.';
  health.textContent='☁️ Проверить Supabase';health.title='Только проверка уже настроенного сервера';
  function bind(node,fn){
   node.disabled=false;node.addEventListener(node===inp?'change':'click',async()=>{
    const actor=session();
    if(!actor||!panel.isConnected)return;
    const valid=()=>actor===session()&&panel.isConnected;
    try{await fn(valid);}
    catch{if(valid())msg.textContent='Не удалось проверить настройки. Ничего не изменено.';}
   });
  }
  bind(health,async valid=>{
   await gameRules();
   if(valid())msg.textContent='Supabase отвечает. Настройки сервера не изменялись.';
  });
  out.title='Скачать только настройки игры';
  bind(out,async valid=>{
   const data=await gameRules();if(!valid())return;
   download('7vik-game-rules-v1.json','application/json',JSON.stringify(data,null,2)+'\n');
   msg.textContent='Подготовлен JSON настроек игры без данных игроков.';
  });
  const actionBox=add(panel,'div','');
  let loadId=0;
  inp.accept='application/json,.json';inp.title='Проверить JSON с общими настройками игры';
  bind(inp,async valid=>{
   const file=inp.files?.[0],id=++loadId;inp.value='';actionBox.replaceChildren();
   if(!file)return;
   let proposed;
   try{if(file.size>32768)throw Error();proposed=JSON.parse(await file.text());}catch{}
   if(!valid()||id!==loadId)return;
   if(!validSystemRules(proposed)){msg.textContent='Файл не соответствует формату настроек 7VIK. Изменений нет.';return;}
   const current=await gameRules();if(!valid()||id!==loadId)return;
   let changed=0;
   for(const [section,allowed] of Object.entries(rules))
    for(const k of Object.keys(allowed))if(current[section][k]!==proposed[section][k])changed++;
   msg.textContent='Файл проверен. Отличающихся настроек: '+changed+'. Ничего не применено.';
   if(!changed||!w.crypto?.randomUUID)return;
   const request=w.crypto.randomUUID(), apply=add(actionBox,'button','Применить настройки из JSON');
   apply.type='button';apply.className='btn btn-primary btn-sm';
   apply.onclick=async()=>{
    if(!valid()||id!==loadId||apply.disabled||
      !w.confirm('Применить '+changed+' общих настроек для всех игроков? Аккаунты, покупки и сохранения не меняются.'))return;
    apply.disabled=true;inp.disabled=true;
    try{
     const answer=await call('r7vik_admin_apply_game_rules',{p_expected:current,p_new:proposed,p_request:request});
     if(!valid()||id!==loadId)return;
     if(['applied','already_applied','unchanged'].includes(answer?.result)){
      msg.textContent='Настройки из JSON проверены и сохранены. Данные игроков не изменены.';
      actionBox.replaceChildren();
      return;
     }
     if(answer?.result==='conflict'){
      msg.textContent='Общие настройки уже изменились. Загрузи файл заново для проверки.';
      actionBox.replaceChildren();
      return;
     }
     throw Error('import');
    }catch{if(valid()&&id===loadId){msg.textContent='Нет подтверждения сервера. Можно повторить тот же запрос.';apply.disabled=false;}}
    finally{if(valid())inp.disabled=false;}
   };

  });
 }
 function qa(){
  const by=k=>d.getElementById('r7vik-v62-reference-'+k), panel=d.getElementById('r7vik-v62-adm-qabot');
  if(!panel||!session()||mounted.has(panel))return;
  const start=by('qaBotStartBtn'),stop=by('qaBotStopBtn'),box=by('qaBotReportBox'),mode=by('qaBotMode');
  const title=by('qaBotStatusText'),percent=by('qaBotProgressPct'),bar=by('qaBotProgressBar');
  const count=[by('qaPassCnt'),by('qaWarnCnt'),by('qaErrCnt')];
  const copy=find(panel,'button','Копировать отчёт'),save=find(panel,'button','Скачать .txt');
  if(!start||!stop||!box||!mode||!title||!percent||!bar||count.some(x=>!x)||!copy||!save)return;
  mounted.add(panel);
  const slot=d.getElementById('r7vikAdminSlot-qabot')??box;
  // Instantiate after the original diagnostics mount. Use the original report
  // elements and replace only its placeholder, not the other admin controls.
  slot.replaceChildren();
  const report=add(slot,'pre','QA: аудит и изолированные пробные заезды без начислений.');report.style.whiteSpace='pre-wrap';
  let generation=0,body='';
  let runningWorker=null,difficulty=100;
  const countRaces=by('qaBotRacesCount');
  const diff=by('admAiDiffSlider'), diffText=by('admAiDiffLabel');
  mode.disabled=false;mode.title='Игровые действия выполняются только в изолированной симуляции';
  if(countRaces){countRaces.disabled=false;countRaces.title='Число синтетических заездов';}
  if(diff){
   diff.disabled=false;diff.title='Сложность только для пробных заездов; не меняет живых гонок';
   const choose=value=>{
    difficulty=Math.max(60,Math.min(160,Number(value)||100));
    diff.value=String(difficulty);if(diffText)diffText.textContent=(difficulty/100).toFixed(2)+'× · симуляция';
   };
   diff.oninput=()=>choose(diff.value);
   for(const [text,value] of [['Легко',75],['Баланс',100],['Сложно',125],['Хардкор',150]]){
    const b=find(panel,'button',text);
    if(b){b.disabled=false;b.title='Только изолированные заезды';b.onclick=()=>choose(value);}
   }
  }
  function simulate(n){
   return new Promise((resolve,reject)=>{
    const task=new w.Worker(new URL('./qa-race-worker.mjs?v=fixture-1',import.meta.url),{type:'module'});
    runningWorker=task;
    const finish=(ok,result)=>{
     w.clearTimeout(timer);task.terminate();if(runningWorker===task)runningWorker=null;
     if(ok)resolve(result);else reject(Error('simulation'));
    };
    const timer=w.setTimeout(()=>finish(false),5000);
    task.onmessage=({data})=>finish(data?.synthetic===true&&Array.isArray(data.races)&&data.races.length===n,data?.races);
    task.onerror=()=>finish(false);
    task.postMessage({count:n,difficulty});
   });
  }

  function chart(done,ok,warn,err,total=3){
   const value=Math.round(done/Math.max(1,total)*100)+'%';percent.textContent=value;bar.style.width=value;
   for(let i=0;i<3;i++)count[i].textContent=String([ok,warn,err][i]);
  }
  start.disabled=false;start.title='Аудит и пробные заезды без изменений данных игроков';
  stop.title='Прервать ожидание результатов аудита';mode.value='audit';
  start.onclick=async()=>{
   const owner=session(),run=++generation;
   if(!owner)return;
   start.disabled=true;stop.disabled=false;copy.disabled=true;save.disabled=true;
   const variant=mode.value,n=Math.max(1,Math.min(5,Math.round(Number(countRaces?.value)||2)));
   title.textContent='Проверка…';report.textContent='Проверяем без изменений данных игроков…';chart(0,0,0,0);
   const commands=variant==='play'?[]:[
    ['Настройки игры',()=>gameRules().then(()=>true)],
    ['Каталог машин',()=>call('r7vik_car_catalog_read').then(Array.isArray)],
    ['Ралли Дакар',()=>call('r7vik_dakar_state').then(x=>x?.enabled===true?true:x?.enabled===false?null:false)]
   ];
   let done=0,ok=0,warn=0,err=0;
   const total=commands.length+(variant==='audit'?0:1);
   const valid=()=>run===generation&&session()===owner&&panel.isConnected;
   async function runSimulation(){
    if(variant==='audit')return [];
    try{
     const races=await simulate(n);
     const format=x=>x?(x.ms/1000).toFixed(2)+' с, переключений '+x.shifts:'не завершён';
     let validRuns=0;
     const lines=races.map(r=>{
      if(r.ok)validRuns++;
      return 'Симуляция '+r.number+' · '+r.name+' · '+r.distance+' м: '+format(r.first)+' / '+format(r.second);
     });
     if(validRuns===n)ok++;else warn++;
     return lines;
    }catch{err++;return ['Изолированная симуляция недоступна.'];}
    finally{done++;if(valid())chart(done,ok,warn,err,total);}
   }
   const [rows,simRows]=await Promise.all([Promise.all(commands.map(async([label,read])=>{
    let result=false;
    try{result=await read();}catch{}
    done++;if(result===true)ok++;else if(result===null)warn++;else err++;
    if(valid())chart(done,ok,warn,err,total);
    return label+': '+(result===true?'OK':result===null?'выключено':'недоступно');
   })),runSimulation()]);
   if(!valid())return;
   body='7VIK · аудит без изменений\n'+[...rows,...simRows].join('\n')+'\n';
   report.textContent=body;title.textContent='Аудит завершён';
   start.disabled=false;stop.disabled=true;copy.disabled=false;save.disabled=false;
  };
  stop.onclick=()=>{generation++;runningWorker?.terminate();runningWorker=null;title.textContent='Аудит остановлен';start.disabled=false;stop.disabled=true;};
  copy.onclick=async()=>{
   if(!body||!session()||!panel.isConnected)return;
   try{await w.navigator.clipboard.writeText(body);title.textContent='Отчёт скопирован';}
   catch{title.textContent='Копирование недоступно. Можно скачать отчёт.';}
  };
  save.onclick=()=>{if(body&&session()&&panel.isConnected)download('7vik-qa-audit.txt','text/plain; charset=utf-8',body);};
 }
 w.addEventListener('r7vik-admin-open',()=>{system();qa();});
}
