const labels=Object.freeze({
 shiftGood:'🔥 Идеальное переключение (Blow-off)',shiftBad:'⚠️ Рано / Перекрут',
 nitro:'🚀 Включение Нитро (N2O)',win:'🏆 Победа в заезде',lose:'💔 Поражение',
 buy:'💵 Покупка авто / запчасти',refuel:'⛽ Заправка топлива'
});
const maxSeconds=k=>k==='bgm'?90:k==='engine'?12:8;
const slots=['bgm','engine',...Object.keys(labels)];
const rate=22050;
const header=Uint8Array.from([87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,34,86,0,0,68,172,0,0,2,0,16,0,100,97,116,97]);
function encode(bytes){
 let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);
}
export function audioPcm(ch,n,slot){
 if(!slots.includes(slot)||!(ch instanceof Float32Array)||n!==ch.length||n<rate/10||n>maxSeconds(slot)*rate)throw Error('Недопустимая длительность аудио.');
 const b=new Uint8Array(44+n*2),view=new DataView(b.buffer);
 b.set([82,73,70,70]);view.setUint32(4,b.length-8,true);b.set(header,8);view.setUint32(40,n*2,true);
 for(let i=0;i<n;i++){
  const x=Number.isFinite(ch[i])?Math.max(-1,Math.min(1,ch[i])):0;
  view.setInt16(44+2*i,Math.round(x*(x<0?32768:32767)),true);
 }
 return encode(b);
}
export async function pack(file,slot,w){
 if(file.size<44||file.size>12_000_000)throw Error('Нужен аудиофайл до 12 МБ.');
 const C=w.OfflineAudioContext||w.webkitOfflineAudioContext;
 if(!C)throw Error('Этот браузер не может подготовить аудио.');
 let buf;
 try{buf=await new C(1,1,rate).decodeAudioData(await file.arrayBuffer());}
 catch{throw Error('Не удалось открыть аудио. Попробуй WAV или MP3.');}
 if(!Number.isFinite(buf.duration)||buf.duration<.1||buf.duration>maxSeconds(slot)+.0001)
  throw Error('Длительность: от 0,1 до '+maxSeconds(slot)+' сек.');
 const length=Math.min(Math.round(rate*buf.duration),maxSeconds(slot)*rate);
 const offline=new C(1,length,rate),src=offline.createBufferSource();
 src.buffer=buf;src.connect(offline.destination);src.start();
 const out=await offline.startRendering();
 return audioPcm(out.getChannelData(0),out.length,slot);
}
const isMeta=x=>slots.includes(x?.slot)&&Number.isSafeInteger(x?.rev)&&x.rev>0&&typeof x.custom==='boolean';

