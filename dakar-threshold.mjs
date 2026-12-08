const valid=r=>Number.isSafeInteger(r?.minimum_respect)&&r.minimum_respect>=0&&r.minimum_respect<=1000000&&
 Number.isSafeInteger(r.revision)&&r.revision>=0;
export function attachDakarThresholdAdmin(client,w=window,d=document){
 let current=null;
 const who=()=>w.r7vikBankAdminAccount?.();
 const add=(parent,tag,text)=>{const x=d.createElement(tag);if(text)x.textContent=text;parent.appendChild(x);return x;};
 const call=async(name,args={})=>{
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),7000);
  try{const x=await client.rpc(name,args).abortSignal(ac.signal);if(x.error)throw Error();return x.data;}
  finally{clearTimeout(timer);}
 };
 async function mount(){
  const target=d.getElementById('r7vikAdminSlot-economy'),owner=who();
  if(!target||!owner)return;
  target.querySelector?.('#r7vikDakarThresholdAdmin')?.remove();
  const host=add(target,'form');host.id='r7vikDakarThresholdAdmin';current=host;
  const active=()=>current===host&&host.isConnected&&who()===owner;
  const group=add(host,'div');group.className='form-group';
  const label=add(group,'label','🏜️ Ралли Дакар — Респект для входа');
  label.htmlFor='r7vikAdmDakarMinimum';
  const input=add(group,'input');input.id=label.htmlFor;input.type='number';input.min='0';input.max='1000000';input.step='1';input.required=true;
  const save=add(host,'button','Сохранить для игроков');
  save.className='btn btn-primary btn-sm';save.type='submit';save.dataset.r7vikSharedSave='Порог Респекта для Дакара';
  const status=add(host,'p','Загружаем настройки…');status.setAttribute('role','status');
  add(host,'p','Новый порог применяется к следующим заездам. Текущий заезд и пройденные этапы сохраняются.');
  input.disabled=true;save.disabled=true;
  let row;
  try{
   row=await call('r7vik_dakar_gate_admin_read');
   if(!active())return;
   if(!valid(row))throw Error();
   input.value=String(row.minimum_respect);input.disabled=false;save.disabled=false;status.textContent='';
  }catch{if(active())status.textContent='Не удалось загрузить текущий порог.';return;}
  host.addEventListener('submit',async e=>{
   e.preventDefault();if(!active()||save.disabled)return;
   const minimum=Number(input.value);
   if(input.value.trim()===''||!Number.isSafeInteger(minimum)||minimum<0||minimum>1000000)return void(status.textContent='Укажи целое число от 0 до 1 000 000.');
   save.disabled=true;status.textContent='Сохраняем на сервере…';
   try{
    const x=await call('r7vik_dakar_gate_admin_write',{p_min:minimum,p_revision:row.revision});
    if(!active())return;
    if(!valid(x)||!['saved','unchanged','conflict'].includes(x.result))throw Error();
    row=x;input.value=String(row.minimum_respect);
    status.textContent=x.result==='conflict'?'Настройка уже изменена в другой вкладке. Загружено текущее значение.':x.result==='unchanged'?'Изменений нет.':'Сохранено на сервере.';
    if(x.result==='saved')void w.r7vikDakarRefresh?.();
   }catch{if(active())status.textContent='Сервер не подтвердил сохранение.';}
   finally{if(active())save.disabled=false;}
  });
 }
 w.addEventListener('r7vik-admin-open',()=>void mount());
 return {mount};
}
