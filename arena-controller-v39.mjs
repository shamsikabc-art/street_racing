const INPUT_SPACING_MS=125;

export function makeArenaController(rpc, render,{clock=Date.now,onError=()=>{},schedule=setTimeout,unschedule=clearTimeout,onGasDispatch=null,autoPoll=false,prioritizeInput=false,onPreempt=null}={}){
 let car=null,match=null,active=false,busy=false,phase='lobby',pressed=false,previousGas=false,gasSent=0;
 let waiting=null, seq=0, queue=[], closing=false,canRev=false;
 const driving=()=>phase==='running'||(canRev&&phase==='countdown');
 let urgent=null, nextRequestAt=0, gasEdgeAt=null, pollTimer=null, requestStartedAt=null,livePoll=null;
 function clearPoll(){if(pollTimer!==null)unschedule(pollTimer);pollTimer=null;}
 function planPoll(afterError=false){
  if(!autoPoll||!active||closing||busy)return;
  clearPoll();
  const elapsed=requestStartedAt===null?0:Math.max(0,clock()-requestStartedAt);
  const delay=afterError?350:Math.max(10,(match?195:350)-elapsed,nextRequestAt-clock());
  pollTimer=schedule(()=>{pollTimer=null;void pulse();},delay);
 }
 const needsInput=()=>pressed!==previousGas||queue.length>0;
 function clearUrgent(){if(urgent!==null)unschedule(urgent);urgent=null;}
 function wakeInput(){
  if(urgent!==null||closing||!active||!match||!driving()||waiting!==null||!needsInput())return;
  if(busy){
   if(livePoll&&!livePoll.signal.aborted){
    livePoll.abort();
    onPreempt?.();
   }
   return;
  }
  urgent=schedule(()=>{urgent=null;void pulse();},Math.max(0,nextRequestAt-clock()));
 }
 function report(data){
   if(closing){if(data.match)match=data.match;return;}
   if(data.match && data.match!==match){match=data.match;waiting=null;seq=data.drivers.find(d=>d.me)?.seq??0;previousGas=false;}
   const me=data.drivers?.find(d=>d.me);
   if(me){seq=Math.max(seq,me.seq||0);if(waiting&&waiting.seq<=seq)waiting=null;}
   canRev=data.physics?.version===62;
   const wasRunning=phase==='running';
   phase=data.outcome==='live'?(data.countdown_ms>0?'countdown':'running'):(data.outcome?'result':data.queued?'queue':'lobby');
   if(!wasRunning&&phase==='running'&&pressed&&onGasDispatch)gasEdgeAt=clock();
   if(phase==='result'){active=false;pressed=false;clearUrgent();clearPoll();}
   render({...data,phase});
 }
 async function start(carId,autoMode){
  if(active||busy||closing)return;
  car=carId;match=null;active=true;busy=true;phase='queue';seq=0;queue=[];waiting=null;requestStartedAt=clock();
  render({phase});
  try{report(await (typeof autoMode==='boolean'
    ?rpc('r7vik_arena_queue_mode',{p_car_id:car,p_auto:autoMode})
    :rpc('r7vik_arena_queue',{p_car_id:car})));}
  catch(error){active=false;if(!closing){report({});onError(error);}}
  finally{busy=false;if(closing)void finishLeave();else planPoll();}
 }
 function enqueue(action){if(phase==='running'&&queue.length<4){queue.push(action);wakeInput();}}
 function gas(value){const down=!!value;if(pressed!==down){pressed=down;if(onGasDispatch)gasEdgeAt=phase==='running'?clock():null;wakeInput();}}
 async function pulse(){
  if(!active||busy||closing)return;
  if(match&&clock()<nextRequestAt){wakeInput();planPoll();return;}
  clearUrgent();clearPoll();
  busy=true;requestStartedAt=clock();
  let completed=false,poll=null;
  try{
   if(!match){report(await rpc('r7vik_arena_queue'));completed=true;return;}
   nextRequestAt=clock()+INPUT_SPACING_MS;
   if(waiting===null&&driving()){
    let action;
    if(pressed!==previousGas){
      action=pressed?'gas':'release';gasSent=clock();previousGas=pressed;
      if(gasEdgeAt!==null){onGasDispatch(Math.max(0,gasSent-gasEdgeAt));gasEdgeAt=null;}
    }else if(queue.length){
      action=queue.shift();
    }else if(pressed&&clock()-gasSent>500){
      action='gas';gasSent=clock();
    }
    if(action)waiting={action,seq:seq+1};
   }
   if(!waiting&&driving()&&prioritizeInput&&typeof AbortController==='function'){
    poll=new AbortController();livePoll=poll;
   }
   // Only the redundant pose poll can yield. A sequenced control is never interrupted by another control.
   report(await rpc('r7vik_arena_tick',{p_match:match,p_action:waiting?.action??'poll',p_sequence:waiting?.seq??null},poll?.signal));
   completed=true;
  }catch(error){if(!closing&&!poll?.signal.aborted)onError(error);}
  finally{
   const preempted=poll?.signal.aborted===true;
   livePoll=null;busy=false;
   if(closing)void finishLeave();
   else {
    if(preempted)nextRequestAt=clock();
    if(completed||preempted)wakeInput();
    planPoll(!(completed||preempted));
   }
  }
 }
 async function finishLeave(){
  if(!closing||busy)return;
  busy=true;
  const m=match, c=car;
  match=null;car=null;
  try{
   if(m)await rpc('r7vik_arena_tick',{p_match:m,p_action:'leave'});
   else if(c)await rpc('r7vik_arena_queue',{p_leave:true});
  }catch{}
  finally{busy=false;closing=false;}
 }
 function leave(){
  if(closing)return true;
  closing=true;active=false;pressed=false;previousGas=false;queue=[];waiting=null;phase='lobby';clearUrgent();clearPoll();nextRequestAt=0;gasEdgeAt=null;requestStartedAt=null;
  if(!busy)void finishLeave();
  return true;
 }
 return Object.freeze({start,pulse,leave,canOpen:()=>!active&&!busy&&!closing,gas,shift:()=>enqueue('shift'),nitro:()=>enqueue('nitro')});
}

