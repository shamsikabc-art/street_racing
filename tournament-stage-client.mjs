import {makeBrowserSoloClock} from './browser-solo-clock.mjs';
const prefix='tourn_online_';
const id=s=>s?.startsWith(prefix)?s.slice(prefix.length):null;
export function makeStageTournament({client,url,key:apiKey,rpc,actor,selected,beginLocal,rerender,notify,available}){
 let mine=null,joined=new Set(),busy=false,nonce=null;
 const boards=new Map();
 function isActive(){return available()&&actor()!==null&&actor()===mine;}
 async function refresh(events=[]){
  const me=actor();
  if(!available()||!me){mine=null;joined.clear();boards.clear();return;}
  if(mine!==me){boards.clear();joined.clear();}
  try{
   const r=await rpc('r7vik_hybrid_cup_player_state');
   if(me!==actor())return;
   if(!Array.isArray(r?.joined)){if(mine!==null){mine=null;joined.clear();boards.clear();rerender();}return;}
   const prior=mine;mine=me;
   const keys=new Set(r.joined),dirty=prior!==me||keys.size!==joined.size||[...keys].some(k=>!joined.has(k));joined=keys;
   let changed=dirty;
   for(const t of events.slice(0,8)){
    if(!id(t.id)||!isActive())continue;
    const board=await rpc('r7vik_hybrid_cup_board',{p_cup:id(t.id)});
    if(!isActive())return;
    if(Array.isArray(board?.rows)&&JSON.stringify(boards.get(t.id))!==JSON.stringify(board)){
     boards.set(t.id,board);changed=true;
    }
   }
   if(changed)rerender();
  }catch{}
 }
 const explain=x=>notify(({closed:'Турнир ещё не начался или снят с расписания.',eligibility:'Выбранная машина не подходит под условия турнира.',
 funds:'Не хватает средств на взнос.',fuel:'Не хватает топлива.',quote:'Условия турнира изменились.',join:'Сначала вступи в турнир.',
 race_active:'Сначала закончи предыдущий заезд.'})[x]||'Сервер не подтвердил действие в турнире.');
 async function join(t){
  if(!isActive()||busy)return;
  busy=true;
  try{
   const r=await rpc('cup:join',{p_cup:id(t.id),p_revision:t.hybridCupRevision,p_car:selected()});
   if(!['new','duplicate'].includes(r?.result))return explain(r?.result);
   await refresh([t]);notify('Ты вступил в турнир.');
  }catch{explain();}finally{busy=false;}
 }
 async function start(t){
  if(!isActive()||busy)return;
  const me=actor(),car=selected();
  if(!joined.has(t.id)){await join(t);if(!joined.has(t.id))return;}
  if(!isActive()||actor()!==me||car!==selected())return;
  busy=true;
  const key=t.id+':'+me+':'+car;
  if(nonce?.key!==key)nonce={key,value:crypto.randomUUID()};
  try{
   const r=await rpc('cup:start',{p_cup:id(t.id),p_car:car,p_nonce:nonce.value});
   if(actor()!==me)return;
   if(r?.outcome!=='live'){nonce=null;return explain(r?.reason);}
   const leave=()=>rpc('r7vik_hybrid_cup_player_leave',{p_attempt:r.match});
   const finish=async trace=>{
    if(actor()!==me)throw Error('Account changed');
    const {data}=await client.auth.getSession(),bearer=data?.session?.access_token;
    if(!bearer)throw Error('Sign-in expired');
    const res=await fetch(url+'/functions/v1/r7vik-hybrid-cup-finish',{method:'POST',
     headers:{apikey:apiKey,authorization:'Bearer '+bearer,'content-type':'application/json'},
     credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000),body:JSON.stringify({match:r.match,trace})});
    if(!res.ok&&res.status>=500)throw Error('Unavailable');
    const result=await res.json();
    if(result?.outcome==='pending')throw Error('Awaiting real race time');
    return result;
   };
   const launched=beginLocal({who:me,mode:'cup',id:t.id,car,match:r.match,snapshot:r.snapshot,title:t.title,clock:makeBrowserSoloClock,
    finish,leave,confirmed:async()=>{nonce=null;await refresh([t]);}});
   if(!launched){nonce=null;await leave();return explain();}
   nonce=null;
  }catch{explain();}finally{busy=false;}
 }
 return {isActive,joined:k=>isActive()&&joined.has(k),board:k=>isActive()?boards.get(k):null,refresh,join,start};
}
