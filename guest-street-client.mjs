import {verifySoloTrace} from './solo-race-trace.mjs';
import {verifySoloTrace as verifyDakarTrace} from './dakar-solo-trace.mjs';
import {makeBrowserSoloClock} from './browser-solo-clock.mjs';

const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const routedTracks=new Set(['loc1','loc2','loc3','loc4','loc_alpine_402']);
const initialCars=new Set(['granta','series_001','series_002','series_003','series_004','series_006']);
const marker='7vik.guest.proof-owner.v1';
export function makeGuestStreetClient(w,access,io){
 let boot,settling=null,preparing=null,opening=false;
 const online=()=>w.navigator.onLine!==false;
 async function authorization({create=false}={}){
  if(!online())return null;
  try{
   let s=(await access.auth.getSession()).data?.session;
   if(!s&&create){
    if(boot)return await boot;
    const run=(async()=>{
     const r=await access.auth.signInAnonymously();
     const fresh=r.data?.session;
     return !r.error&&fresh?.user?.is_anonymous===true&&UUID.test(fresh.user.id)?fresh:null;
    })();
    boot=run;
    try{return await run;}finally{if(boot===run)boot=null;}
   }
   return s?.user?.is_anonymous===true&&UUID.test(s.user.id)?s:null;
  }catch{return null;}
 }
 async function stamp(legacy){
  const fallback=await legacy();
  if(!fallback||!online())return fallback;
  try{
   if(w.localStorage.getItem(marker))return fallback;
   const s=await authorization({create:true});
   if(!s||w.localStorage.getItem(marker))return fallback;
   w.localStorage.setItem(marker,s.user.id);
   return {id:s.user.id,season:fallback.season,proof:true};
  }catch{return fallback;}
 }
 async function ask(name,args){
  const c=access.rpc(name,args);
  const {data,error}=await(c.abortSignal?c.abortSignal(AbortSignal.timeout(4500)):c);
  if(error)throw Error('guest proof unavailable');return data;
 }
 const block=(key)=>io.read(key)||[];
 const guestHasCar=c=>initialCars.has(c.car)||io.dealer?.(c.key)?.cars?.includes(c.car)||io.bank?.(c.key)?.cars?.includes(c.car);
 const dealerPending=c=>buyingCar||!!io.dealer?.(c?.key)?.request;
 const stylePending=c=>styling||!!io.style?.(c?.key)?.request;

 async function settle(context){
  if(settling)return settling.key===context.key&&await settling.job;
  const job=(async()=>{
   try{
    const session=await authorization();
    if(!session||session.user.id!==context.stamp.id)return false;
    for(const doc of block(context.key).filter(x=>x?.trace&&x.applied&&!x.verified)){
     const r=await w.fetch(io.url+'/functions/v1/r7vik-guest-street-verify',{
      method:'POST',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6500),
      headers:{apikey:io.key,authorization:'Bearer '+session.access_token,'content-type':'application/json'},
      body:JSON.stringify({match:doc.permit,trace:doc.trace})
     });
     if(!r.ok)return false;
     const got=await r.json();
     if(got?.outcome!=='guest_verified'||got.match!==doc.permit||got.car!==doc.car||
      got.cash!==doc.applied.cash||got.respect!==doc.applied.respect||got.fuel!==doc.applied.fuel||
      got.win!==doc.applied.won||(got.gold??0)!==(doc.applied.gold??0)||(got.vip??0)!==(doc.applied.vip??0)||!await io.store(context.key,{...doc,verified:true}))return false;
    }
    return true;
   }catch{return false;}
  })();
  settling={key:context.key,job};
  try{return await job;}finally{if(settling?.job===job)settling=null;}
 }
 function needsRestoredPack(rows,key){
  const spent=rows.reduce((n,r)=>n+(r?.applied?.fuel||0),0);
  const known=10+(io.paidFuel?.(key)?.credited||0)+(io.bank?.(key)?.fuel||0)+rows.reduce((n,r)=>n+(r?.passiveCredit||0),0);
  return spent>=known;
 }
 async function refill(context,fuel){
  const initial=block(context.key);
  const used=initial.filter(x=>x?.applied);
  if(!used.length||used.length>=64||io.level()<fuel||!online())return null;
  try{
   if(used.some(d=>!d.verified)&&!await settle(context))return null;
   const session=await authorization();
   if(session?.user?.id!==context.stamp.id||io.context()?.key!==context.key)return null;
   const latest=block(context.key), first=used.length+1, priorCar=used.at(-1).car;
   const nonces=latest[first-1]?.refillNonces||Array.from({length:10},()=>crypto.randomUUID());
   const waiting=latest.slice(0,first-1).concat({slot:first,nonce:nonces[0],car:priorCar,refillNonces:nonces});
   if(!await io.storePack(context.key,waiting))return null;
   const r=await ask('r7vik_guest_street_refill_pack',{p_car:priorCar,p_start:first,p_nonces:nonces});
   if(r?.result!=='ready'||!Number.isSafeInteger(r.credit)||r.credit<1||r.credit>10||
      !Array.isArray(r.permits)||r.permits.length!==Math.min(65-first,Math.floor(r.credit/fuel))||
      r.permits.some((p,i)=>p.slot!==first+i||p.permit!==nonces[i]||p.snapshot?.player?.id!==priorCar||
       p.snapshot?.loc?.id!=='loc1'||p.quote?.fuel!==fuel||!Number.isSafeInteger(p.quote.winCash)||
       !Number.isSafeInteger(p.quote.winRespect)))return null;
   const newRows=r.permits.map((p,i)=>({...p,car:priorCar,nonce:p.permit,...(i?{}:{passiveCredit:r.credit,refillNonces:nonces})}));
   if(!await io.storePack(context.key,latest.slice(0,first-1).concat(newRows)))return null;
   return newRows[0];
  }catch{return null;}
 }
 async function prepare(){
  const context=io.context(),fuel=io.fuel();
  if(!context?.stamp?.proof||!guestHasCar(context)||!io.initial())return null;
  const firstFree=()=>block(context.key).find(x=>x?.permit&&!x.applied)||null;
  if(needsRestoredPack(block(context.key),context.key)){
   if(preparing)return preparing.key===context.key?preparing.job:null;
   const job=refill(context,fuel);preparing={key:context.key,job};
   try{return await job;}finally{if(preparing?.job===job)preparing=null;}
  }
  if(block(context.key).some(x=>x?.applied))return firstFree();
  if(!online())return firstFree();
  if(preparing)return preparing.key===context.key?preparing.job:null;
  const count=Number.isSafeInteger(fuel)&&fuel>=1&&fuel<=3?Math.floor(10/fuel):0;
  if(!count)return null;
  if(block(context.key).filter(x=>x?.permit).length===count)return firstFree();
  const job=(async()=>{
   try{
    const session=await authorization();
    if(!session||session.user.id!==context.stamp.id||io.context()?.key!==context.key)return firstFree();
    const previous=block(context.key);
    const nonces=Array.from({length:10},(_,i)=>previous[i]?.nonce||crypto.randomUUID());
    const waiting=nonces.map((nonce,i)=>previous[i]||{nonce,slot:i+1,car:context.car});
    if(!await io.storePack(context.key,waiting))return firstFree();
    const data=await ask('r7vik_guest_street_pack',{p_car:context.car,p_nonces:nonces}), permits=data?.permits;
    if(data?.result!=='ready'||!Array.isArray(permits)||permits.length!==count||
       permits.some((p,i)=>p?.result!=='ready'||p.permit!==nonces[i]||p.snapshot?.player?.id!==context.car||
       p.snapshot?.loc?.id!=='loc1'||p.quote?.fuel!==fuel||!Number.isSafeInteger(p.quote.winCash)||
       !Number.isSafeInteger(p.quote.winRespect)))return firstFree();
    const next=waiting.map((row,i)=>row.applied?row:permits[i]?{...permits[i],nonce:nonces[i],slot:i+1,car:context.car}:row);
    await io.storePack(context.key,next);
   }catch{}
   return firstFree();
  })();
  preparing={key:context.key,job};
  try{return await job;}finally{if(preparing?.job===job)preparing=null;}
 }
 async function route(context,doc,id,fuel){
  const storyAnchor=[io.story?.(context.key)?.acceptedAt,io.parts?.(context.key)?.anchor].filter(Boolean).join('|');
  if(doc.car===context.car&&doc.snapshot?.loc?.id===id&&!doc.rezone&&(!storyAnchor||doc.storyAnchor===storyAnchor))return doc;
  if(!online())return null;
  try{
   if(block(context.key).some(d=>d?.applied&&!d.verified)&&!await settle(context))return null;
   const session=await authorization();
   if(session?.user?.id!==context.stamp.id||io.context()?.key!==context.key)return null;
   const request=doc.rezone?.id===id&&doc.rezone.anchor===storyAnchor&&doc.rezone.car===context.car?doc.rezone:{id,car:context.car,anchor:storyAnchor,nonce:crypto.randomUUID()};
   if(!await io.store(context.key,{...doc,rezone:request}))return null;
   const p=await ask(doc.car===context.car?'r7vik_guest_street_route':'r7vik_guest_garage_route',{p_slot:doc.slot,p_event:id,p_nonce:request.nonce,...(doc.car!==context.car?{p_car:context.car}:{})});
   if(p?.result!=='ready'||p.permit!==request.nonce||p.snapshot?.player?.id!==context.car||
     p.snapshot?.loc?.id!==id||p.quote?.fuel!==fuel||!Number.isSafeInteger(p.quote.winCash)||
     !Number.isSafeInteger(p.quote.winRespect))return null;
   const next={...p,slot:doc.slot,car:context.car,nonce:p.permit,passiveCredit:doc.passiveCredit,refillNonces:doc.refillNonces,storyAnchor};
   return await io.store(context.key,next)?next:null;
  }catch{return null;}
 }
 async function start(loc,fuel){
  const context=io.context();
  if(stylePending(context)||dealerPending(context)||buyingFuel||io.paidFuel?.(context?.key)?.request||io.bank?.(context?.key)?.request)return null;
  const dakar=/^dak[1-8]$/.test(loc.id);
  if(!context?.stamp?.proof||(!routedTracks.has(loc.id)&&!dakar)||opening||!guestHasCar(context)||!io.initial())return false;
  opening=true;
  try{
   const planned=await prepare();
   if(!planned)return false;
   const doc=await route(context,planned,loc.id,fuel);
   if(!doc)return false;
   if(doc.car!==context.car||doc.quote.fuel!==fuel||Date.parse(doc.expires)<=Date.now()||
       io.context()?.key!==context.key||!io.initial())return false;
   const ok=w.r7vikBeginLocalSolo?.({who:context.key,mode:dakar?'dakar':'street',id:loc.id,car:doc.car,match:doc.permit,snapshot:doc.snapshot,
    clock:makeBrowserSoloClock,leave:()=>{},confirmed:async()=>{},
    async finish(trace){
     const result=(dakar?verifyDakarTrace:verifySoloTrace)(doc.snapshot,trace,180000);
     if(!result)throw Error('Unable to verify guest controls');
     const applied={cash:result.isWin?doc.quote.winCash:Math.round(doc.quote.winCash*0.15),respect:result.isWin?doc.quote.winRespect:0,
          fuel,won:result.isWin,mode:dakar?'dakar':'street',event:loc.id,
          gold:result.isWin?(doc.quote.winGold??0):0,vip:result.isWin?(doc.quote.winVip??0):0};
     if(!await io.commit(context.key,{...doc,trace,applied}))throw Error('Unable to persist guest race');
     if(online())void settle(context);
     return {outcome:'finish',winner:result.isWin?'me':'opponent',finish_ms:result.finishMs,
      reward:{cash:applied.cash,respect:applied.respect,gold:applied.gold,vip:applied.vip}};
    }
   });
   return ok===true;
  }catch{return false;}finally{opening=false;}
 }
 w.addEventListener('online',()=>{
  const context=io.context();
  if(context?.stamp?.proof)void settle(context);
  void prepare();
 });
 let questPending=false;
 async function storyAction(action,tpl){
  const c=io.context();
  if(!c?.stamp?.proof||!online()||questPending||buyingFuel||stylePending(c)||dealerPending(c)||io.paidFuel?.(c.key)?.request||!['accept','claim'].includes(action))return null;
  questPending=true;
  try{
   if(action==='accept'&&!await prepare())return {result:'not_ready'};
   if(block(c.key).some(x=>x?.applied&&!x.verified)&&!await settle(c))return {result:'not_ready'};
   const session=await authorization();
   if(session?.user?.id!==c.stamp.id||io.context()?.key!==c.key)return {result:'not_ready'};
   const last=io.story(c.key);
   const request=last?.request?.action===action&&last.request.tpl===tpl?last.request:{action,tpl,nonce:crypto.randomUUID()};
   if(!await io.storyUpdate(c.key,{...last,request}))return {result:'not_ready'};
   const out=await ask('r7vik_guest_story_action',{p_verb:action,p_tpl:tpl,p_nonce:request.nonce});
   if(!['accepted','claimed'].includes(out?.result))return out||{result:'not_ready'};
   return await io.storyCommit(c.key,request,out)?out:{result:'not_ready'};
  }catch{return {result:'not_ready'};}finally{questPending=false;}
 }
 let partPending=false;
 async function partAction(part,level,price){
  const c=io.context();
  if(!c?.stamp?.proof||!online()||partPending||buyingFuel||stylePending(c)||dealerPending(c)||io.paidFuel?.(c.key)?.request)return null;
  partPending=true;
  try{
   if(block(c.key).some(x=>x?.applied&&!x.verified)&&!await settle(c))return {result:'not_ready'};
   const session=await authorization();
   if(session?.user?.id!==c.stamp.id||io.context()?.key!==c.key)return {result:'not_ready'};
   const prev=io.parts(c.key);
   const request=prev?.request?.part===part&&prev.request.level===level&&prev.request.price===price?
    prev.request:{part,level,price,nonce:crypto.randomUUID()};
   if(!await io.partUpdate(c.key,{...prev,request}))return {result:'not_ready'};
   const out=await ask('r7vik_guest_part_buy',{p_car:c.car,p_part:part,p_level:level,p_price:price,p_nonce:request.nonce});
   if(out?.result!=='purchased')return out||{result:'not_ready'};
   if(out.part!==part||out.level!==level+1||out.paid!==price)return {result:'not_ready'};
   return await io.partCommit(c.key,c.car,request,out)?out:{result:'not_ready'};
  }catch{return {result:'not_ready'};}finally{partPending=false;}
 }
 let buyingFuel=false;
 async function buyFuel(it){
  const c=io.context(),args={p_offer:it?.id,p_currency:it?.currency||'cash',p_price:Number(it?.price),
   p_amount:Number(it?.amount),p_offer_revision:it?.offerRevision};
  if(!c?.stamp?.proof||!online()||buyingFuel||stylePending(c)||dealerPending(c)||questPending||partPending||!io.canRefuel()||
   !/^[a-z0-9_]{2,40}$/.test(args.p_offer)||!['cash','gold','vip'].includes(args.p_currency)||
   [args.p_price,args.p_amount].some(x=>!Number.isSafeInteger(x)||x<0)||args.p_amount<1)return {result:'not_ready'};
  buyingFuel=true;
  try{
   if(block(c.key).some(x=>x?.applied&&!x.verified)&&!await settle(c))return {result:'not_ready'};
   const session=await authorization();
   if(session?.user?.id!==c.stamp.id||io.context()?.key!==c.key)return {result:'not_ready'};
   const prev=io.paidFuel(c.key)||{};
   if(!Number.isSafeInteger(args.p_offer_revision)){
    if(prev.request?.args?.p_offer===args.p_offer)args.p_offer_revision=prev.request.args.p_offer_revision;
    else{
     const quote=await ask('r7vik_guest_fuel_quote',{p_offer:args.p_offer});
     if(!quote)return {result:'locked'};
     if(quote.id!==args.p_offer||quote.currency!==args.p_currency||quote.price!==args.p_price||
      quote.amount!==args.p_amount||!Number.isSafeInteger(quote.revision))return {result:'price_changed'};
     args.p_offer_revision=quote.revision;
    }
   }
   if(prev.request&&Object.keys(args).some(k=>prev.request.args[k]!==args[k]))return {result:'pending'};
   const req=prev.request||{args,nonce:crypto.randomUUID()};
   if(!await io.fuelUpdate(c.key,{...prev,request:req}))return {result:'not_ready'};
   const out=await ask('r7vik_guest_fuel_buy',{...req.args,p_nonce:req.nonce});
   if(out?.result!=='purchased'){
    if(['locked','price_changed','insufficient_funds','capacity'].includes(out?.result))await io.fuelUpdate(c.key,{...prev,request:null});
    return out||{result:'not_ready'};
   }
   if(out.offer!==args.p_offer||out.paid!==args.p_price||out.currency!==args.p_currency||out.amount!==args.p_amount||
    !Number.isSafeInteger(out.fuel)||out.fuel<out.amount||out.fuel>250||!Number.isSafeInteger(out.regen)||out.regen<0||out.regen>10||
    !Array.isArray(out.permits)||out.permits.some(p=>!UUID.test(p.permit)||!Number.isSafeInteger(p.slot)||p.slot<1||p.slot>64||
     p.snapshot?.loc?.id!=='loc1'||!io.owns(p.snapshot?.player?.id)||p.quote?.fuel!==io.fuel()))return {result:'not_ready'};
   return await io.fuelCommit(c.key,req,out)?out:{result:'not_ready'};
  }catch{return {result:'not_ready'};}finally{buyingFuel=false;}
 }
 async function prepareCar(){
  const current=io.context(),cost=io.fuel();
  if(!current?.stamp?.proof||!online())return null;
  const planned=await prepare();
  if(!planned||planned.car===current.car)return planned;
  return route(current,planned,'loc1',cost);
 }
 let buyingCar=false;
 async function buyCar(car,price){
  const c=io.context();
  if(!c?.stamp?.proof||!online()||buyingCar||buyingFuel||stylePending(c)||partPending||questPending||io.paidFuel?.(c.key)?.request||
    !io.canTrade()||!Number.isSafeInteger(price)||price<1||!/^[a-z0-9_]{2,40}$/.test(car))return {result:'not_ready'};
  buyingCar=true;
  try{
   if(block(c.key).some(x=>x?.applied&&!x.verified)&&!await settle(c))return {result:'not_ready'};
   const session=await authorization();
   if(session?.user?.id!==c.stamp.id||io.context()?.key!==c.key)return {result:'not_ready'};
   const prev=io.dealer(c.key)||{};
   if(prev.request&&(prev.request.car!==car||prev.request.price!==price))return {result:'pending'};
   const request=prev.request||{car,price,nonce:crypto.randomUUID()};
   if(!await io.dealerUpdate(c.key,{...prev,request}))return {result:'not_ready'};
   const out=await ask('r7vik_guest_dealer_buy',{p_car:car,p_price:price,p_nonce:request.nonce});
   if(out?.result!=='purchased'){
    if(['price_changed','respect_required','insufficient_funds','already_owned','unavailable','choose_starter'].includes(out?.result))
     await io.dealerUpdate(c.key,{...prev,request:null});
    return out||{result:'not_ready'};
   }
   if(out.car!==car||out.paid!==price)return {result:'not_ready'};
   if(!await io.dealerCommit(c.key,request,out))return {result:'not_ready'};
   void prepareCar();
   return out;
  }catch{return {result:'not_ready'};}finally{buyingCar=false;}
 }
 let styling=false;
 async function styleCar(kind,car,item,price,currency){
  const c=io.context();
  if(!c?.stamp?.proof||!online()||styling||dealerPending(c)||buyingFuel||partPending||questPending||
     io.paidFuel?.(c.key)?.request||!io.canTrade()||c.car!==car||
     !['color','rim'].includes(kind)||!['cash','gold','vip'].includes(currency)||!Number.isSafeInteger(price)||price<0||
     !/^[a-z0-9_]{2,50}$/.test(item))return {result:'not_ready'};
  styling=true;
  try{
   if(block(c.key).some(x=>x?.applied&&!x.verified)&&!await settle(c))return {result:'not_ready'};
   const session=await authorization();
   if(session?.user?.id!==c.stamp.id||io.context()?.key!==c.key)return {result:'not_ready'};
   const prev=io.style(c.key)||{}, q={p_kind:kind,p_car:car,p_item:item,p_price:price,p_currency:currency};
   if(prev.request&&Object.keys(q).some(k=>q[k]!==prev.request.q[k]))return {result:'pending'};
   const req=prev.request||{q,nonce:crypto.randomUUID()};
   if(!await io.styleUpdate(c.key,{...prev,request:req}))return {result:'not_ready'};
   const out=await ask('r7vik_guest_style_equip',{...q,p_nonce:req.nonce});
   if(out?.result!=='applied'){
    if(['price_changed','unavailable','respect_required','insufficient_funds','unowned_car'].includes(out?.result))
     await io.styleUpdate(c.key,{...prev,request:null});
    return out||{result:'not_ready'};
   }
   if(out.car!==car||out.kind!==kind||out.paid!==price||out.item!==item)return {result:'not_ready'};
   return await io.styleCommit(c.key,req,out)?out:{result:'not_ready'};
  }catch{return {result:'not_ready'};}finally{styling=false;}
 }
 let banking=false;
 async function bankOp(request){
  const c=io.context();
  if(!c?.stamp?.proof||!online()||banking||!io.canTrade()||!io.initial()||
    stylePending(c)||dealerPending(c)||io.paidFuel?.(c.key)?.request)return {result:'not_ready'};
  banking=true;
  try{
   if(block(c.key).some(x=>x?.applied&&!x.verified)&&!await settle(c))return {result:'not_ready'};
   const session=await authorization();if(session?.user?.id!==c.stamp.id||io.context()?.key!==c.key)return {result:'not_ready'};
   const row=io.bank(c.key)||{};
   let held=row.request;
   if(held&&JSON.stringify(held.op)!==JSON.stringify(request))return {result:'pending'};
   if(!held){
    let sig;
    if(request.op==='order'){
     const q=await ask('r7vik_guest_bank_quote',{p_kind:request.kind,p_id:request.id});
     if(!q?.item||q.item.currency!==request.currency||Number(q.item.price)!==request.price||!/^[a-f0-9]{32}$/.test(q.signature))
      return {result:'price_changed'};
     const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
     if(request.terms.some(([k,v])=>JSON.stringify(stable(v))!==JSON.stringify(stable(q.item[k]??null)))||
      (request.kind==='cases'&&q.item.rewards?.car?.enabled&&q.prize!==request.prize))
      return {result:'price_changed'};
     sig=q.signature;
    }
    held={op:request,nonce:crypto.randomUUID(),sig};
    if(!await io.bankUpdate(c.key,{...row,request:held}))return {result:'not_ready'};
   }
   const out=request.op==='order'?
    await ask('r7vik_guest_bank_order',{p_kind:request.kind,p_id:request.id,p_signature:held.sig,p_nonce:held.nonce}):
    await ask('r7vik_guest_bank_claim',{p_letter:request.id,p_nonce:held.nonce});
   const result=request.op==='order'?'ordered':'claimed';
   if(out?.result!==result){
    if(['maintenance','price_changed','insufficient_funds','fuel_capacity','missing','no_reward'].includes(out?.result))
     await io.bankUpdate(c.key,{...row,request:null});
    return out??{result:'not_ready'};
   }
   if(request.op==='order'&&(out.letter!==held.nonce||out.id!==request.id||out.kind!==request.kind||out.price!==request.price||
      out.currency!==request.currency||!Array.isArray(out.draws)||out.draws.length!==(request.kind==='cases'?request.rolls:0)||
      out.draws.some(x=>x?.type==='car'?x.carId!==request.prize||typeof x.duplicate!=='boolean':
       !['cash','gold','vip','fuel'].includes(x?.type)||!Number.isSafeInteger(x.amount)||x.amount<0)))return {result:'not_ready'};
   if(request.op==='claim'&&(out.letter!==request.id||!Array.isArray(out.permits)||
    !Number.isSafeInteger(out.fuelDelta)||out.fuelDelta<0||out.fuelDelta>110))return {result:'not_ready'};
   return await io.bankCommit(c.key,held,out)?out:{result:'not_ready'};
  }catch{return {result:'not_ready'};}finally{banking=false;}
 }
 return {stamp,start,prepare,prepareCar,storyAction,partAction,buyFuel,buyCar,styleCar,bankOp,async ticket(context,mode){
  const bank=io.bank?.(context.key)?.request;
  if(bank){
   const done=await bankOp(bank.op);
   if(!['ordered','claimed'].includes(done?.result)&&io.bank?.(context.key)?.request)throw Error('Банк ещё подтверждает действие. Повтори регистрацию после подключения.');
  }
  const st=io.style?.(context.key)?.request;
  if(st){
   const {p_kind,p_car,p_item,p_price,p_currency}=st.q;
   const out=await styleCar(p_kind,p_car,p_item,p_price,p_currency);
   if(out?.result!=='applied'&&io.style?.(context.key)?.request)throw Error('Выбор тюнинга сохранён на устройстве. Повтори регистрацию после подключения.');
  }
  const deal=io.dealer?.(context.key)?.request;
  if(deal){
   const out=await buyCar(deal.car,deal.price);
   if(out?.result!=='purchased'&&io.dealer?.(context.key)?.request)throw Error('Покупка машины сохранена на устройстве. Повтори регистрацию после подключения.');
  }
  const fuel=io.paidFuel?.(context.key)?.request;
  if(fuel){
   const q=fuel.args, out=await buyFuel({id:q.p_offer,currency:q.p_currency,price:q.p_price,amount:q.p_amount,offerRevision:q.p_offer_revision});
   if(out?.result!=='purchased'&&io.paidFuel?.(context.key)?.request)throw Error('Заправка сохранена на устройстве. Повтори регистрацию после подключения.');
  }
  const finished=block(context.key).filter(d=>d?.trace&&d.applied);
  if(!context.stamp?.proof||!finished.length)return undefined;
  if(finished.some(d=>!d.verified)&&!await settle(context)){throw Error('Заезды сохранены. Подключись к интернету и повтори регистрацию.');}
  if(block(context.key).some(d=>d?.applied&&!d.verified))throw Error('Подтверждение заездов ещё не завершено.');
  try{
   const s=await authorization();
   if(s?.user?.id===context.stamp.id){
    const t=await ask('r7vik_guest_street_register_begin',{p_epoch:context.stamp.season,p_mode:mode});
    if(typeof t==='string'&&UUID.test(t))return t;
   }
  }catch{}
  throw Error('Перенос заезда пока не подтверждён. Гостевое сохранение не изменено.');
 }};
}
