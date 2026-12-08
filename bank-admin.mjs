import {mountV62AdminShell} from './admin-shell.mjs?v=1-advanced-1-vip-case-1-exact-v62-1-original-profile-1-original-sections-1-shared-save-1-admin-fidelity-1-v62-audio-1-custom-audio-v62-cup-editor-v62-original-bg-status-v62-spec-v62-move-v62';
export const sections=Object.freeze({all:'Весь банк',gold:'Золото',cases:'Кейсы',bundles:'Наборы'});
const known=Object.keys(sections);
const ownerBroker=async(req)=>{
  const {data,error}=await req;
  if(error)throw new Error('Сервер не подтвердил действие.');
  return data;
};
async function dbRequest(req){
  const ac=new AbortController();
  const timeout=setTimeout(()=>ac.abort(),5500);
  try{return await ownerBroker(req.abortSignal(ac.signal));}
  finally{clearTimeout(timeout);}
}
function expectBank(rows){
  const keys=(rows||[]).map(r=>r.section);
  if(keys.length!==known.length||known.some(key=>keys.filter(x=>x===key).length!==1)
    ||rows.some(r=>typeof r.disabled!=='boolean'))throw new Error('Неполный статус банка.');
  return Object.fromEntries(rows.map(row=>[row.section,row.disabled]));
}
export function attachBankAdmin(client,{win=window,doc=document,onlineAccount,readOverview,ownerAccess=true}){
  const id=name=>doc.getElementById(name);
  const admin=id('adminHeaderBtn'), dialog=id('r7vikServerAdmin');
  const content=id('r7vikServerAdminBody'), notice=id('r7vikServerAdminStatus');
  const bankMount=()=>id('r7vikServerBankStatus');
  let generation=0, owner=null, granted=false, dialogGeneration=0, bankRead=null, lastTab='accounts', lastAccount=null;
  let bankEpoch=0, bankWriting=false, bankStatus=null, bankViewError='';
  const get=()=>onlineAccount?.()||null;
  const still=(account,epoch)=>account&&get()===account&&generation===epoch;
  const dialogStill=(account,epoch,d)=>still(account,epoch)&&dialog.open&&d===dialogGeneration;
  const rpc=(method,args)=>dbRequest(client.rpc(method,args));
  function element(tag,text){
    const e=doc.createElement(tag); if(text!==undefined)e.textContent=text; return e;
  }
  function button(label,action){
    const e=element('button',label);
    e.type='button';e.className='btn btn-sm btn-secondary';e.addEventListener('click',action);return e;
  }
  async function checkOwner(){
    const account=get(),epoch=generation;
    admin.classList.remove('visible');
    if(!account||!ownerAccess)return false;
    try{
      const eligible=await rpc('r7vik_is_admin');
      if(!still(account,epoch))return false;
      owner=eligible===true?account:null;
      admin.classList.toggle('visible',owner===account);
      return owner===account;
    }catch{if(still(account,epoch))owner=null;return false;}
  }
  function clear(){
    generation++;
    owner=null;lastTab='accounts';lastAccount=null;
    admin.classList.remove('visible');
    close();
  }
  function close(){
    dialogGeneration++;granted=false;
    content.replaceChildren();notice.textContent='';
    if(dialog.open)dialog.close();
  }
  admin.addEventListener('click',()=>void open());
  id('r7vikServerAdminClose').addEventListener('click',close);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  win.addEventListener('online',()=>void checkOwner());

  function paintBank(){
    const node=bankMount();
    if(!granted||!node)return;
    const frag=doc.createDocumentFragment();
    const classic=dialog.dataset?.adminShell==='v62';
    if(!classic)frag.append(element('h3','Технический перерыв банка'));
    for(const k of known){
      const disabled=bankStatus?.[k];
      const row=element('div');
      row.className='sprite-admin-row';
      const text=element('span',sections[k]+(disabled===undefined?'':disabled?' · Отключён':' · Включён'));
      if(classic){row.style.cssText='justify-content:space-between;margin-bottom:6px;';text.style.cssText='font-size:12px;';}
      row.append(text);
      const btn=button(disabled===true?'Включить':'Отключить',()=>void setBank(k,!disabled));
      if(classic)btn.className='btn btn-sm '+(disabled===true?'btn-green':'btn-danger');
      btn.setAttribute('aria-label',(disabled===true?'Включить: ':'Отключить: ')+sections[k]);
      btn.disabled=disabled===undefined||bankWriting||Boolean(bankViewError);
      row.append(btn);frag.append(row);
    }
    const label=element('p',bankWriting?'Сохраняю на сервере…':bankViewError||(!bankStatus?'Проверяю состояние…':'Игроки получат изменения при следующем обновлении банка.'));
    if(classic)label.style.cssText='font-size:11px;color:var(--muted);';
    label.setAttribute('role','status');frag.append(label);
    if(bankViewError){
      const retry=button('Проверить ещё раз',()=>void refreshBank());
      retry.disabled=bankWriting;frag.append(retry);
    }
    node.replaceChildren(frag);
  }
  async function refreshBank(){
    if(bankRead||bankWriting)return bankRead;
    const e=bankEpoch;
    const attempt=(async()=>{
      try{
        const data=await dbRequest(client.from('r7vik_bank_status').select('section,disabled,updated_at'));
        if(e!==bankEpoch)return;
        bankStatus=expectBank(data);bankViewError='';
        win.r7vikCommitBankMaintenance?.(bankStatus);
      }catch{
        if(e!==bankEpoch)return;
        bankStatus=null;bankViewError='Нет связи с сервером банка. Переключатели недоступны.';
        win.r7vikCommitBankMaintenance?.({all:true});
      }finally{if(e===bankEpoch)paintBank();}
    })();
    bankRead=attempt;
    try{await attempt;}finally{if(bankRead===attempt)bankRead=null;}
  }
  async function setBank(section,disabled){
    const account=get(),epoch=generation,d=dialogGeneration;
    if(!granted||owner!==account||bankWriting||!Object.hasOwn(sections,section)||typeof disabled!=='boolean')return;
    bankWriting=true;++bankEpoch;bankRead=null;paintBank();
    let acknowledged=false;
    try{
      if(await rpc('r7vik_is_admin')!==true)throw new Error();
      if(!dialogStill(account,epoch,d))return;
      const response=await rpc('r7vik_set_bank_maintenance',{p_section:section,p_disabled:disabled});
      const saved=Array.isArray(response)?response[0]:response;
      if(saved?.section!==section||saved.disabled!==disabled)throw new Error();
      bankStatus={...bankStatus,[section]:disabled};
      acknowledged=true;win.r7vikCommitBankMaintenance?.(bankStatus);
      if(dialogStill(account,epoch,d))notice.textContent='Изменение сохранено на сервере.';
    }catch{
      if(dialogStill(account,epoch,d))notice.textContent='Изменение не подтверждено. Проверьте вход через Google и связь.';
    }finally{
      bankWriting=false;paintBank();
      if(!acknowledged)void refreshBank();
    }
  }

  function showAdmin(){
    granted=true;notice.textContent='';
    const bank=element('section'),extras=element('section');
    bank.id='r7vikServerBankStatus';extras.id='r7vikSharedAdminConfig';
    if(dialog.dataset?.adminShell==='v62'){
      if(lastAccount!==get()){lastAccount=get();lastTab='accounts';}
      mountV62AdminShell(content,{d:doc,account:get,readOverview,initial:lastTab,onSelect:key=>{lastTab=key;if(key==='support')queueMicrotask(()=>win.dispatchEvent(new Event('r7vik-support-tab')));}});
    }
    else content.replaceChildren(bank,extras);
    paintBank();void refreshBank();
    win.dispatchEvent(new Event('r7vik-admin-open'));
  }
  async function open(){
    const account=get(),epoch=generation;
    if(!account||!ownerAccess||dialog.open)return;
    dialogGeneration++;const d=dialogGeneration;
    dialog.showModal();notice.textContent='Проверяю доступ…';
    try{
      if(await rpc('r7vik_is_admin')!==true)throw new Error();
      if(!dialogStill(account,epoch,d))return;
      owner=account;
      showAdmin();
    }catch{
      if(dialogStill(account,epoch,d))notice.textContent='Доступ администратора не подтверждён.';
    }
  }
  void refreshBank();
  void checkOwner();
  return {refreshBank,checkOwner,clear,ownerReady:()=>Boolean(owner)&&owner===get(),
    openSection:async key=>{await open();if(granted)id('r7vik-v62-adm-tab-'+key)?.click();}};
}
