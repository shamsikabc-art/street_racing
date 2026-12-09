export function attachArenaBoard(client,w=window,clock=()=>Date.now()){
 const account=()=>w.r7vikBankAdminAccount?.()??null;
 const ok=n=>Number.isSafeInteger(n)&&n>=0;
 const row=r=>ok(r?.place)&&ok(r?.wins)&&ok(r?.power)&&typeof r.me==='boolean'&&/^[A-Za-z0-9_]{3,24}$/.test(r.nick)&&/^[a-z0-9_]{1,48}$/.test(r.car);
 let cache=null,last=null,seq=0,promise=null;
 function refresh(force=false){
  const user=account(),now=clock();
  if(!user)return;
  if(!force){
   if(promise?.user===user)return promise.task;
   if(cache?.user===user&&now-cache.at<14000)return;
   if(last?.user===user&&now-last.at<4000)return;
  }
  last={user,at:now};
  const serial=++seq,ticket={user};
  const task=(async()=>{
   try{
    const {data,error}=await client.rpc('r7vik_arena_weekly_board');
    if(account()!==user||serial!==seq)return;
    const valid=!error&&data?.result==='ready'&&ok(data.wins)&&ok(data.losses)&&Array.isArray(data.rows)&&data.rows.length<=50&&data.rows.every(row);
    cache={user,at:clock(),view:valid?data:null};
    w.r7vikRepaintArenaBoard?.();
   }catch{
    if(account()===user&&serial===seq){cache={user,at:clock(),view:null};w.r7vikRepaintArenaBoard?.();}
   }finally{if(promise===ticket)promise=null;}
  })();
  ticket.task=task;promise=ticket;return task;
 }
 const current=()=>cache?.user===account()?(cache.view??{result:'unavailable'}):null;
 let pending=null, resetting=false;
 async function reset(){
  const user=account();
  if(!user||resetting)return false;
  resetting=true;
  try{
   if(pending?.user!==user)pending={user,request:w.crypto.randomUUID()};
   const {data,error}=await client.rpc('r7vik_admin_arena_reset_week',{p_request:pending.request});
   if(account()!==user||error||data?.result!=='reset')return false;
   pending=null; cache=null;
   await refresh(true);
   return true;
  }catch{return false;}finally{resetting=false;}
 }
 w.setInterval?.(()=>{
  if(w.r7vikArenaBoardVisible?.())void refresh();
 },15000);
 w.r7vikArenaWeekly={refresh,current,reset};
 return w.r7vikArenaWeekly;
}
