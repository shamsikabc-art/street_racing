const groups=Object.freeze({
 header:['Шапка профиля и баланс','.top-bar, .top-bar .val, .user-pill'],
 titles:['Заголовки разделов и машин','.section-title, .car-title'],
 cards:['Карточки и описания','.card, .dealer-card, .location-card, .arena-card, .tourn-card'],
 buttons:['Текст на кнопках','.btn, .nav-btn, .sub-tab-btn, .ctrl-btn'],
 race:['Телеметрия и тахометр гонки','.dashboard, .speed-readout strong, .gear-indicator strong']
});
const families=Object.freeze({
 system:['Системный (по умолчанию)','inherit'],
 sans:['Современный Sans','"Segoe UI", Roboto, sans-serif'],
 mono:['Гоночный моноширинный','"Courier New", monospace'],
 serif:['Классический Serif','Georgia, serif'],
 sport:['Спортивный жирный','Impact, "Arial Black", sans-serif']
});
const captions=Object.freeze({
 subStreet:['Гонки: вкладка Улица 402 м','raceTabStreet','.sub-label'],
 subArena:['Гонки: вкладка Арена','raceTabArena','.sub-label'],
 subTourn:['Гонки: вкладка Турниры','raceTabTourn','.sub-label'],
 subParts:['Тюнинг: вкладка Запчасти','subTabParts','.sub-label'],
 subColors:['Тюнинг: вкладка Цвет','subTabColors','.sub-label'],
 subRims:['Тюнинг: вкладка Диски','subTabRims','.sub-label'],
 btnSettings:['Гараж: кнопка Настройки','btnSettings','.sub-label'],
 btnSupport:['Гараж: кнопка Поддержка','btnSupport','.sub-label'],
 btnLogout:['Гараж: кнопка Выйти','btnLogout','.sub-label'],
 navGarage:['Нижнее меню: гараж','navBtnGarage'],
 navRace:['Нижнее меню: гонки','navBtnRace'],
 navTuning:['Нижнее меню: тюнинг','navBtnTuning'],
 navCity:['Нижнее меню: город','navBtnCity']
});
const shapes=Object.freeze({standard:'Исходная форма',square:'Меньше скругление',round:'Больше скругление'});
const allowedLabel=v=>[...v].length>=1&&[...v].length<=36&&v.trim()===v&&!/[\x00-\x1f\x7f-\x9f<>&"'`\u202a-\u202e\u2066-\u2069]/u.test(v);
export function validVisualOption(slot,value){
 if(typeof slot!=='string'||typeof value!=='string')return false;
 const [kind,key,extra]=slot.split('.');
 if(extra!==undefined)return false;
 if(kind==='font'&&Object.hasOwn(groups,key))return Object.hasOwn(families,value);
 if(kind==='color'&&Object.hasOwn(groups,key))return /^#[a-fA-F0-9]{6}$/.test(value);
 if(kind==='label'&&Object.hasOwn(captions,key))return allowedLabel(value);
 return slot==='buttonShape'&&Object.hasOwn(shapes,value);
}
export function attachV62VisualOptions(client,w=window,d=document){
 let actor=null,slots={},revision=null,generation=0,pending=null;
 let labelState=new Map(),styleNode=null,localPreview=null;
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const request=async(name,args)=>{
  const ac=new AbortController(),timer=w.setTimeout(()=>ac.abort(),5500);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw error;
   return data;
  }finally{w.clearTimeout(timer);}
 };
 function apply(){
  if(!styleNode){
   styleNode=d.createElement('style');styleNode.id='r7vikV62VisualStyles';d.head.appendChild(styleNode);
  }
  const css=[];
  for(const [key,[,selectors]] of Object.entries(groups)){
   const staged=localPreview?.current()?localPreview.draft:null;
   const value=k=>staged?.has(k)?staged.get(k):slots[k];
   const font=value('font.'+key),color=value('color.'+key);
   const category=selectors.split(', ').map(s=>'html '+s).join(', ');
   const properties=[];
   if(Object.hasOwn(families,font))properties.push('font-family:'+families[font][1]);
   if(typeof color==='string'&&validVisualOption('color.'+key,color))properties.push('color:'+color);
   if(properties.length)css.push(category+'{'+properties.join(';')+'}');
  }
  if(slots.buttonShape==='square'||slots.buttonShape==='round'){
   const n=slots.buttonShape==='square'?'4px':'18px';
   css.push('html #appShell .btn, html #appShell .nav-btn, html #appShell .sub-tab-btn{border-radius:'+n+'}');
  }
  styleNode.textContent=css.join('\n');
  for(const [key,[,id,selector='.nav-label']] of Object.entries(captions)){
   const root=d.getElementById(id);
   const target=root?.querySelector(selector);
   const previous=labelState.get(key),v=w.r7vikSharedDesignValue?.('btnText.'+key,null)==null?slots['label.'+key]:null;
   if(previous&&(previous.target!==target||!v)){
    if(previous.target.textContent===previous.applied)previous.target.textContent=previous.base;
    labelState.delete(key);
   }
   if(!target||!v)continue;
   if(!previous||previous.target!==target||target.textContent!==previous.applied){
    labelState.set(key,{target,base:target.textContent,applied:v});
   }else previous.applied=v;
   target.textContent=v;
  }
 }
 function reconcile(){
  if(actor!==account()){
   actor=account();slots={};revision=null;pending=null;++generation;
   if(styleNode||labelState.size)apply();
  }
 }
 async function refresh(){
  reconcile();
  if(!actor)return false;
  if(pending)return pending;
  const who=actor,epoch=generation;
  const task=request('r7vik_visual_options_read',{p_revision:revision}).then(x=>{
   if(who!==account()||epoch!==generation||!Number.isSafeInteger(x?.revision)||x.revision<0||(revision!==null&&x.revision<revision))return false;
   if(x.slots&&typeof x.slots==='object'&&!Array.isArray(x.slots)){
    slots=Object.fromEntries(Object.entries(x.slots).filter(([key,v])=>validVisualOption(key,v)));
    revision=x.revision;apply();
   }
   return revision!==null;
  }).catch(()=>false);
  pending=task;
  try{return await task;}finally{if(pending===task)pending=null;}
 }
 const elem=(tag,text=null)=>{const a=d.createElement(tag);if(text!==null)a.textContent=text;return a;};
 function append(p,tag,text){const a=elem(tag,text);p.appendChild(a);return a;}
 async function mount(){
  const place=d.getElementById('r7vikAdminSlot-design');
  if(!place||!account())return;
  d.getElementById('r7vikV62VisualOptions')?.remove();
  const host=append(place,'details');
  host.id='r7vikV62VisualOptions';host.open=true;
  append(host,'summary','Шрифты, подписи и форма кнопок');
  const status=append(host,'p','Проверяем настройки…');status.setAttribute('role','status');
  if(!await refresh()){status.textContent='Настройки недоступны.';return;}
  if(!host.isConnected)return;
  status.textContent='Изменения видны вошедшим игрокам. Исходные ассеты v62 не заменяются.';
  const form=append(host,'form'),pick=append(append(form,'label','Настройка '),'select');
  pick.setAttribute('aria-label','Оформление');
  const field=append(form,'label','Значение ');
  const actions=append(form,'div');
  const save=append(actions,'button','Сохранить для игроков');
      save.dataset.r7vikSharedSave='Шрифты, подписи и кнопки';
  save.type='submit';save.className='btn btn-primary btn-sm';
  const reset=append(actions,'button','Сбросить выбранную настройку');
  reset.type='button';reset.className='btn btn-secondary btn-sm';
  for(const [key,[title]] of Object.entries(groups)){
   append(pick,'option','Шрифт: '+title).value='font.'+key;
   append(pick,'option','Цвет: '+title).value='color.'+key;
  }
  for(const [key,[title]] of Object.entries(captions))append(pick,'option','Подпись: '+title).value='label.'+key;
  append(pick,'option','Форма обычных кнопок').value='buttonShape';
  pick.value='font.header';
  let input;
  function paint(){
   const key=pick.value;
   field.replaceChildren(d.createTextNode('Значение '));
   if(key.startsWith('font.')||key==='buttonShape'){
    input=append(field,'select');
    const choices=key==='buttonShape'?Object.entries(shapes):Object.entries(families).map(([v,[text]])=>[v,text]);
    for(const [v,title] of choices)append(input,'option',title).value=v;
    input.value=slots[key]??(key==='buttonShape'?'standard':'system');
   }else{
    input=append(field,'input');
    const label=key.startsWith('label.');
    input.type=label?'text':'color';
    if(label)input.maxLength=36;
    input.value=slots[key]??(label?'':'#f3f4f6');
   }
   input.setAttribute('aria-label','Значение оформления');
  }
  paint();
  pick.addEventListener('change',()=>{paint();status.textContent='';});
  async function submit(resetValue){
   reconcile();
   if(save.disabled||!actor||!host.isConnected||revision===null)return;
   const who=actor,key=pick.value,value=resetValue?null:input.value.trim();
   if(value!==null&&!validVisualOption(key,value)){status.textContent='Проверь значение настройки.';return;}
   pick.disabled=save.disabled=reset.disabled=true;
   try{
    const x=await request('r7vik_visual_options_write',{p_slot:key,p_value:value,p_revision:revision});
    if(who!==account()||!host.isConnected)return;
    ++generation;pending=null;revision=null;
    if(x?.saved!==true){await refresh();paint();status.textContent='Настройка изменилась в другом сеансе. Проверь текущее значение.';return;}
    if(value===null)delete slots[key];else slots[key]=value;
    apply();await refresh();paint();status.textContent='Сохранено на сервере.';
   }catch{status.textContent='Сервер не сохранил изменение.';}
   finally{pick.disabled=save.disabled=reset.disabled=false;}
  }
  form.addEventListener('submit',e=>{e.preventDefault();void submit(false);});
  reset.addEventListener('click',()=>void submit(true));
 }
 w.r7vikApplyVisualOptions=()=>{reconcile();if(actor&&revision!==null)apply();};
 w.r7vikStockTypographyOptions={
  async read(){if(!await refresh())return null;return {values:{...slots},revision};},
  preview(value){localPreview=value;apply();},
  async reload(){++generation;pending=null;revision=null;await refresh();}
 };
 // Keep legacy stored captions/shape applied, but mount only stock v62 form.
 for(const e of ['online','r7vik-design-refresh'])w.addEventListener(e,()=>void refresh());
 d.addEventListener('visibilitychange',()=>{if(d.visibilityState==='visible')void refresh();});
 w.setInterval(()=>{if(d.visibilityState==='visible')void refresh();},15000);
 return {refresh};
}
