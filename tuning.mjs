const key=(kind,item)=>kind+':'+item;
export function attachSharedTuning(client,w=window,d=document){
 let current=null, seq=0, inflight=null,snapshot=null,sig='';
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 async function call(name,args={}){
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),6500);
  try{
   const {data,error}=await client.rpc(name,args).abortSignal(ac.signal);
   if(error)throw new Error('Сервер не подтвердил операцию.');
   return data;
  }finally{clearTimeout(timer);}
 }
 function reset(){const next=account();if(current!==next){current=next;seq++;snapshot=null;inflight=null;sig='';}}
 function status(){reset();return snapshot;}
 function sync(){
  reset();if(!current)return Promise.resolve(false);
  if(inflight)return inflight;
  const mine=++seq,who=current;
  inflight=call('r7vik_tuning_catalog_read').then(res=>{
   if(mine!==seq||who!==account())return false;
   if(!Array.isArray(res?.offers)||!Array.isArray(res?.owned))return false;
   const offers=new Map(res.offers.map(o=>{
    const k=key(o.kind,o.item),known=snapshot?.offers.get(k);
    return [k,known?.revision>o.revision?known:o];
   }));
   const owned=new Set([...(snapshot?.owned||[]),...res.owned.map(o=>key(o.kind,o.item))]);
   const next=JSON.stringify([[...offers.values()],[...owned]]);
   snapshot={offers,owned};
   if(next!==sig){sig=next;w.r7vikTuningRefreshed?.();}
   return true;
  }).catch(()=>false).finally(()=>{if(mine===seq)inflight=null;});
  return inflight;
 }
 async function buy(kind,item){
  const s=status(),o=s?.offers.get(key(kind,item)), who=account();
  if(!who||!o)return {result:'unavailable'};
  const r=await call('r7vik_tuning_buy',{p_kind:kind,p_item:item,p_price:o.price,p_currency:o.currency,p_revision:o.revision});
  if(account()!==who)return {result:'unavailable'};
  if(r.kind===kind&&r.item===item&&['purchased','already_owned'].includes(r.result)){
   status()?.owned.add(key(kind,item));w.r7vikTuningRefreshed?.();
  }else if(['price_changed','unavailable'].includes(r.result))void sync();
  return r;
 }
 w.addEventListener('r7vik-tuning-view',()=>void sync());
 w.addEventListener('online',()=>void sync());
 w.setInterval(()=>{if(d.visibilityState==='visible'&&account()&&w.r7vikTuningVisible?.())void sync();},15000);
 function acceptOffer(who,offer){
  if(who!==account()||!offer||!snapshot||!Number.isSafeInteger(offer.revision))return;
  const k=key(offer.kind,offer.item),was=snapshot.offers.get(k);
  if(!was||was.revision<=offer.revision){snapshot.offers.set(k,offer);w.r7vikTuningRefreshed?.();}
 }
 return {sync,status,buy,acceptOffer};
}
