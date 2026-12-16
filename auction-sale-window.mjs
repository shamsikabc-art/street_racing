const idPattern=/^[a-z0-9_]{2,64}$/;
const timeValue=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?Date.parse(x):null;
const MSK=3*3600000;
const inputValue=x=>Number.isFinite(x)?new Date(x+MSK).toISOString().slice(0,16):'';
export function fromMoscow(raw){
 if(!raw)return null;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw))throw Error('Проверь дату и время.');
 const time=Date.parse(raw+'+03:00');
 if(!Number.isFinite(time)||inputValue(time)!==raw)throw Error('Проверь дату и время.');
 return new Date(time).toISOString();
}
export function attachAuctionWindows({rpc,actor,canManage,redraw,notify}){
 let rows=new Map(), ready=false, pending=null, owner=null;
 function clear(){rows.clear();ready=false;pending=null;owner=null;}
 async function refresh(force=false,view='both'){
  const id=actor();
  if(!id){if(owner!==null)clear();return;}
  if(owner!==id){clear();owner=id;}
  if(pending)return pending;
  if(ready&&!force)return;
  const task=(async()=>{
   try{
    const reply=await rpc('r7vik_car_catalog_read');
    if(actor()!==id||owner!==id||!Array.isArray(reply))return;
    const updated=new Map();
    for(const x of reply){
     if(!idPattern.test(x?.car_id)||!Number.isSafeInteger(x?.revision)||typeof x?.active!=='boolean')continue;
     updated.set(x.car_id,{section:x.section,active:x.active,revision:x.revision,
      start:timeValue(x.sale_start),end:timeValue(x.sale_end),
      server:timeValue(x.server_time),captured:performance.now(),
      archived:x.archive_stock!==undefined&&x.archive_stock!==null,manuallyOn:typeof x.archive_stock==='boolean'?x.archive_stock:typeof x.manual_active==='boolean'?x.manual_active:x.active,managed:Object.hasOwn(x,'manual_active')});
    }
    const sign=t=>JSON.stringify([...t].map(([k,{captured,server,...v}])=>[k,v]));
    const changed=!ready||sign(rows)!==sign(updated);rows=updated;ready=true;
    if(changed)redraw(view);
   }catch{}
  })();
  pending=task;
  try{await task;}finally{if(pending===task)pending=null;}
 }
 const managed=id=>['auc_supra_7vik','auc_porsche_911_neon'].includes(id)||!!rows.get(id)?.managed;
 const now=r=>r.server===null?null:r.server+(performance.now()-r.captured);
 const cutoff=id=>{
  const r=rows.get(id);
  if(!r)return ['auc_supra_7vik','auc_porsche_911_neon'].includes(id);
  if(r.section!=='auction'||!managed(id))return false;
  if(!r.manuallyOn||r.archived)return true;
  const t=now(r);
  return t===null?!r.active:(r.start!==null&&t<r.start)||(r.end!==null&&t>=r.end);
 };
 function countdown(id){
  const row=rows.get(id);
  if(!row||row.section!=='auction'||!row.manuallyOn||row.archived)return {phase:'none',text:''};
  const t=now(row);
  if(t===null)return {phase:'none',text:''};
  if(row.end!==null&&t>=row.end)return {phase:'ended',text:''};
  const upcoming=row.start!==null&&t<row.start,target=upcoming?row.start:row.end;
  if(target===null)return {phase:'none',text:''};
  const remaining=Math.ceil((target-t)/1000);
  const day=Math.floor(remaining/86400), two=n=>String(n).padStart(2,'0');
  const duration=(day?day+' д ':'')+two(Math.floor(remaining/3600)%24)+':'+two(Math.floor(remaining/60)%60)+':'+two(remaining%60);
  return {phase:upcoming?'pending':'active',text:(upcoming?'До начала продажи: ':'До конца продажи: ')+duration};
 }
 function countdownMarkup(id){
  if(!idPattern.test(id))return '';
  const row=rows.get(id);
  if(!row?.managed||row.section!=='auction'||(row.start===null&&row.end===null))return '';
  const c=countdown(id);
  return `<div data-auction-sale-countdown="${id}" data-sale-phase="${c.phase}" ${c.text?'':'hidden'} style="font-size:11px;color:var(--gold);margin-bottom:6px;font-variant-numeric:tabular-nums;">${c.text}</div>`;
 }
 function tick(root){
  if(!root?.getClientRects().length)return;
  let changed=false;
  for(const node of root.querySelectorAll('[data-auction-sale-countdown]')){
   const c=countdown(node.dataset.auctionSaleCountdown);
   changed||=node.dataset.salePhase!==c.phase;
   node.dataset.salePhase=c.phase;node.hidden=!c.text;
   if(node.textContent!==c.text)node.textContent=c.text;
  }
  if(changed)redraw('auction');
 }
 function markup(id,isAuction){
  if(!idPattern.test(id))return '';
  const row=rows.get(id);
  if(!isAuction&&(!row?.managed||(!row.start&&!row.end)))return '';
  const disabled=!isAuction||!canManage()||row?.section!=='auction'?'disabled':'';
  return `<div data-sale-car="${id}" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-bottom:6px;">
   <div class="form-group" style="min-width:0;margin:0;"><label>Начало продажи (МСК)</label><input style="width:100%;min-width:0;" type="datetime-local" data-sale-start value="${inputValue(row?.start)}" aria-label="Начало продажи (МСК)" ${disabled}></div>
   <div class="form-group" style="min-width:0;margin:0;"><label>Окончание продажи (МСК)</label><input style="width:100%;min-width:0;" type="datetime-local" data-sale-end value="${inputValue(row?.end)}" aria-label="Окончание продажи (МСК)" ${disabled}></div>
   ${isAuction?`<button type="button" class="btn btn-secondary btn-sm" onclick="window.r7vikAuctionSale?.save(this)" ${disabled}>Сохранить время продажи</button>`:''}
  </div>`;
 }
 async function save(button){
  const box=button.closest('[data-sale-car]'),id=box?.dataset.saleCar,row=rows.get(id),who=actor();
  if(button.disabled||!who||!canManage()||row?.section!=='auction')return;
  button.disabled=true;
  try{
   const p_opens=fromMoscow(box.querySelector('[data-sale-start]').value);
   const p_closes=fromMoscow(box.querySelector('[data-sale-end]').value);
   if(p_opens&&p_closes&&p_opens>=p_closes)throw Error('Окончание должно быть позже начала.');
   const result=await rpc('r7vik_admin_auction_sale_window',{p_id:id,p_revision:row.revision,p_opens,p_closes});
   if(actor()!==who)return;
   await refresh(true);
   if(result?.result==='saved')notify('Время продажи сохранено.');
   else if(result?.result==='conflict')notify('Лот изменился в другой вкладке. Проверь даты и повтори.');
   else notify('Время продажи не сохранено.');
  }catch(e){if(actor()===who)notify(e?.message||'Время продажи не сохранено.');}
  finally{button.disabled=false;}
 }
 function stocked(id,fallback){return rows.get(id)?.manuallyOn??fallback;}
 async function toggleStock(id){
  const row=rows.get(id),who=actor();
  if(!who||!canManage()||row?.section!=='auction')return;
  try{
   const r=await rpc('r7vik_owner_car_status',{p_id:id,p_revision:row.revision,p_kind:'stock',p_value:!row.manuallyOn});
   if(actor()!==who)return;
   await refresh(true);
   notify(r?.saved===true?'Наличие обновлено.':'Лот изменился. Проверь состояние и попробуй снова.');
  }catch{if(actor()===who)notify('Не удалось изменить наличие.');}
 }
 return {markup,managed,cutoff,save,refresh,clear,countdownMarkup,tick,stocked,toggleStock,isKnown:id=>rows.has(id)};
}
