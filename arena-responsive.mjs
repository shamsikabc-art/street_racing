import {createArenaStream} from './arena-stream-v39.mjs';
import {createArenaPerf} from './arena-perf-v39.mjs';
import {makeArenaController} from './arena-controller-v39.mjs?v=rules-v62';

export function mountResponsiveArena(client,{selectedCar,selectedAuto=()=>false,account,onFuel,onState,onReward,onClose,onBoard,raceActive}) {
const el=id=>document.getElementById(id);
let perfEnabled=false;
try{
 const q=new URL(location.href).searchParams.get('diag');
 if(q==='1')sessionStorage.setItem('7vik-arena-diag','1');
 else if(q==='0')sessionStorage.removeItem('7vik-arena-diag');
 perfEnabled=q==='1'||sessionStorage.getItem('7vik-arena-diag')==='1';
}catch{}
const perf=perfEnabled?createArenaPerf({now:()=>performance.now(),requestFrame:f=>requestAnimationFrame(f),cancelFrame:i=>cancelAnimationFrame(i),isHidden:()=>document.hidden}):null;
if(perf)window.r7vikArenaPerf=perf;
function showPerf(report,finished){
 if(!report)return;
 document.getElementById('arenaPerfSummary')?.remove();
 const anchor=finished?el('raceResultRewards'):el('arenaBannerCard');
 if(!anchor)return;
 const panel=document.createElement('pre');panel.id='arenaPerfSummary';
 panel.style.cssText='white-space:pre-wrap;font-family:inherit;font-size:12px;line-height:1.35;color:#e5e7eb;padding:8px;margin:6px 0';
 panel.textContent=report;
 if(finished)anchor.after(panel);else anchor.append(panel);
}
const arenaStream=createArenaStream(client,(match,elapsed,p,a,ps,as)=>{
 if(window.r7vikArenaPushPose?.(match,elapsed,p,a,ps,as))perf?.push();
});
const rpc=async(name,args,pollSignal)=>{
 const useStream=name==='r7vik_arena_tick'&&args?.p_action!=='leave'&&arenaStream.ready(args?.p_match);
 const request=client.rpc(useStream?'r7vik_arena_tick_live':name,args);
 const gameplay=['r7vik_arena_tick','r7vik_arena_queue','r7vik_arena_queue_mode'].includes(name);
 const abort=gameplay&&typeof request.abortSignal==='function'?new AbortController():null;
 const timeout=abort?setTimeout(()=>abort.abort(),2800):null;
 const yieldPoll=()=>abort?.abort();
 if(pollSignal?.aborted)yieldPoll();
 else pollSignal?.addEventListener('abort',yieldPoll,{once:true});
 const measured=name==='r7vik_arena_tick'&&perf?.active()&&args?.p_action!=='leave';
 const started=measured?performance.now():0;let ok=false;
 try{
  const {data,error}=await (abort?request.abortSignal(abort.signal):request);
  if(error&&useStream&&['PGRST202','42883'].includes(error.code)){
   arenaStream.disable();
   const fallback=client.rpc(name,args);
   const result=await (abort?fallback.abortSignal(abort.signal):fallback);
   if(result.error)throw result.error;
   ok=true;return result.data;
  }
  if(error)throw error;
  ok=true;return data;
 }finally{
  if(timeout!==null)clearTimeout(timeout);
  pollSignal?.removeEventListener('abort',yieldPoll);
  if(measured&&!pollSignal?.aborted)perf.rpc(performance.now()-started,ok);
 }
};
const setText=(id,text)=>{if(el(id))el(id).textContent=text;};
const modal=open=>el('matchmakingModal').classList.toggle('active',open);
const toast=msg=>window.showToast?.(msg);
let engaged=false,owner=null,timer=null,version=0,opening=false;
const clearTimer=()=>{if(timer!==null){clearTimeout(timer);timer=null;}};
const cancel=()=>{
 if(!engaged)return false;
 engaged=false;owner=null;version++;
 clearTimer();
 if(perf?.active())showPerf(perf.end(),false);
 arenaStream.close();
 controller.leave();
 window.r7vikV62RaceView('r7arena',{phase:'closed'});
 modal(false);
 return true;
};
const close=()=>{if(cancel())onClose();};
const io={gas:value=>controller.gas(value),shift:()=>controller.shift(),nitro:()=>controller.nitro(),close};
const controller=makeArenaController(rpc,frame=>{
 if(!engaged||!owner||account()!==owner){cancel();return;}
 onState(frame);
 if(frame.phase==='queue'){
  setText('mmTitle','⚔️ Поиск соперника на Арене…');
  setText('mmSub','Ждём другого игрока. Бота не подставляем.');
  modal(true);
 }else if(['countdown','running','result'].includes(frame.phase)){
  clearTimer();
  arenaStream.observe(frame);
  if(frame.phase==='running'&&!perf?.active()&&perf)perf.begin();
  modal(false);
  if(frame.reason==='fuel'){
   close();
   onFuel(Number.isInteger(frame.needed)&&frame.needed>0?frame.needed:1);
  }else if(!window.r7vikV62RaceView('r7arena',frame,io)){
   close();
   toast(frame.message||'Заезд не начался. Запусти поиск ещё раз.');
  }else if(frame.phase==='result'){
   if(perf?.active())showPerf(perf.end(),true);
   if(frame.winner==='me'&&Number.isInteger(frame.reward?.gold)&&frame.reward.gold>0)
    void Promise.resolve(onReward(frame.match,frame)).catch(()=>{});
   onBoard?.();
  }
 }else modal(false);
},{clock:()=>performance.now(),autoPoll:true,prioritizeInput:true,
 onPreempt:perf?()=>perf.preempt():null,onGasDispatch:perf?ms=>perf.input(ms):null,onError(error){
  if(!engaged)return;
  setText('mmSub','Нет ответа от Арены. Пробуем восстановить связь…');
  if(opening||error?.code==='42501'){
   close();
   toast(error?.code==='42501'?'Этот аккаунт пока не допущен к онлайн-Арене.':'Сервер Арены не принял запрос.');
  }
 }});
async function open(){
 if(engaged||raceActive()||!controller.canOpen())return false;
 const car=selectedCar(),who=account();
 if(!car||!who)return false;
 engaged=true;owner=who;
 const v=++version;
 timer=setTimeout(()=>{if(version===v&&engaged){close();toast('Соперник не нашёлся. Попробуй ещё раз.');}},90000);
 opening=true;
 try{await controller.start(car,Boolean(selectedAuto(car)));}finally{opening=false;}
 return engaged&&version===v;
}
return {open,cancel,close};
}
