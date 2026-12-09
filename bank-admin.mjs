import {mountV62AdminShell} from './admin-shell.mjs?v=1-advanced-1-vip-case-1-exact-v62-1-original-profile-1-original-sections-1-shared-save-1-admin-fidelity-1-v62-audio-1-custom-audio-v62-cup-editor-v62-original-bg-status-v62-spec-v62-move-v62-admin-v51-extended-owner-panel-v1';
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
    const label=element('p',bankWriting?'Сохраняю на сервере…':bankViewError||(!bankStatus?'Проверяю состояние…':'В открытом банке статус обновляется каждые 15 секунд.'));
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

  function mountOriginalBankControls(){
    const panel=content.querySelector('[data-v62-original-section="city"]');
    if(!panel)return;
    const account=get(),stamp=dialogGeneration,epoch=generation;
    const alive=()=>granted&&panel.isConnected&&dialogStill(account,epoch,stamp);
    const find=name=>panel.querySelector('#'+name+',#r7vik-v62-reference-'+name);
    const packList=find('adminBankPacksList');
    if(packList){
      const packs=win.r7vikBankReadonlyGoldPacks?.();
      if(Array.isArray(packs)){
        const frag=doc.createDocumentFragment();
        for(const pack of packs){
          const row=element('div');
          row.style.cssText='display:flex; justify-content:space-between; align-items:center; background:#0b0d12; padding:5px 8px; border-radius:6px; margin-bottom:4px; font-size:11px;';
          const desc=element('div','🪙 ');desc.append(element('strong',pack.name),' (+'+pack.gold+' за '+pack.realPrice+')');
          const del=button('✕',()=>{});del.disabled=true;del.className='btn btn-danger btn-sm';
          del.style.cssText='padding:2px 6px; font-size:10px;';
          del.title='Реальные платежи выключены.';
          row.append(desc,del);frag.append(row);
        }
        packList.replaceChildren(frag);
      }
    }
    const gold=find('admBankExGold'),cash=find('admBankExCash');
    if(!gold||!cash)return;
    const fields=[gold,cash];
    let row=null,busy=true;
    function paint(){
      if(!alive())return;
      for(const input of fields){
        input.disabled=busy||!row;
        if(row)input.removeAttribute('title');
      }
      if(row){gold.value=String(row.exchangeGold);cash.value=String(row.exchangeCash);}
    }
    const keys=['paint','rims','tournaments','dakar','auction','exchangeGold','exchangeCash'];
    const valid=(n,min)=>Number.isSafeInteger(n)&&n>=min&&n<=1000000;
    const accepts=x=>x&&Number.isSafeInteger(x.revision)&&Number.isSafeInteger(x.dakarRevision)&&
      keys.every(k=>valid(x[k],k.startsWith('exchange')?1:0));
    async function update(){
      if(!alive()||busy||!row)return;
      const values=Object.fromEntries(keys.map(k=>[k,row[k]]));
      values.exchangeGold=gold.valueAsNumber;values.exchangeCash=cash.valueAsNumber;
      if(!valid(values.exchangeGold,1)||!valid(values.exchangeCash,100)){
        win.showToast?.('Укажи целое количество золота и не меньше $100.');paint();return;
      }
      busy=true;for(const input of fields)input.disabled=true;
      try{
        const result=await rpc('r7vik_economy_write',{p_values:values,p_revision:row.revision,p_dakar_revision:row.dakarRevision});
        if(!alive())return;
        if(!['saved','unchanged','conflict'].includes(result?.result)||!accepts(result.values))throw Error();
        row=result.values;
        if(result.result==='conflict')win.showToast?.('Курс уже изменился. Показаны актуальные значения.');
        if(result.result==='saved'){
          win.showToast?.('Курс обмена сохранён.');
          win.r7vikRefreshEconomy?.();win.r7vikRefreshBankExchange?.();
        }
      }catch{if(alive())win.showToast?.('Сервер не подтвердил курс обмена.');}
      finally{busy=false;paint();}
    }
    for(const input of fields){
      input.removeAttribute('onchange');input.addEventListener('change',()=>void update());
    }
    void rpc('r7vik_economy_read').then(initial=>{
      if(alive()&&accepts(initial))row=initial;
    }).catch(()=>{}).finally(()=>{busy=false;paint();});
  }
  function showAdmin(){
    granted=true;notice.textContent='';
    const bank=element('section'),extras=element('section');
    bank.id='r7vikServerBankStatus';extras.id='r7vikSharedAdminConfig';
    if(dialog.dataset?.adminShell==='v62'){
      if(lastAccount!==get()){lastAccount=get();lastTab='accounts';}
      const actor=get(), epoch=generation, ticket=dialogGeneration;
      const canEdit=node=>()=>granted&&owner===actor&&dialogStill(actor,epoch,ticket)&&content.contains(node);
      mountV62AdminShell(content,{d:doc,account:get,readOverview,initial:lastTab,
        onSelect:key=>{lastTab=key;if(key==='support')queueMicrotask(()=>win.dispatchEvent(new Event('r7vik-support-tab')));},
        onArenaWeekReset:button=>win.adminRefreshArenaWeek?.(button,canEdit(button)),
        onWeeklyEditor:box=>queueWeeklyEditor(box)
      });
      function queueWeeklyEditor(box){
        return Promise.resolve().then(()=>win.renderWeeklyQuestAdmin?.(box,canEdit(box)));
      }
    }
    else content.replaceChildren(bank,extras);
    paintBank();void refreshBank();
    mountOriginalBankControls();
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
