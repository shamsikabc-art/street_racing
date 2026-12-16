// Transport-independent: a solo client records only ordered control changes.
// A trusted server must attach this trace to an admitted, one-use attempt and
// supply the immutable race/car configuration itself. No player-provided
// balances, car statistics, timestamps, finish times, or winner are accepted.
import {createSoloReplay,STEP_MS} from './original-race-kernel.mjs';
const LIMIT=9000,MAX_EVENTS=480;
const actions=['gas','release','shift','nitro'];
const int=Number.isSafeInteger;
const plain=x=>x!==null&&Object.getPrototypeOf(x)===Object.prototype;
const own=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));

export function createSoloDriver(config){
 const engine=createSoloReplay(config),events=[];
 let tick=0,held=false,nitro=false,finished=null;
 function step(list=[]){
  if(finished)return finished;
  if(!Array.isArray(list)||list.length>4||list.some(x=>!actions.includes(x)))throw TypeError('Invalid controls');
  if(tick>=LIMIT)throw RangeError('Solo race time limit');
  const accepted=[];
  let gas=held,used=nitro;
  for(const key of list){
   if(key==='gas'||key==='release'){
    const next=key==='gas';if(next===gas)continue;gas=next;
   }else if(key==='nitro'){
    if(used||engine.pose().phase!=='racing')continue;
    used=true;
   }else if(engine.pose().phase!=='racing')continue;
   accepted.push(key);
  }
  if(events.length+accepted.length>MAX_EVENTS)throw RangeError('Solo control budget');
  held=gas;nitro=used;
  for(const key of accepted)events.push([tick,key]);
  ++tick;finished=engine.step(accepted);
  return finished;
 }
 function transcript(){
  if(!finished)throw Error('Race has not finished');
  return {v:1,ticks:tick,events:events.map(x=>x.slice())};
 }
 return Object.freeze({step,pose:engine.pose,transcript});
}

export function verifySoloTrace(snapshot,transcript,serverElapsedMs){
 if(!own(transcript,['v','ticks','events'])||transcript.v!==1||!int(transcript.ticks)||
    transcript.ticks<181||transcript.ticks>LIMIT||!Array.isArray(transcript.events)||
    transcript.events.length>MAX_EVENTS||!Number.isFinite(serverElapsedMs)||
    serverElapsedMs<0||serverElapsedMs>180000||transcript.ticks*STEP_MS>serverElapsedMs+STEP_MS){
  return null;
 }
 let previous=null,at=-1,perTick=0,held=false,nitroUsed=false;
 for(const item of transcript.events){
  if(!Array.isArray(item)||item.length!==2||!int(item[0])||item[0]<0||
     item[0]>=transcript.ticks||!actions.includes(item[1])||
     (previous&&item[0]<previous[0]))return null;
  if(at!==item[0]){at=item[0];perTick=0;}
  if(++perTick>4)return null;
  if(item[1]==='gas'||item[1]==='release'){
   const next=item[1]==='gas';if(next===held)return null;held=next;
  }
  if(item[1]==='nitro'){if(nitroUsed)return null;nitroUsed=true;}
  previous=item;
 }
 const engine=createSoloReplay(snapshot);
 let cursor=0,result=null;
 for(let i=0;i<transcript.ticks;i++){
  const commands=[];
  while(transcript.events[cursor]?.[0]===i)commands.push(transcript.events[cursor++][1]);
  if(engine.pose().phase!=='racing'&&commands.some(key=>key==='shift'||key==='nitro'))return null;
  result=engine.step(commands);
  if(result&&i!==transcript.ticks-1)return null;
 }
 if(!result||cursor!==transcript.events.length)return null;
 return Object.freeze({isWin:result.isWin,finished:result.complete,
   finishMs:result.complete?Math.round(result.finalTime*1000):null});
}