export function attachCustomAudio(client,w=window,d=document){
 let actor=null,epoch=0,heads=new Map(),assets=new Map(),reads=new Map(),pending=null,ready=false,working=false;
 const identity=()=>w.r7vikBankAdminAccount?.()??null;
 const notify=k=>{if(k==='bgm')w.r7vikAudioSettingsChanged?.();};
 const rpc=async(name,args={})=>{
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),12000);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{w.clearTimeout(timer);}
 };
 function reset(){
  const next=identity();
  if(actor!==next){
   const had=assets.has('bgm');actor=next;++epoch;pending=null;ready=false;
   heads=new Map();assets=new Map();reads=new Map();if(had)notify('bgm');
  }
  return actor;
 }
 function load(slot){
  const rv=heads.get(slot)?.rev,who=actor,stamp=epoch;
  if(!heads.get(slot)?.custom||assets.get(slot)?.rev===rv||!who||reads.has(slot))return;
  const job=rpc('r7vik_audio_sample_get',{p_slot:slot,p_revision:rv}).then(x=>{
   if(reset()!==who||epoch!==stamp||heads.get(slot)?.rev!==rv||x?.slot!==slot||x?.rev!==rv||typeof x.wav!=='string'||
    x.wav.length>Math.ceil((44+maxSeconds(slot)*rate*2)/3)*4||x.wav.length<5940||!/^UklGR[A-Za-z0-9+/]+={0,2}$/.test(x.wav))return;
   assets.set(slot,{rev:rv,url:'data:audio/wav;base64,'+x.wav});notify(slot);
  }).catch(()=>{}).finally(()=>{if(reads.get(slot)===job)reads.delete(slot);});
  reads.set(slot,job);
  return job;
 }
 function update(list){
  for(const [k,v] of assets)if(list.find(o=>o.slot===k)?.rev!==v.rev){assets.delete(k);notify(k);}
  heads=new Map(list.map(o=>[o.slot,o]));
  ready=true;
  // Download only revised slots. Large tracks never ride on every settings refresh.
  for(const k of slots)void load(k);
 }
 function refresh(){
  if(!reset())return Promise.resolve(false);
  if(pending)return pending;
  const stamp=epoch,who=actor;
  const job=rpc('r7vik_audio_samples_read').then(list=>{
   if(reset()!==who||epoch!==stamp||!Array.isArray(list)||list.length>slots.length||!list.every(isMeta)||
     new Set(list.map(x=>x.slot)).size!==list.length)return false;
   update(list);
   return true;
  }).catch(()=>false).finally(()=>{if(pending===job)pending=null;});
  pending=job;
  return job;
 }
 w.r7vikSharedAudioUrl=k=>reset()?assets.get(k)?.url??'':'';
 w.r7vikRefreshCustomAudio=refresh;
 const turnOn=el=>{el.disabled=false;el.removeAttribute('title');};
 function mount(){
  const who=reset(),panel=d.getElementById('r7vik-v62-adm-sounds');
  if(!who||!panel||panel.dataset.customAudioMount)return;
  const list=d.getElementById('r7vik-v62-reference-adminSoundsList');
  const originals=[...panel.querySelectorAll('input[type=file]')];
  if(!list||originals.length!==2)return;
  panel.dataset.customAudioMount='1';
  const still=()=>panel.isConnected&&identity()===who;
  let status;
  const say=msg=>{if(still()&&status)status.textContent=msg;};
  const add=(parent,tag,text)=>{
   const el=d.createElement(tag);if(text)el.textContent=text;parent.appendChild(el);return el;
  };
  const button=(host,text,action,style='secondary')=>{
   const b=add(host,'button',text);b.type='button';b.className='btn btn-'+style+' btn-sm';
   b.style.cssText='padding:2px 6px;font-size:10px;';b.onclick=action;return b;
  };
  const controls=[],marks=new Map();
  function show(){
   for(const [slot,{mark,clear}] of marks){
    const custom=heads.get(slot)?.custom===true;
    if(mark)mark.textContent=custom?' 🎵':'';
    if(clear)clear.hidden=!custom;
   }
  }
  async function save(slot,file){
   if(!still()||!ready||working)return;
   working=true;for(const e of controls)e.disabled=true;
   const before=heads.get(slot)?.rev??0;
   say(file?'Готовим и сохраняем звук…':'Возвращаем стандартный звук…');
   try{
    const wav=file?await pack(file,slot,w):null;
    if(!still())return;
    const x=await rpc('r7vik_audio_sample_write',{p_slot:slot,p_revision:before,p_wav:wav});
    if(!still())return;
    if(x?.result==='conflict'){
     await refresh();show();say('Этот звук уже изменили в другом окне. Проверь текущий файл.');return;
    }
    if(!['saved','unchanged'].includes(x?.result)||x.slot!==slot||typeof x.custom!=='boolean'||!Number.isSafeInteger(x.rev))throw Error();
    // Reject a pre-save read that might arrive after the write acknowledgement.
    ++epoch;pending=null;reads.clear();
    const rows=[...heads.values()].filter(o=>o.slot!==slot);
    if(x.rev>0)rows.push({slot,rev:x.rev,custom:x.custom});
    if(wav&&x.custom)assets.set(slot,{rev:x.rev,url:'data:audio/wav;base64,'+wav});
    update(rows);notify(slot);show();
    say(file?'Сохранено для игроков.':'Стандартный звук восстановлен.');
   }catch(e){if(still())say(e?.message&&!e.code?e.message:'Сервер не подтвердил сохранение.');}
   finally{working=false;if(still())for(const e of controls)e.disabled=false;}
  }
  function bind(input,k){
   input.accept='audio/*,.wav,.mp3,.ogg';controls.push(input);
   input.addEventListener('change',()=>{
    const file=input.files?.[0];input.value='';if(file)void save(k,file);
   });
  }
  void (async()=>{
   try{
    if(await rpc('r7vik_is_admin')!==true||!still())return;
    if(!await refresh()||!still())throw Error();
    list.replaceChildren();status=add(list,'p','');status.setAttribute('role','status');
    status.id='r7vikAudioUploadStatus';
    for(const [i,k] of [[0,'bgm'],[1,'engine']]){
     const inp=originals[i],row=inp.closest('.sprite-admin-row');
     const buttons=[...row.querySelectorAll('button')],clear=buttons.at(-1);
     inp.dataset.r7vikAudioSlot=k;
     bind(inp,k);clear.addEventListener('click',()=>void save(k,null));controls.push(clear);
     const mark=add(inp.parentElement,'span','');
     marks.set(k,{mark});
     if(k==='engine'){turnOn(buttons[0]);buttons[0].addEventListener('click',()=>w.r7vikPreviewEngine?.());}
    }
    for(const [k,label] of Object.entries(labels)){
     const card=add(list,'div');
     card.style.cssText='background:#0b0d12;border:1px solid var(--border);border-radius:7px;padding:6px 8px;margin-bottom:5px;font-size:11px;';
     const head=add(card,'div');head.style.cssText='display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';
     const title=add(head,'span',label),mark=add(title,'span','');
     button(head,'▶',()=>w.r7vikPreviewSharedSfx?.(k)).setAttribute('aria-label','Прослушать: '+label);
     const row=add(card,'div');row.className='sprite-admin-row';row.style.marginTop='0';
     const picker=add(row,'label','📁 Свой звук');picker.className='file-upload-label';picker.style.cssText='flex:1;font-size:10px;';
     const input=add(picker,'input');input.type='file';input.dataset.r7vikAudioSlot=k;bind(input,k);
     const clear=button(row,'✕',()=>void save(k,null),'danger');clear.setAttribute('aria-label','Вернуть стандартный звук: '+label);
     marks.set(k,{mark,clear});controls.push(clear);
    }
    for(const el of controls)turnOn(el);
    show();
   }catch{
    if(still()){delete panel.dataset.customAudioMount;add(list,'p','Не удалось загрузить список звуков. Открой админку снова.');}
   }
  })();
 }
 w.addEventListener('r7vik-admin-open',mount);
 for(const e of ['online','r7vik-design-refresh','focus'])w.addEventListener(e,()=>void refresh());
 w.setInterval(()=>{if(d.visibilityState==='visible')void refresh();},15000);
 return {refresh,mount};
}
